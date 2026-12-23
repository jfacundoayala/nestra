extern crate std;
use super::*;
use nestra::{Client as Real, Config, OrderState, Status};
use soroban_sdk::{
    testutils::{Address as _, EnvTestConfig, Ledger, MockAuth, MockAuthInvoke},
    token::TokenClient,
};

/// The tests use the compiled contracts, the same files that get published.
mod nestra {
    soroban_sdk::contractimport!(file = "../wasm/nestra.wasm");
}
const PERSON: &[u8] = include_bytes!(concat!(env!("CARGO_MANIFEST_DIR"), "/../wasm/nestra_person.wasm"));
const DEMO: &[u8] = include_bytes!(concat!(env!("CARGO_MANIFEST_DIR"), "/../wasm/nestra_demo.wasm"));
const START: u64 = 1_000;
/// Enough for two visits.
const POT: i128 = 2 * 284_72 * CENT;

struct T { env: Env, demo: DemoClient<'static>, nestra: Real<'static>, token: Address, treasury: Address, emily: Address }

/// No `mock_all_auths` after the setup: every signature has to be real.
fn setup() -> T {
    let env = Env::new_with_config(EnvTestConfig { capture_snapshot_at_drop: false });
    env.ledger().set_timestamp(START);
    let token = env.register_stellar_asset_contract_v2(Address::generate(&env)).address();
    let treasury = Address::generate(&env);
    let config = Config {
        token: token.clone(), treasury: treasury.clone(), arbiter: Address::generate(&env),
        buyer_fee_bps: 400, seller_fee_bps: 400, review_secs: 300, arbiter_secs: 300,
    };
    let nestra = env.register(nestra::WASM, (config,));
    let person = env.deployer().upload_contract_wasm(PERSON);
    let demo = env.register(DEMO, (nestra.clone(), token.clone(), person));
    env.mock_all_auths();
    StellarAssetClient::new(&env, &token).mint(&demo, &POT);
    env.set_auths(&[]);
    let emily = Address::generate(&env);
    T { demo: DemoClient::new(&env, &demo), nestra: Real::new(&env, &nestra), env, token, treasury, emily }
}

impl T {
    fn bal(&self, who: &Address) -> i128 { TokenClient::new(&self.env, &self.token).balance(who) }
    fn who(&self, who: u32) -> Address { self.demo.get_stage().cast.get(who).unwrap() }
    /// Only Emily signs. If any other signature were needed, this would fail.
    fn prepare(&self, scene: Scene) -> u32 {
        let (emily, demo) = (&self.emily, &self.demo.address);
        let trust = MockAuthInvoke { contract: &self.token, fn_name: "trust", args: (emily.clone(),).into_val(&self.env), sub_invokes: &[] };
        let pay = MockAuthInvoke { contract: &self.token, fn_name: "transfer", args: (emily.clone(), self.nestra.address.clone(), EMILY_DEPOSIT).into_val(&self.env), sub_invokes: &[] };
        let pay = [pay];
        let take = MockAuthInvoke { contract: &self.nestra.address, fn_name: "take", args: (0u32, 0u32, 2u32, emily.clone(), EMILY_DEPOSIT).into_val(&self.env), sub_invokes: &pay };
        let subs = [trust, take];
        self.demo.mock_auths(&[MockAuth {
            address: emily,
            invoke: &MockAuthInvoke { contract: demo, fn_name: "prepare", args: (emily.clone(), scene).into_val(&self.env), sub_invokes: &subs },
        }]).prepare(emily, &scene)
    }
    fn emily_takes_the_last_place(&self, id: u32) {
        let args = (id, 0u32, 2u32, self.emily.clone(), EMILY_DEPOSIT).into_val(&self.env);
        let pay = [MockAuthInvoke { contract: &self.token, fn_name: "transfer", args: (self.emily.clone(), self.nestra.address.clone(), EMILY_DEPOSIT).into_val(&self.env), sub_invokes: &[] }];
        self.nestra.mock_auths(&[MockAuth { address: &self.emily, invoke: &MockAuthInvoke { contract: &self.nestra.address, fn_name: "take", args, sub_invokes: &pay } }])
            .take(&id, &0, &2, &self.emily, &EMILY_DEPOSIT);
    }
    fn emily_confirms(&self, id: u32) {
        let args = (id, self.emily.clone()).into_val(&self.env);
        self.nestra.mock_auths(&[MockAuth { address: &self.emily, invoke: &MockAuthInvoke { contract: &self.nestra.address, fn_name: "confirm", args, sub_invokes: &[] } }])
            .confirm(&id, &self.emily);
    }
}

/// A1, A2 and A3 with the official numbers, and only Emily's signature.
#[test]
fn whole_story_with_only_emily_signing() {
    let t = setup();
    let id = t.prepare(Scene::LastSpot);
    assert_eq!(t.bal(&t.emily), 20_00 * CENT);
    assert_eq!(t.nestra.quote(&id), Some(43_68 * CENT));
    t.emily_takes_the_last_place(id);
    assert_eq!(t.nestra.quote(&id), Some(40_56 * CENT));
    assert_eq!(t.nestra.settle(&id), Status::Settled(39_00 * CENT));
    assert_eq!(t.nestra.claim(&id, &t.emily), 5_3152 * CENT / 100);
    t.demo.ready(&id);
    t.emily_confirms(id);
    t.demo.finish(&id);
    fits(&t);
    t.demo.tidy();
    fits(&t);
    // Everything but Emily's money and the fees is back for the next visit:
    // she got 20.00 and paid 14.6848, and 18.72 are the fees.
    assert_eq!(t.bal(&t.demo.address), POT - EMILY_DEPOSIT + 14_6848 * CENT / 100 - 18_72 * CENT);
    for who in WORKSHOP..CAST {
        assert_eq!(t.bal(&t.who(who)), 0, "person {who}");
    }
    assert_eq!(t.nestra.collect_fees(), 18_72 * CENT);
    assert_eq!(t.bal(&t.treasury), 18_72 * CENT);
    assert_eq!(t.bal(&t.nestra.address), 0);
}

/// A5: the shop does not deliver and Emily takes everything back.
#[test]
fn emily_gets_everything_back_when_the_shop_does_not_deliver() {
    let t = setup();
    let id = t.prepare(Scene::NoDelivery);
    assert_eq!(t.bal(&t.emily), 0);
    assert_eq!(t.nestra.claim(&id, &t.emily), 5_3152 * CENT / 100); // the change, at once
    assert!(t.nestra.try_claim(&id, &t.emily).is_err());
    t.env.ledger().set_timestamp(START + 2 * SHORT);
    assert!(t.demo.try_ready(&id).is_err());
    t.nestra.claim(&id, &t.emily);
    assert_eq!(t.bal(&t.emily), EMILY_DEPOSIT);
}

/// A8: nobody takes the last place, so the sheet does not count.
#[test]
fn sarah_and_mike_get_everything_back_when_nobody_comes() {
    let t = setup();
    let id = t.prepare(Scene::NobodyCame);
    assert!(t.nestra.try_settle(&id).is_err());
    t.env.ledger().set_timestamp(START + SHORT);
    assert_eq!(t.nestra.settle(&id), Status::Settled(42_00 * CENT)); // the 4 whole sheets
    assert_eq!(t.nestra.claim(&id, &t.who(SARAH)), SARAH_DEPOSIT);
    assert_eq!(t.nestra.claim(&id, &t.who(MIKE)), MIKE_DEPOSIT);
}

#[test]
fn each_visit_has_its_own_purchase() {
    let t = setup();
    let first = t.prepare(Scene::LastSpot);
    let other = T { emily: Address::generate(&t.env), ..setup_clone(&t) };
    let second = other.prepare(Scene::LastSpot);
    assert_ne!(first, second);
    t.emily_takes_the_last_place(first);
    let seat = t.nestra.get(&second).shared.get(0).unwrap().seats.get(2).unwrap();
    assert_eq!((seat.buyer, seat.state), (None, OrderState::Held));
}
fn setup_clone(t: &T) -> T {
    T { env: t.env.clone(), demo: DemoClient::new(&t.env, &t.demo.address), nestra: Real::new(&t.env, &t.nestra.address), token: t.token.clone(), treasury: t.treasury.clone(), emily: t.emily.clone() }
}

/// Nobody can use the automatic people for something else.
#[test]
fn only_the_demo_can_move_its_people() {
    let t = setup();
    t.env.mock_all_auths();
    StellarAssetClient::new(&t.env, &t.token).mint(&t.who(SARAH), &1); // something to steal
    t.env.set_auths(&[]);
    let args = (t.who(SARAH), t.emily.clone(), 1i128).into_val(&t.env);
    assert!(PersonClient::new(&t.env, &t.who(SARAH)).try_act(&t.token, &symbol_short!("transfer"), &args, &None).is_err());
    assert_eq!(t.bal(&t.who(SARAH)), 1);
}

/// Without USDC there is no purchase: nothing is left half done.
#[test]
fn an_empty_pot_prepares_nothing() {
    let t = setup();
    t.prepare(Scene::LastSpot);
    t.prepare(Scene::LastSpot);
    assert_eq!(t.bal(&t.demo.address), 0);
    t.env.mock_all_auths();
    assert!(t.demo.try_prepare(&t.emily, &Scene::LastSpot).is_err());
    assert!(t.nestra.try_get(&2).is_err());
}

/// The heaviest call has to fit in one transaction of the network, with room.
#[test]
fn preparing_fits_in_one_transaction() {
    for scene in [Scene::LastSpot, Scene::NoDelivery, Scene::NobodyCame] {
        let t = setup();
        t.prepare(scene);
        fits(&t);
    }
}
fn fits(t: &T) {
    let r = t.env.cost_estimate().resources();
    std::println!("{r:?}");
    assert!(r.instructions < 200_000_000 && r.write_bytes < 66_000 && r.write_entries < 100);
}

/// Anyone can send Sarah her change first. The visit still finishes.
#[test]
fn a_strangers_claim_does_not_stop_the_end() {
    let t = setup();
    let id = t.prepare(Scene::LastSpot);
    t.emily_takes_the_last_place(id);
    t.nestra.settle(&id);
    t.demo.ready(&id);
    t.nestra.claim(&id, &t.who(SARAH));
    t.demo.finish(&id);
}
