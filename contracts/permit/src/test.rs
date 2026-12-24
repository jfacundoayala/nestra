#![allow(clippy::inconsistent_digit_grouping)] // 7 decimals
extern crate std;
use super::*;
use gate::Client as Gate;
use mailbox::Client as Mailbox;
use nestra::{Client as Nestra, Config, SeatPlan, Status, Tier};
use soroban_sdk::{
    testutils::{storage::Persistent as _, Address as _, EnvTestConfig, Events as _, Ledger, MockAuth, MockAuthInvoke}, token::StellarAssetClient, vec, Event as _, IntoVal, InvokeError,
};

/// The tests use the compiled contracts, the same files that get published.
mod nestra {
    soroban_sdk::contractimport!(file = "../wasm/nestra.wasm");
}
mod mailbox {
    soroban_sdk::contractimport!(file = "../wasm/nestra_mailbox.wasm");
}
mod gate {
    soroban_sdk::contractimport!(file = "../wasm/nestra_gate.wasm");
}
const START: u64 = 1_000;
const NOW: u32 = 500;
const UNTIL: u32 = NOW + 7 * DAY;
const LIMIT: i128 = 60_0000000;
/// Enough for one spot and not for two.
const CAP: i128 = 100_0000000;
const SAVINGS: i128 = 1_000_0000000;

struct T { env: Env, permit: PermitContractClient<'static>, gate: Gate<'static>, nestra: Nestra<'static>, token: Address, shop: Address, agent: Address, person: Address }

/// A person with money and an agent with none. Nobody signs unless the test says so.
fn setup() -> T {
    let env = Env::new_with_config(EnvTestConfig { capture_snapshot_at_drop: false });
    env.ledger().set_timestamp(START);
    env.ledger().set_sequence_number(NOW);
    let new = || Address::generate(&env);
    let token = env.register_stellar_asset_contract_v2(new()).address();
    let config = Config { token: token.clone(), treasury: new(), arbiter: new(), buyer_fee_bps: 400, seller_fee_bps: 400, review_secs: 300, arbiter_secs: 300 };
    let nestra = Nestra::new(&env, &env.register(nestra::WASM, (config,)));
    let code = env.deployer().upload_contract_wasm(mailbox::WASM);
    let gate = Gate::new(&env, &env.register(gate::WASM, (nestra.address.clone(), token.clone(), code)));
    let permit = PermitContractClient::new(&env, &env.register(PermitContract, (gate.address.clone(),)));
    let t = T { permit, gate, nestra, token, shop: new(), agent: new(), person: new(), env: env.clone() };
    t.mint(&t.person, SAVINGS);
    t
}

impl T {
    fn mint(&self, who: &Address, amount: i128) {
        self.env.mock_all_auths();
        StellarAssetClient::new(&self.env, &self.token).mint(who, &amount);
        self.env.set_auths(&[]);
    }
    /// A shared sheet for two, with a neighbour in the second spot.
    fn sheet(&self) -> u32 { self.sheet_of(&self.shop) }
    fn sheet_of(&self, shop: &Address) -> u32 {
        let (env, neighbour) = (&self.env, Address::generate(&self.env));
        self.mint(&neighbour, LIMIT);
        env.mock_all_auths();
        let id = self.nestra.create(shop, &vec![env, Tier { min_qty: 1, unit_price: 100_0000000 }], &2, &1, &(START + 1_000), &1_000);
        self.nestra.set_workshop(&id, &Address::generate(env));
        let seat = SeatPlan { reserved: None, weight: 1, work: 0 };
        self.nestra.open_shared(&id, &vec![env, seat.clone(), seat]);
        self.nestra.take(&id, &0, &1, &neighbour, &LIMIT);
        env.set_auths(&[]);
        id
    }
    fn bal(&self, who: &Address) -> i128 { TokenClient::new(&self.env, &self.token).balance(who) }
    /// One signature of the person, for exactly this and nothing else.
    fn allow(&self, agent: &Address, limit: i128, until: u32) -> Result<(), Option<Error>> {
        let here = &self.permit.address;
        let approve = MockAuthInvoke { contract: &self.token, fn_name: "approve", args: (self.person.clone(), here.clone(), limit, until).into_val(&self.env), sub_invokes: &[] };
        let args = (self.person.clone(), agent.clone(), self.shop.clone(), limit, until).into_val(&self.env);
        let signed = [MockAuth { address: &self.person, invoke: &MockAuthInvoke { contract: here, fn_name: "allow", args, sub_invokes: &[approve] } }];
        let said = why(self.permit.mock_auths(&signed).try_allow(&self.person, agent, &self.shop, &limit, &until));
        self.env.set_auths(&[]);
        said
    }
    fn stop(&self, signer: &Address) -> bool {
        let here = &self.permit.address;
        let approve = MockAuthInvoke { contract: &self.token, fn_name: "approve", args: (self.person.clone(), here.clone(), 0i128, 0u32).into_val(&self.env), sub_invokes: &[] };
        let signed = [MockAuth { address: signer, invoke: &MockAuthInvoke { contract: here, fn_name: "stop", args: (self.person.clone(),).into_val(&self.env), sub_invokes: &[approve] } }];
        let done = self.permit.mock_auths(&signed).try_stop(&self.person).is_ok();
        self.env.set_auths(&[]);
        done
    }
    /// Only `signer` signs, and only this purchase.
    fn buy(&self, signer: &Address, purchase: u32, limit: i128) -> Result<Address, Option<Error>> { self.buy_seat(signer, purchase, 0, 0, limit) }
    fn buy_seat(&self, signer: &Address, purchase: u32, shared: u32, seat: u32, limit: i128) -> Result<Address, Option<Error>> {
        let args = (self.person.clone(), purchase, shared, seat, limit).into_val(&self.env);
        let signed = [MockAuth { address: signer, invoke: &MockAuthInvoke { contract: &self.permit.address, fn_name: "buy", args, sub_invokes: &[] } }];
        let said = why(self.permit.mock_auths(&signed).try_buy(&self.person, &purchase, &shared, &seat, &limit));
        self.env.set_auths(&[]);
        said
    }
    fn seat(&self, id: u32) -> nestra::Seat { self.nestra.get(&id).shared.get(0).unwrap().seats.get(0).unwrap() }
    fn confirm(&self, mailbox: &Address, who: &Address) -> bool {
        let signed = [MockAuth { address: who, invoke: &MockAuthInvoke { contract: mailbox, fn_name: "confirm", args: ().into_val(&self.env), sub_invokes: &[] } }];
        let done = matches!(Mailbox::new(&self.env, mailbox).mock_auths(&signed).try_confirm(), Ok(Ok(())));
        self.env.set_auths(&[]);
        done
    }
    fn close(&self, id: u32) {
        self.env.ledger().set_timestamp(START + 1_000);
        assert!(matches!(self.nestra.settle(&id), Status::Settled(_)));
    }
}
/// The contract's own reason, or nothing if it was someone else who refused (a missing signature).
fn why<V, E>(said: Result<Result<V, E>, Result<soroban_sdk::Error, InvokeError>>) -> Result<V, Option<Error>> {
    match said {
        Ok(Ok(value)) => Ok(value),
        Err(Ok(e)) => Err([Error::NoPermit, Error::OverLimit, Error::NotIn, Error::AlreadyIn, Error::BadPermit, Error::OtherShop].into_iter().find(|x| e == soroban_sdk::Error::from(*x))),
        _ => Err(None),
    }
}

/// G11, G12: one signature, a purchase, and a pickup that only the person confirms.
#[test]
fn the_agent_buys_and_never_has_the_money() {
    let t = setup();
    let id = t.sheet();
    assert_eq!(t.allow(&t.agent, CAP, UNTIL), Ok(()));
    assert_eq!(t.permit.get_permit(&t.person), Some(Permit { agent: t.agent.clone(), shop: t.shop.clone(), limit: CAP, until: UNTIL }));
    assert_eq!(t.bal(&t.person), SAVINGS, "allowing moves nothing");

    let mailbox = t.buy(&t.agent, id, LIMIT).unwrap();
    assert_eq!(t.seat(id).buyer, Some(mailbox.clone()));
    let order = Mailbox::new(&t.env, &mailbox).get_order();
    assert_eq!((order.owner, order.refund), (t.person.clone(), t.person.clone()));
    assert_eq!((t.permit.left(&t.person), t.bal(&t.person)), (CAP - LIMIT, SAVINGS - LIMIT));

    t.close(id);
    assert_eq!(Mailbox::new(&t.env, &mailbox).collect(), 8_0000000); // half of 104 is 52, out of 60
    assert_eq!(t.bal(&t.person), SAVINGS - 52_0000000, "the change goes to the person");
    assert_eq!(t.permit.left(&t.person), CAP - LIMIT, "and does not give the agent more to spend");
    t.env.mock_all_auths();
    t.nestra.deliver(&id);
    t.env.set_auths(&[]);
    assert!(!t.confirm(&mailbox, &t.agent), "only the person confirms");
    assert!(t.confirm(&mailbox, &t.person));
    assert_eq!(t.bal(&t.shop), 48_0000000);
    assert_eq!((t.bal(&t.agent), t.bal(&t.permit.address), t.bal(&mailbox)), (0, 0, 0));
}

/// G13: the limit is for everything the agent buys, and not for each purchase.
#[test]
fn the_agent_cannot_go_over_the_limit() {
    let t = setup();
    let (first, second) = (t.sheet(), t.sheet());
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    t.buy(&t.agent, first, LIMIT).unwrap();
    assert_eq!(t.buy(&t.agent, second, LIMIT), Err(Some(Error::OverLimit)));
    assert_eq!((t.seat(second).buyer, t.bal(&t.person)), (None, SAVINGS - LIMIT));
    // To the last cent.
    t.allow(&t.agent, LIMIT - 1, UNTIL).unwrap();
    assert_eq!(t.buy(&t.agent, second, LIMIT), Err(Some(Error::OverLimit)));
    t.allow(&t.agent, LIMIT, UNTIL).unwrap();
    assert!(t.buy(&t.agent, second, LIMIT).is_ok());
    assert_eq!(t.permit.left(&t.person), 0);
}

/// G14: it works until its last ledger, and not in the next one.
#[test]
fn the_permission_ends_on_its_date() {
    let t = setup();
    let (first, second) = (t.sheet(), t.sheet());
    t.allow(&t.agent, 2 * LIMIT, UNTIL).unwrap();
    t.env.ledger().set_sequence_number(UNTIL);
    assert!(t.buy(&t.agent, first, LIMIT).is_ok());
    t.env.ledger().set_sequence_number(UNTIL + 1);
    assert_eq!((t.permit.get_permit(&t.person), t.permit.left(&t.person)), (None, 0));
    assert_eq!(t.buy(&t.agent, second, LIMIT), Err(Some(Error::NoPermit)));

    // A short one leaves nothing behind either, although the network keeps the data longer.
    let t = setup();
    let id = t.sheet();
    t.allow(&t.agent, LIMIT, NOW).unwrap();
    t.env.ledger().set_sequence_number(NOW + 1);
    assert_eq!(t.buy(&t.agent, id, LIMIT), Err(Some(Error::NoPermit)));
}

/// G15: the person takes it back whenever they want, and nobody else can.
#[test]
fn the_person_can_stop_the_agent() {
    let t = setup();
    let id = t.sheet();
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    assert!(!t.stop(&t.agent));
    assert_eq!(t.permit.left(&t.person), CAP);
    assert!(t.stop(&t.person));
    assert_eq!((t.permit.get_permit(&t.person), t.permit.left(&t.person)), (None, 0));
    assert_eq!(t.buy(&t.agent, id, LIMIT), Err(Some(Error::NoPermit)));
    assert!(t.stop(&t.person), "stopping twice does no harm");
}

/// G11: without the signature of the agent the person chose, nothing happens.
#[test]
fn nobody_else_can_use_the_permission() {
    let t = setup();
    let (id, thief) = (t.sheet(), Address::generate(&t.env));
    assert_eq!(t.buy(&t.agent, id, LIMIT), Err(Some(Error::NoPermit)));
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    assert_eq!(t.buy(&thief, id, LIMIT), Err(None));
    // The agent cannot take the money by itself either: the token only listens to this contract.
    let args = (t.agent.clone(), t.person.clone(), t.agent.clone(), 1i128).into_val(&t.env);
    let token = TokenClient::new(&t.env, &t.token);
    let signed = [MockAuth { address: &t.agent, invoke: &MockAuthInvoke { contract: &t.token, fn_name: "transfer_from", args, sub_invokes: &[] } }];
    assert!(token.mock_auths(&signed).try_transfer_from(&t.agent, &t.person, &t.agent, &1).is_err());
    t.env.set_auths(&[]);
    // And nobody gives a permission in the name of another person.
    assert!(t.permit.try_allow(&t.person, &thief, &t.shop, &CAP, &UNTIL).is_err());
    assert_eq!((t.bal(&t.person), t.permit.get_permit(&t.person).unwrap().agent), (SAVINGS, t.agent.clone()));
}

/// G16: the spot is gone. The money and the limit stay as they were.
#[test]
fn a_spot_that_is_gone_costs_nothing() {
    let t = setup();
    let (id, other) = (t.sheet(), Address::generate(&t.env));
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    t.mint(&other, LIMIT);
    t.env.mock_all_auths();
    t.nestra.take(&id, &0, &0, &other, &LIMIT);
    t.env.set_auths(&[]);
    assert_eq!(t.buy(&t.agent, id, LIMIT), Err(Some(Error::NotIn)));
    assert_eq!((t.bal(&t.person), t.permit.left(&t.person)), (SAVINGS, CAP));
    assert_eq!(t.buy(&t.agent, 999, LIMIT), Err(Some(Error::NotIn)), "a purchase that does not exist");
    assert_eq!(t.buy(&t.agent, id, 0), Err(Some(Error::NotIn)));
    assert_eq!(t.buy(&t.agent, id, -1), Err(None));
}

/// G16: an agent that insists does not use up the limit, and it is told that the
/// order is in, also when what is left would not pay for another.
#[test]
fn the_same_order_is_not_paid_twice() {
    for cap in [CAP, 2 * LIMIT] {
        let t = setup();
        let id = t.sheet();
        t.allow(&t.agent, cap, UNTIL).unwrap();
        t.buy(&t.agent, id, LIMIT).unwrap();
        assert_eq!(t.buy(&t.agent, id, LIMIT), Err(Some(Error::AlreadyIn)));
        assert_eq!((t.bal(&t.person), t.permit.left(&t.person)), (SAVINGS - LIMIT, cap - LIMIT));
    }
}

/// G18: anyone can sell in NESTRA, the agent too. It opens a shop, sells to its
/// own person and says it is ready. The permission is for another shop.
#[test]
fn the_agent_cannot_buy_from_itself() {
    let t = setup();
    let id = t.sheet_of(&t.agent);
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    assert_eq!(t.buy(&t.agent, id, LIMIT), Err(Some(Error::OtherShop)));
    assert_eq!((t.bal(&t.person), t.permit.left(&t.person), t.seat(id).buyer), (SAVINGS, CAP, None));
}

/// The agent chooses the spot, and it is that one and no other.
#[test]
fn it_takes_the_spot_the_agent_chose() {
    let t = setup();
    let env = &t.env;
    env.mock_all_auths();
    let id = t.nestra.create(&t.shop, &vec![env, Tier { min_qty: 1, unit_price: 90_0000000 }], &3, &1, &(START + 1_000), &1_000);
    t.nestra.set_workshop(&id, &Address::generate(env));
    let seat = SeatPlan { reserved: None, weight: 1, work: 0 };
    for _ in 0..2 { t.nestra.open_shared(&id, &vec![env, seat.clone(), seat.clone(), seat.clone()]); }
    env.set_auths(&[]);
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    let mailbox = t.buy_seat(&t.agent, id, 1, 2, LIMIT).unwrap();
    let taken: std::vec::Vec<_> = t.nestra.get(&id).shared.iter().flat_map(|s| s.seats.iter().map(|x| x.buyer).collect::<std::vec::Vec<_>>()).collect();
    assert_eq!(taken, [None, None, None, None, None, Some(mailbox)]);
}

/// G19: the person finds every order here, although the agent says nothing and
/// the permission is over.
#[test]
fn the_person_finds_what_was_bought() {
    let t = setup();
    assert_eq!(t.permit.get_orders(&t.person), vec![&t.env]);
    t.mint(&t.person, 30 * LIMIT);
    t.allow(&t.agent, 30 * LIMIT, UNTIL).unwrap();
    let bought: std::vec::Vec<Address> = (0..REMEMBERED + 1).map(|_| t.buy(&t.agent, t.sheet(), LIMIT).unwrap()).collect();
    assert!(t.stop(&t.person));
    let found: std::vec::Vec<Address> = t.permit.get_orders(&t.person).iter().collect();
    assert_eq!(found, bought[1..], "the last 20, in order");
    // An order can be open for 104 days. The list is there until the end.
    t.env.ledger().set_sequence_number(NOW + 104 * DAY);
    assert_eq!(t.permit.get_orders(&t.person).len(), REMEMBERED);
    t.env.as_contract(&t.permit.address, || {
        assert!(t.env.storage().persistent().get_ttl(&Key::Orders(t.person.clone())) >= 6 * DAY);
    });
}

/// A stranger opened the mailbox before, empty. It can still be used.
#[test]
fn a_mailbox_that_was_already_open_works() {
    let t = setup();
    let id = t.sheet();
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    let order = gate::Order { purchase: id, shared: 0, seat: 0, limit: LIMIT, owner: t.person.clone(), refund: t.person.clone() };
    assert!(!t.gate.enter(&order));
    assert_eq!(t.buy(&t.agent, id, LIMIT), Ok(t.gate.address_of(&order)));
}

/// A new permission replaces the old one: another agent, another limit, another date.
#[test]
fn a_new_permission_replaces_the_old_one() {
    let t = setup();
    let (id, new) = (t.sheet(), Address::generate(&t.env));
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    t.allow(&new, LIMIT, UNTIL - DAY).unwrap();
    assert_eq!(t.permit.get_permit(&t.person), Some(Permit { agent: new.clone(), shop: t.shop.clone(), limit: LIMIT, until: UNTIL - DAY }));
    assert_eq!(t.permit.left(&t.person), LIMIT, "they do not add up");
    assert_eq!(t.buy(&t.agent, id, LIMIT), Err(None));
    assert!(t.buy(&new, id, LIMIT).is_ok());
}

/// A permission that makes no sense is refused, and the one before stays.
#[test]
fn a_permission_needs_a_limit_and_a_date() {
    let t = setup();
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    for (limit, until) in [(0, UNTIL), (-1, UNTIL), (CAP, NOW - 1)] {
        assert_eq!(t.allow(&t.agent, limit, until), Err(Some(Error::BadPermit)));
    }
    assert_eq!(t.permit.left(&t.person), CAP);
}

/// G17: the way out of the money. The shop does not deliver, and it all goes
/// back to the person, although the permission ended long before.
#[test]
fn if_the_shop_fails_the_person_gets_everything_back() {
    let t = setup();
    let id = t.sheet();
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    let mailbox = t.buy(&t.agent, id, LIMIT).unwrap();
    t.stop(&t.person);
    t.close(id);
    t.env.ledger().set_timestamp(START + 3_000);
    assert_eq!(Mailbox::new(&t.env, &mailbox).collect(), LIMIT);
    assert_eq!(t.bal(&t.person), SAVINGS);
    assert_eq!((t.bal(&t.shop), t.bal(&t.agent)), (0, 0));
}

/// Whatever the agent tries, in any order, no more than the limit ever leaves.
#[test]
fn no_mix_of_purchases_goes_over_the_limit() {
    let mut seed = 7u32;
    let mut next = |n: u32| { seed = seed.wrapping_mul(1_103_515_245).wrapping_add(12_345); (seed >> 16) % n };
    for _ in 0..12 {
        let t = setup();
        let sheets: std::vec::Vec<u32> = (0..4).map(|_| t.sheet()).collect();
        let cap = 50_0000000 + i128::from(next(200)) * 1_0000000;
        t.allow(&t.agent, cap, UNTIL).unwrap();
        let mut spent = 0; // counted here, without asking the contract
        for _ in 0..8 {
            let limit = 52_0000000 + i128::from(next(40)) * 1_0000000;
            if t.buy(&t.agent, sheets[next(4) as usize], limit).is_ok() { spent += limit; }
            assert!(spent <= cap);
            assert_eq!((t.bal(&t.person), t.permit.left(&t.person)), (SAVINGS - spent, cap - spent));
        }
    }
}

/// What an explorer or another program can follow.
#[test]
fn it_says_what_happened() {
    let t = setup();
    let id = t.sheet();
    let here = &t.permit.address;
    let (owner, agent) = (t.person.clone(), t.agent.clone());
    let last = || t.env.events().all().filter_by_contract(here);
    t.allow(&t.agent, CAP, UNTIL).unwrap();
    assert!(last() == std::vec![Allowed { owner: owner.clone(), agent: agent.clone(), shop: t.shop.clone(), limit: CAP, until: UNTIL }.to_xdr(&t.env, here)]);
    let mailbox = t.buy(&t.agent, id, LIMIT).unwrap();
    assert!(last() == std::vec![Bought { owner: owner.clone(), agent, purchase: id, limit: LIMIT, mailbox }.to_xdr(&t.env, here)]);
    assert!(t.stop(&t.person));
    assert!(last() == std::vec![Stopped { owner }.to_xdr(&t.env, here)]);
}
