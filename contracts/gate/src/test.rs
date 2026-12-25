extern crate std;
use super::*;
use mailbox::{Client as Mailbox, Order as MailboxOrder};
use nestra::{Client as Nestra, Config, OrderState, SeatPlan, Status, Tier};
use soroban_sdk::{
    testutils::{Address as _, EnvTestConfig, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient}, vec, IntoVal,
};

/// The tests use the compiled contracts, the same files that get published.
mod nestra {
    soroban_sdk::contractimport!(file = "../wasm/nestra.wasm");
}
mod mailbox {
    soroban_sdk::contractimport!(file = "../wasm/nestra_mailbox.wasm");
}
const START: u64 = 1_000;
const LIMIT: i128 = 60_0000000;

struct T { env: Env, gate: GateClient<'static>, nestra: Nestra<'static>, token: Address, shop: Address, workshop: Address, agent: Address, person: Address }

/// One shared sheet for two. After this, nobody signs unless the test says so.
fn setup() -> T {
    let env = Env::new_with_config(EnvTestConfig { capture_snapshot_at_drop: false });
    env.ledger().set_timestamp(START);
    let new = || Address::generate(&env);
    let token = env.register_stellar_asset_contract_v2(new()).address();
    let config = Config { token: token.clone(), treasury: new(), arbiter: new(), buyer_fee_bps: 400, seller_fee_bps: 400, review_secs: 300, arbiter_secs: 300 };
    let nestra = Nestra::new(&env, &env.register(nestra::WASM, (config,)));
    let code = env.deployer().upload_contract_wasm(mailbox::WASM);
    let gate = GateClient::new(&env, &env.register(Gate, (nestra.address.clone(), token.clone(), code)));
    let (shop, workshop, neighbour) = (new(), new(), new());
    env.mock_all_auths();
    let id = nestra.create(&shop, &vec![&env, Tier { min_qty: 1, unit_price: 100_0000000 }], &2, &1, &(START + 1_000), &1_000);
    nestra.set_workshop(&id, &workshop);
    let seat = SeatPlan { reserved: None, weight: 1, work: 0 };
    nestra.open_shared(&id, &vec![&env, seat.clone(), seat]);
    StellarAssetClient::new(&env, &token).mint(&neighbour, &LIMIT);
    nestra.take(&id, &0, &1, &neighbour, &LIMIT);
    let t = T { gate, nestra, token, shop, workshop, agent: new(), person: new(), env: env.clone() };
    StellarAssetClient::new(&env, &t.token).mint(&t.agent, &(3 * LIMIT));
    env.set_auths(&[]);
    t
}

impl T {
    fn order(&self) -> Order {
        Order { purchase: 0, shared: 0, seat: 0, limit: LIMIT, owner: self.person.clone(), refund: self.agent.clone() }
    }
    fn bal(&self, who: &Address) -> i128 { TokenClient::new(&self.env, &self.token).balance(who) }
    /// What x402 does: a plain USDC transfer signed by the agent, and nothing else.
    fn pay(&self, to: &Address, amount: i128) {
        let args = (self.agent.clone(), to.clone(), amount).into_val(&self.env);
        TokenClient::new(&self.env, &self.token)
            .mock_auths(&[MockAuth { address: &self.agent, invoke: &MockAuthInvoke { contract: &self.token, fn_name: "transfer", args, sub_invokes: &[] } }])
            .transfer(&self.agent, to, &amount);
        self.env.set_auths(&[]);
    }
    fn seat(&self) -> nestra::Seat { self.nestra.get(&0).shared.get(0).unwrap().seats.get(0).unwrap() }
    fn mailbox(&self) -> Mailbox<'static> { Mailbox::new(&self.env, &self.gate.address_of(&self.order())) }
    fn signed_by(&self, who: &Address, fn_name: &'static str) -> bool {
        let m = self.mailbox();
        let auth = [MockAuth { address: who, invoke: &MockAuthInvoke { contract: &m.address, fn_name, args: ().into_val(&self.env), sub_invokes: &[] } }];
        let signed = m.mock_auths(&auth);
        let done = if fn_name == "confirm" { matches!(signed.try_confirm(), Ok(Ok(()))) } else { matches!(signed.try_dispute(), Ok(Ok(()))) };
        self.env.set_auths(&[]);
        done
    }
    fn close(&self) {
        self.env.ledger().set_timestamp(START + 1_000);
        assert!(matches!(self.nestra.settle(&0), Status::Settled(_)));
    }
    fn ready(&self) {
        self.env.mock_all_auths();
        self.nestra.deliver(&0);
        self.env.set_auths(&[]);
    }
}

/// G3, G4, G6 and G8: from the payment to the pickup.
#[test]
fn an_agent_pays_and_its_person_picks_up() {
    let t = setup();
    let to = t.gate.address_of(&t.order());
    assert!(to.executable().is_none(), "it can be paid before it exists");
    t.pay(&to, LIMIT);
    assert!(t.gate.enter(&t.order()));
    assert_eq!(t.seat().buyer, Some(to.clone()));
    assert_eq!(t.mailbox().get_order(), MailboxOrder { purchase: 0, shared: 0, seat: 0, limit: LIMIT, owner: t.person.clone(), refund: t.agent.clone() });

    t.close();
    assert_eq!(t.mailbox().collect(), 8_0000000); // half of 104 is 52, out of 60
    assert_eq!(t.bal(&t.agent), 2 * LIMIT + 8_0000000);
    t.ready();
    assert_eq!(t.bal(&t.shop), 0, "paying does not pay the shop");
    assert!(!t.signed_by(&t.agent, "confirm"), "only the person confirms");
    assert!(t.signed_by(&t.person, "confirm"));
    assert_eq!(t.bal(&t.shop), 48_0000000);
    assert_eq!(t.bal(&to), 0);
    assert!(t.seat().state == OrderState::Paid);
}

/// G4: less money than agreed goes back, and the order can still be paid.
#[test]
fn a_short_payment_goes_back() {
    let t = setup();
    let to = t.gate.address_of(&t.order());
    t.pay(&to, LIMIT - 1);
    assert!(!t.gate.enter(&t.order()));
    assert_eq!((t.bal(&t.agent), t.seat().buyer), (3 * LIMIT, None));
    t.pay(&to, LIMIT);
    assert!(t.gate.enter(&t.order()));
}

/// G4: someone else took the spot, or the time is over.
#[test]
fn a_payment_for_a_spot_that_is_gone_goes_back() {
    let t = setup();
    let (mine, mut other) = (t.order(), t.order());
    other.owner = Address::generate(&t.env);
    assert_ne!(t.gate.address_of(&mine), t.gate.address_of(&other));
    t.pay(&t.gate.address_of(&mine), LIMIT);
    t.pay(&t.gate.address_of(&other), LIMIT);
    assert!(t.gate.enter(&other));
    assert!(!t.gate.enter(&mine));
    assert_eq!(t.bal(&t.agent), 2 * LIMIT);

    let t = setup();
    t.pay(&t.gate.address_of(&t.order()), LIMIT);
    t.env.ledger().set_timestamp(START + 1_000);
    assert!(!t.gate.enter(&t.order()));
    assert_eq!(t.bal(&t.agent), 3 * LIMIT);
}

/// G5: paying twice, or more than needed, does not lose the difference.
#[test]
fn a_second_payment_goes_back() {
    let t = setup();
    let to = t.gate.address_of(&t.order());
    t.pay(&to, LIMIT + 1);
    assert!(t.gate.enter(&t.order()));
    assert_eq!(t.bal(&t.agent), 2 * LIMIT);
    t.pay(&to, LIMIT);
    assert!(t.gate.enter(&t.order()), "it is still in");
    assert_eq!(t.bal(&t.agent), 2 * LIMIT);
}

/// The shop does not deliver: everything goes back to who paid.
#[test]
fn if_the_shop_fails_the_agent_gets_everything_back() {
    let t = setup();
    t.pay(&t.gate.address_of(&t.order()), LIMIT);
    t.gate.enter(&t.order());
    t.close();
    t.env.ledger().set_timestamp(START + 3_000);
    assert_eq!(t.mailbox().collect(), LIMIT);
    assert_eq!(t.bal(&t.agent), 3 * LIMIT);
}

/// Only the person can complain. If the arbiter agrees or never answers, the money goes back to who paid.
#[test]
fn the_person_can_complain() {
    for answers in [true, false] {
        let t = setup();
        let to = t.gate.address_of(&t.order());
        t.pay(&to, LIMIT);
        t.gate.enter(&t.order());
        t.close();
        t.ready();
        assert!(!t.signed_by(&t.agent, "dispute"));
        assert!(t.signed_by(&t.person, "dispute"));
        assert!(t.seat().state == OrderState::Disputed);
        if answers {
            t.env.mock_all_auths();
            t.nestra.resolve(&0, &to, &false);
            t.env.set_auths(&[]);
        } else {
            t.env.ledger().set_timestamp(START + 1_000 + 300 + 300);
        }
        assert_eq!(t.mailbox().collect(), LIMIT);
        assert_eq!((t.bal(&t.agent), t.bal(&t.shop)), (3 * LIMIT, 0));
    }
}

/// Nobody can send a payment back just before it is used.
#[test]
fn a_stranger_cannot_get_in_the_way() {
    let t = setup();
    assert!(!t.gate.enter(&t.order())); // opened empty, by a stranger
    t.pay(&t.gate.address_of(&t.order()), LIMIT);
    assert_eq!(t.mailbox().collect(), 0);
    assert!(t.gate.enter(&t.order()));
    assert_eq!(t.bal(&t.workshop), 0);
    // Anyone can send the change to the mailbox first. It still gets out.
    t.close();
    let to = t.mailbox().address.clone();
    assert_eq!(t.nestra.claim(&0, &to), 8_0000000);
    assert_eq!(t.mailbox().collect(), 8_0000000);
    assert_eq!(t.bal(&t.agent), 2 * LIMIT + 8_0000000);
}

/// An account that opens someone's mailbox in the middle of its own signature.
mod evil {
    use soroban_sdk::{auth::{Context, CustomAccountInterface}, contract, contractimpl, contracttype, crypto::Hash, Address, Env, Val, Vec};
    use super::{Order, GateClient};
    #[contracttype] #[derive(Clone)] pub enum K { Target }
    #[contract] pub struct Evil;
    #[contractimpl] impl Evil {
        pub fn aim(env: Env, gate: Address, order: Order) { env.storage().instance().set(&K::Target, &(gate, order)); }
    }
    #[contractimpl] impl CustomAccountInterface for Evil {
        type Signature = Val; type Error = soroban_sdk::Error;
        fn __check_auth(env: Env, _p: Hash<32>, _s: Val, _c: Vec<Context>) -> Result<(), soroban_sdk::Error> {
            let (gate, order): (Address, Order) = env.storage().instance().get(&K::Target).unwrap();
            let _ = GateClient::new(&env, &gate).try_enter(&order);
            Ok(())
        }
    }
}

/// A stranger's account uses the mailbox while it signs something else in
/// NESTRA, which cannot answer then. The payment must not bounce for that.
#[test]
fn a_stranger_cannot_bounce_a_good_payment() {
    use soroban_sdk::xdr::*;
    let t = setup();
    let e = &t.env;
    let evil = e.register(evil::Evil, ());
    evil::EvilClient::new(e, &evil).aim(&t.gate.address, &t.order());
    let to = t.gate.address_of(&t.order());
    t.pay(&to, LIMIT);
    assert_eq!(t.bal(&t.agent), 2 * LIMIT);
    let tiers = vec![e, Tier { min_qty: 1, unit_price: 100_0000000 }];
    let args: soroban_sdk::Vec<soroban_sdk::Val> = (evil.clone(), tiers.clone(), 2u32, 1u32, START + 1_000, 1_000u64).into_val(e);
    e.set_auths(&[SorobanAuthorizationEntry {
        credentials: SorobanCredentials::Address(SorobanAddressCredentials { address: evil.clone().into(), nonce: 7, signature_expiration_ledger: 100, signature: ScVal::Void }),
        root_invocation: SorobanAuthorizedInvocation {
            function: SorobanAuthorizedFunction::ContractFn(InvokeContractArgs { contract_address: t.nestra.address.clone().into(), function_name: "create".try_into().unwrap(), args: args.into() }),
            sub_invocations: Default::default(),
        },
    }]);
    t.nestra.create(&evil, &tiers, &2, &1, &(START + 1_000), &1_000);
    e.set_auths(&[]);
    assert_eq!(t.bal(&to), LIMIT, "it is still there");
    assert!(t.gate.enter(&t.order()));
}

/// The change cannot be delivered: the order gets in all the same.
#[test]
fn change_that_cannot_be_delivered_does_not_block_the_order() {
    let t = setup();
    let mut order = t.order();
    order.refund = Address::from_str(&t.env, "GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ"); // never held USDC
    let to = t.gate.address_of(&order);
    t.pay(&to, LIMIT + 1);
    assert!(t.gate.enter(&order));
    assert_eq!(t.bal(&to), 1);
}
