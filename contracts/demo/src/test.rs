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

struct T { env: Env, demo: DemoClient<'static>, nestra: Real<'static>, token: Address, treasury: Address, caro: Address }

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
    let caro = Address::generate(&env);
    T { demo: DemoClient::new(&env, &demo), nestra: Real::new(&env, &nestra), env, token, treasury, caro }
}

impl T {
    fn bal(&self, who: &Address) -> i128 { TokenClient::new(&self.env, &self.token).balance(who) }
    fn who(&self, who: u32) -> Address { self.demo.get_stage().cast.get(who).unwrap() }
    /// Only Caro signs. If any other signature were needed, this would fail.
    fn prepare(&self, scene: Scene) -> u32 {
        let (caro, demo) = (&self.caro, &self.demo.address);
        let trust = MockAuthInvoke { contract: &self.token, fn_name: "trust", args: (caro.clone(),).into_val(&self.env), sub_invokes: &[] };
        let pay = MockAuthInvoke { contract: &self.token, fn_name: "transfer", args: (caro.clone(), self.nestra.address.clone(), CARO_DEPOSIT).into_val(&self.env), sub_invokes: &[] };
        let pay = [pay];
        let take = MockAuthInvoke { contract: &self.nestra.address, fn_name: "take", args: (0u32, 0u32, 2u32, caro.clone(), CARO_DEPOSIT).into_val(&self.env), sub_invokes: &pay };
        let subs = [trust, take];
        self.demo.mock_auths(&[MockAuth {
            address: caro,
            invoke: &MockAuthInvoke { contract: demo, fn_name: "prepare", args: (caro.clone(), scene).into_val(&self.env), sub_invokes: &subs },
        }]).prepare(caro, &scene)
    }
    fn caro_takes_the_last_place(&self, id: u32) {
        let args = (id, 0u32, 2u32, self.caro.clone(), CARO_DEPOSIT).into_val(&self.env);
        let pay = [MockAuthInvoke { contract: &self.token, fn_name: "transfer", args: (self.caro.clone(), self.nestra.address.clone(), CARO_DEPOSIT).into_val(&self.env), sub_invokes: &[] }];
        self.nestra.mock_auths(&[MockAuth { address: &self.caro, invoke: &MockAuthInvoke { contract: &self.nestra.address, fn_name: "take", args, sub_invokes: &pay } }])
            .take(&id, &0, &2, &self.caro, &CARO_DEPOSIT);
    }
    fn caro_confirms(&self, id: u32) {
        let args = (id, self.caro.clone()).into_val(&self.env);
        self.nestra.mock_auths(&[MockAuth { address: &self.caro, invoke: &MockAuthInvoke { contract: &self.nestra.address, fn_name: "confirm", args, sub_invokes: &[] } }])
            .confirm(&id, &self.caro);
    }
}

/// A1, A2 and A3 with the official numbers, and only Caro's signature.
#[test]
fn whole_story_with_only_caro_signing() {
    let t = setup();
    let id = t.prepare(Scene::LastSpot);
    assert_eq!(t.bal(&t.caro), 20_00 * CENT);
    assert_eq!(t.nestra.quote(&id), Some(43_68 * CENT));
    t.caro_takes_the_last_place(id);
    assert_eq!(t.nestra.quote(&id), Some(40_56 * CENT));
    assert_eq!(t.nestra.settle(&id), Status::Settled(39_00 * CENT));
    assert_eq!(t.nestra.claim(&id, &t.caro), 5_3152 * CENT / 100);
    t.demo.ready(&id);
    t.caro_confirms(id);
    t.demo.finish(&id);
    fits(&t);
    t.demo.tidy();
    fits(&t);
    // Everything but Caro's money and the fees is back for the next visit:
    // she got 20.00 and paid 14.6848, and 18.72 are the fees.
    assert_eq!(t.bal(&t.demo.address), POT - CARO_DEPOSIT + 14_6848 * CENT / 100 - 18_72 * CENT);
    for who in WORKSHOP..CAST {
        assert_eq!(t.bal(&t.who(who)), 0, "person {who}");
    }
    assert_eq!(t.nestra.collect_fees(), 18_72 * CENT);
    assert_eq!(t.bal(&t.treasury), 18_72 * CENT);
    assert_eq!(t.bal(&t.nestra.address), 0);
}

/// A5: the shop does not deliver and Caro takes everything back.
#[test]
fn caro_gets_everything_back_when_the_shop_does_not_deliver() {
    let t = setup();
    let id = t.prepare(Scene::NoDelivery);
    assert_eq!(t.bal(&t.caro), 0);
    assert_eq!(t.nestra.claim(&id, &t.caro), 5_3152 * CENT / 100); // the change, at once
    assert!(t.nestra.try_claim(&id, &t.caro).is_err());
    t.env.ledger().set_timestamp(START + 2 * SHORT);
    assert!(t.demo.try_ready(&id).is_err());
    t.nestra.claim(&id, &t.caro);
    assert_eq!(t.bal(&t.caro), CARO_DEPOSIT);
}

/// A8: nobody takes the last place, so the sheet does not count.
#[test]
fn ana_and_beto_get_everything_back_when_nobody_comes() {
    let t = setup();
    let id = t.prepare(Scene::NobodyCame);
    assert!(t.nestra.try_settle(&id).is_err());
    t.env.ledger().set_timestamp(START + SHORT);
    assert_eq!(t.nestra.settle(&id), Status::Settled(42_00 * CENT)); // the 4 whole sheets
    assert_eq!(t.nestra.claim(&id, &t.who(ANA)), ANA_DEPOSIT);
    assert_eq!(t.nestra.claim(&id, &t.who(BETO)), BETO_DEPOSIT);
}

#[test]
fn each_visit_has_its_own_purchase() {
    let t = setup();
    let first = t.prepare(Scene::LastSpot);
    let other = T { caro: Address::generate(&t.env), ..setup_clone(&t) };
    let second = other.prepare(Scene::LastSpot);
    assert_ne!(first, second);
    t.caro_takes_the_last_place(first);
    let seat = t.nestra.get(&second).shared.get(0).unwrap().seats.get(2).unwrap();
    assert_eq!((seat.buyer, seat.state), (None, OrderState::Held));
}
fn setup_clone(t: &T) -> T {
    T { env: t.env.clone(), demo: DemoClient::new(&t.env, &t.demo.address), nestra: Real::new(&t.env, &t.nestra.address), token: t.token.clone(), treasury: t.treasury.clone(), caro: t.caro.clone() }
}

/// Nobody can use the automatic people for something else.
#[test]
fn only_the_demo_can_move_its_people() {
    let t = setup();
    t.env.mock_all_auths();
    StellarAssetClient::new(&t.env, &t.token).mint(&t.who(ANA), &1); // something to steal
    t.env.set_auths(&[]);
    let args = (t.who(ANA), t.caro.clone(), 1i128).into_val(&t.env);
    assert!(PersonClient::new(&t.env, &t.who(ANA)).try_act(&t.token, &symbol_short!("transfer"), &args, &None).is_err());
    assert_eq!(t.bal(&t.who(ANA)), 1);
}

/// Without USDC there is no purchase: nothing is left half done.
#[test]
fn an_empty_pot_prepares_nothing() {
    let t = setup();
    t.prepare(Scene::LastSpot);
    t.prepare(Scene::LastSpot);
    assert_eq!(t.bal(&t.demo.address), 0);
    t.env.mock_all_auths();
    assert!(t.demo.try_prepare(&t.caro, &Scene::LastSpot).is_err());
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

/// Anyone can send Ana her change first. The visit still finishes.
#[test]
fn a_strangers_claim_does_not_stop_the_end() {
    let t = setup();
    let id = t.prepare(Scene::LastSpot);
    t.caro_takes_the_last_place(id);
    t.nestra.settle(&id);
    t.demo.ready(&id);
    t.nestra.claim(&id, &t.who(ANA));
    t.demo.finish(&id);
}
