extern crate std;
use super::*;
use soroban_sdk::{testutils::{storage::{Instance as _, Persistent as _}, Address as _, EnvTestConfig, Ledger, MockAuth, MockAuthInvoke}, token::{StellarAssetClient, TokenClient}, vec, IntoVal};
use std::println;

const U: i128 = 10_000_000; // 1 USDC
const START: u64 = 100;
const END: u64 = 1_000;
const DELIVERY: u64 = 500;
const REVIEW: u64 = 300;
const ARBITER: u64 = 400;

struct T { env: Env, c: NestraClient<'static>, tok: Address, sup: Address, treasury: Address, arbiter: Address }

fn setup_with(wasm: Option<std::vec::Vec<u8>>, b: u32, s: u32) -> T { deploy(wasm, b, s, REVIEW, ARBITER) }
fn deploy(wasm: Option<std::vec::Vec<u8>>, buyer_fee_bps: u32, seller_fee_bps: u32, review_secs: u64, arbiter_secs: u64) -> T {
    let env = Env::new_with_config(EnvTestConfig { capture_snapshot_at_drop: false });
    env.mock_all_auths();
    env.ledger().set_timestamp(START);
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    // Lets a test freeze one account, to try what happens when it cannot be paid.
    sac.issuer().set_flag(soroban_sdk::testutils::IssuerFlags::RevocableFlag);
    let tok = sac.address();
    let (sup, treasury, arbiter) = (Address::generate(&env), Address::generate(&env), Address::generate(&env));
    let cfg = Config { token: tok.clone(), treasury: treasury.clone(), arbiter: arbiter.clone(), buyer_fee_bps, seller_fee_bps, review_secs, arbiter_secs };
    let id = match wasm { Some(w) => env.register(w.as_slice(), (cfg,)), None => env.register(Nestra, (cfg,)) };
    T { c: NestraClient::new(&env, &id), env, tok, sup, treasury, arbiter }
}
fn setup() -> T { setup_with(None, 0, 0) }
impl T {
    // 10+: 10, 30+: 8, 50+: 6
    fn tiers(&self) -> Vec<Tier> {
        vec![&self.env, Tier{min_qty:10,unit_price:10*U}, Tier{min_qty:30,unit_price:8*U}, Tier{min_qty:50,unit_price:6*U}]
    }
    fn offer(&self) -> u32 { self.c.create(&self.sup, &self.tiers(), &100, &60, &END, &DELIVERY) }
    fn buyer(&self) -> Address {
        let b = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.tok).mint(&b, &(10_000*U));
        b
    }
    fn join_raw(&self, id: u32, qty: u32, max: i128) -> Address { let b = self.buyer(); self.c.join(&id, &b, &qty, &max); b }
    fn join(&self, id: u32, qty: u32, max: i128) -> Address { self.join_raw(id, qty, max*U) }
    fn bal(&self, a: &Address) -> i128 { TokenClient::new(&self.env, &self.tok).balance(a) }
    fn held(&self) -> i128 { self.bal(&self.c.address) }
    fn at(&self, t: u64) { self.env.ledger().set_timestamp(t) }
    fn end(&self) { self.at(END) }
    /// One settled purchase: `a` 20 units and `b` 10 units at 8.
    fn settled(&self) -> (u32, Address, Address) {
        let id = self.offer(); let a = self.join(id, 20, 10); let b = self.join(id, 10, 10);
        self.end(); assert_eq!(self.c.settle(&id), Status::Settled(8*U));
        (id, a, b)
    }
}
macro_rules! fails { ($e:expr, $err:ident) => { assert_eq!($e.err(), Some(Ok(Error::$err))) } }

#[test]
fn price_drops_for_everyone_and_surplus_returns() {
    let t = setup(); let id = t.offer();
    let a = t.join(id, 5, 10);
    assert_eq!(t.c.quote(&id), None);
    let b = t.join(id, 10, 10);
    assert_eq!(t.c.quote(&id), Some(10*U));
    let c = t.join(id, 15, 10);
    assert_eq!(t.c.quote(&id), Some(8*U));
    let d = t.join(id, 20, 7);
    assert_eq!(t.c.quote(&id), Some(6*U));
    t.end();
    assert_eq!(t.c.settle(&id), Status::Settled(6*U));
    for (w, q) in [(&a,5),(&b,10),(&c,15),(&d,20)] {
        t.c.claim(&id, w); // surplus is free before delivery
        assert_eq!(t.bal(w), (10_000 - 6*q)*U);
    }
    assert_eq!((t.bal(&t.sup), t.held()), (0, 300*U)); // nobody was paid yet
    t.c.deliver(&id);
    for w in [&a,&b,&c,&d] { t.c.confirm(&id, w); }
    assert_eq!((t.bal(&t.sup), t.held()), (300*U, 0));
}

/// The two-reams example of the project document, with 4 % on each side.
#[test]
fn fees_are_exact_and_reach_the_treasury() {
    let t = setup_with(None, 400, 400);
    let tiers = vec![&t.env, Tier{min_qty:10,unit_price:10*U}, Tier{min_qty:20,unit_price:8*U}];
    let id = t.c.create(&t.sup, &tiers, &100, &60, &END, &DELIVERY);
    let a = t.join(id, 18, 12);
    assert_eq!(t.c.quote(&id), Some(104*U/10)); // 10.40, fee included
    let b = t.join(id, 2, 12);
    assert_eq!(t.c.quote(&id), Some(832*U/100)); // 8.32
    t.end(); t.c.settle(&id); t.c.deliver(&id);
    assert_eq!(t.c.claim(&id, &b), 736*U/100); // 24.00 - 16.64
    t.c.claim(&id, &a); t.c.confirm(&id, &a); t.c.confirm(&id, &b);
    assert_eq!(t.bal(&t.sup), 1536*U/10); // 160 - 4 %
    assert_eq!(t.held(), 128*U/10);
    assert_eq!(t.c.collect_fees(), 128*U/10);
    assert_eq!((t.bal(&t.treasury), t.held()), (128*U/10, 0));
    fails!(t.c.try_collect_fees(), NothingToClaim);
}

#[test]
fn a_limit_below_the_price_plus_fee_does_not_buy() {
    let t = setup_with(None, 400, 400); let id = t.offer();
    t.join(id, 10, 11); let b = t.join(id, 5, 10); // 10.00 < 10.40
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(10*U));
    assert_eq!(t.c.claim(&id, &b), 50*U);
    t.c.deliver(&id);
    fails!(t.c.try_confirm(&id, &b), WrongState);
    fails!(t.c.try_dispute(&id, &b), WrongState);
}

#[test]
fn buyer_below_price_is_left_out_and_fully_refunded() {
    let t = setup(); let id = t.offer();
    let a = t.join(id, 20, 10); let low = t.join(id, 15, 7); // 35 units, but only 20 accept 8
    t.end();
    assert_eq!(t.c.settle(&id), Status::Settled(10*U));
    assert_eq!(t.c.claim(&id, &low), 105*U);
    assert_eq!(t.bal(&low), 10_000*U);
    fails!(t.c.try_claim(&id, &a), NothingToClaim); // paid exactly its limit
    t.c.deliver(&id); t.c.confirm(&id, &a);
    assert_eq!((t.bal(&t.sup), t.held()), (200*U, 0));
}

#[test]
fn failed_campaign_refunds_everything() {
    let t = setup(); let id = t.offer();
    let a = t.join(id, 9, 10); t.end();
    assert_eq!(t.c.settle(&id), Status::Failed);
    fails!(t.c.try_deliver(&id), WrongState);
    fails!(t.c.try_confirm(&id, &a), WrongState);
    t.c.claim(&id, &a);
    assert_eq!((t.bal(&a), t.bal(&t.sup), t.held()), (10_000*U, 0, 0));
}

// ---------- the two flaws our own review found ----------

#[test]
fn stock_cannot_be_blocked_for_almost_nothing() {
    let t = setup(); let id = t.offer(); let troll = t.buyer();
    fails!(t.c.try_join(&id, &troll, &60, &1), LimitTooLow);
    fails!(t.c.try_join(&id, &troll, &60, &(6*U - 1)), LimitTooLow);
    fails!(t.c.try_join(&id, &troll, &61, &(10*U)), BadOrder); // more than one buyer may take
    assert_eq!(t.bal(&troll), 10_000*U);
    t.join(id, 30, 10);
}

#[test]
fn an_offer_has_a_longest_duration() {
    let t = setup(); let go = |end: u64, delivery: u64| t.c.try_create(&t.sup, &t.tiers(), &100, &60, &end, &delivery);
    fails!(go(4_000_000_000, DELIVERY), BadTerms);
    fails!(go(u64::MAX, DELIVERY), BadTerms);
    fails!(go(START + MAX_OPEN_SECS + 1, DELIVERY), BadTerms);
    fails!(go(END, MAX_DELIVERY_SECS + 1), BadTerms);
    fails!(go(END, 0), BadTerms);
    fails!(go(START, DELIVERY), BadTerms);
    assert!(go(START + MAX_OPEN_SECS, MAX_DELIVERY_SECS).is_ok());
}

// ---------- delivery ----------

#[test]
fn undelivered_purchase_returns_everything() {
    let t = setup(); let (id, a, b) = t.settled();
    t.c.claim(&id, &a); // took the surplus first
    t.at(END + DELIVERY - 1);
    fails!(t.c.try_claim(&id, &a), NothingToClaim);
    t.at(END + DELIVERY);
    fails!(t.c.try_deliver(&id), TooLate);
    t.c.claim(&id, &a); t.c.claim(&id, &b);
    assert_eq!((t.bal(&a), t.bal(&b), t.bal(&t.sup), t.held()), (10_000*U, 10_000*U, 0, 0));
    fails!(t.c.try_claim(&id, &a), NothingToClaim);
    fails!(t.c.try_confirm(&id, &a), WrongState); // the money already left
    fails!(t.c.try_release(&id), WrongState);
}

#[test]
fn silent_buyers_do_not_block_the_supplier() {
    let t = setup(); let (id, a, b) = t.settled(); t.c.deliver(&id);
    fails!(t.c.try_deliver(&id), WrongState);
    t.c.confirm(&id, &a);
    assert_eq!(t.bal(&t.sup), 160*U); // only what `a` received
    fails!(t.c.try_confirm(&id, &a), WrongState);
    t.at(END + REVIEW - 1); fails!(t.c.try_release(&id), TooEarly);
    t.at(END + REVIEW); assert_eq!(t.c.release(&id), 80*U);
    fails!(t.c.try_release(&id), NothingToClaim);
    fails!(t.c.try_dispute(&id, &b), WrongState);
    t.at(END + 1_000_000); t.c.claim(&id, &a); t.c.claim(&id, &b);
    assert_eq!((t.bal(&b), t.bal(&t.sup), t.held()), (9_920*U, 240*U, 0));
}

#[test]
fn a_complaint_freezes_only_that_order() {
    let t = setup(); let (id, a, b) = t.settled();
    fails!(t.c.try_dispute(&id, &a), WrongState); // not delivered yet
    t.c.deliver(&id); t.c.dispute(&id, &a);
    fails!(t.c.try_dispute(&id, &a), WrongState);
    fails!(t.c.try_resolve(&id, &b, &true), WrongState); // the arbiter cannot touch the others
    t.at(END + REVIEW); assert_eq!(t.c.release(&id), 80*U);
    t.c.resolve(&id, &a, &false);
    assert_eq!(t.c.claim(&id, &a), 200*U);
    fails!(t.c.try_resolve(&id, &a, &true), WrongState);
    fails!(t.c.try_confirm(&id, &a), WrongState);
    t.c.claim(&id, &b);
    assert_eq!((t.bal(&a), t.bal(&t.sup), t.held()), (10_000*U, 80*U, 0));
}

#[test]
fn arbiter_can_pay_the_supplier_and_a_buyer_can_withdraw_a_complaint() {
    let t = setup(); let (id, a, b) = t.settled(); t.c.deliver(&id);
    t.c.dispute(&id, &a); t.c.dispute(&id, &b);
    t.c.resolve(&id, &a, &true); t.c.confirm(&id, &b);
    t.c.claim(&id, &a); t.c.claim(&id, &b);
    assert_eq!((t.bal(&t.sup), t.held()), (240*U, 0));
}

#[test]
fn an_absent_arbiter_means_the_buyer_wins() {
    let t = setup(); let (id, a, _) = t.settled(); t.c.deliver(&id); t.c.dispute(&id, &a);
    t.at(END + REVIEW + ARBITER);
    fails!(t.c.try_resolve(&id, &a, &true), TooLate);
    assert_eq!(t.c.claim(&id, &a), 200*U);
}

#[test]
fn late_complaint_is_rejected() {
    let t = setup(); let (id, a, _) = t.settled(); t.c.deliver(&id);
    t.at(END + REVIEW); fails!(t.c.try_dispute(&id, &a), TooLate);
}

// ---------- abuse ----------

#[test]
fn rejects_abuse() {
    let t = setup(); let id = t.offer(); let a = t.join(id, 60, 10); let b = t.buyer();
    fails!(t.c.try_settle(&id), TooEarly);
    fails!(t.c.try_claim(&id, &a), NotSettled);
    fails!(t.c.try_confirm(&id, &a), WrongState);
    fails!(t.c.try_join(&id, &a, &1, &(10*U)), AlreadyJoined);
    fails!(t.c.try_join(&id, &b, &41, &(10*U)), Full);
    fails!(t.c.try_join(&id, &b, &0, &(10*U)), BadOrder);
    fails!(t.c.try_join(&id, &b, &2, &i128::MAX), BadOrder);
    fails!(t.c.try_join(&id, &t.sup, &1, &(10*U)), BadOrder);
    fails!(t.c.try_join(&id, &t.arbiter, &1, &(10*U)), BadOrder);
    fails!(t.c.try_get(&99), NotFound);
    t.end();
    fails!(t.c.try_join(&id, &b, &1, &(10*U)), Closed);
    t.c.settle(&id); t.c.claim(&id, &a);
    fails!(t.c.try_settle(&id), Closed);
    fails!(t.c.try_claim(&id, &a), NothingToClaim);
    fails!(t.c.try_claim(&id, &b), NotFound);
    let bad = vec![&t.env, Tier{min_qty:10,unit_price:U}, Tier{min_qty:20,unit_price:2*U}];
    fails!(t.c.try_create(&t.sup, &bad, &100, &60, &5000, &DELIVERY), BadTerms);
    let huge = vec![&t.env, Tier{min_qty:1,unit_price:i128::MAX}];
    fails!(t.c.try_create(&t.sup, &huge, &100, &60, &5000, &DELIVERY), BadTerms);
    fails!(t.c.try_create(&t.arbiter, &t.tiers(), &100, &60, &5000, &DELIVERY), BadTerms);
    fails!(t.c.try_create(&t.sup, &t.tiers(), &100, &0, &5000, &DELIVERY), BadTerms);
}

/// With somebody else's signature every protected step must fail.
#[test]
fn each_step_needs_the_right_signature() {
    let t = setup(); let (id, a, b) = t.settled(); t.c.deliver(&id); t.c.dispute(&id, &b);
    let new = t.buyer(); let id2 = { t.at(START); t.offer() };
    let sign = |who: &Address, name: &'static str, args: Vec<soroban_sdk::Val>| {
        t.env.mock_auths(&[MockAuth { address: who, invoke: &MockAuthInvoke { contract: &t.c.address, fn_name: name, args, sub_invokes: &[] } }]);
    };
    let e = &t.env;
    sign(&t.sup, "confirm", (id, a.clone()).into_val(e)); assert!(t.c.try_confirm(&id, &a).is_err());
    sign(&t.sup, "dispute", (id, a.clone()).into_val(e)); assert!(t.c.try_dispute(&id, &a).is_err());
    sign(&b, "resolve", (id, b.clone(), false).into_val(e)); assert!(t.c.try_resolve(&id, &b, &false).is_err());
    sign(&t.sup, "resolve", (id, b.clone(), true).into_val(e)); assert!(t.c.try_resolve(&id, &b, &true).is_err());
    sign(&a, "join", (id2, new.clone(), 1u32, 10*U).into_val(e)); assert!(t.c.try_join(&id2, &new, &1, &(10*U)).is_err());
    sign(&a, "create", (t.sup.clone(), t.tiers(), 100u32, 60u32, END, DELIVERY).into_val(e));
    assert!(t.c.try_create(&t.sup, &t.tiers(), &100, &60, &END, &DELIVERY).is_err());
    // and the right one works
    sign(&a, "confirm", (id, a.clone()).into_val(e)); t.c.confirm(&id, &a);
    sign(&t.arbiter, "resolve", (id, b.clone(), false).into_val(e)); t.c.resolve(&id, &b, &false);
}

#[test]
fn deliver_needs_the_supplier() {
    let t = setup(); let (id, _, _) = t.settled();
    t.env.set_auths(&[]);
    assert!(t.c.try_deliver(&id).is_err());
}

/// The limits themselves are accepted; one step beyond is not.
#[test]
fn unsafe_settings_cannot_be_deployed() {
    let ok = |b, s, r, a| std::panic::catch_unwind(|| { deploy(None, b, s, r, a); }).is_ok();
    assert!(ok(MAX_FEE_BPS, MAX_FEE_BPS, MAX_REVIEW_SECS, MAX_ARBITER_SECS));
    assert!(ok(0, 0, MIN_WINDOW_SECS, MIN_WINDOW_SECS));
    assert!(!ok(MAX_FEE_BPS + 1, 0, REVIEW, ARBITER));
    assert!(!ok(0, MAX_FEE_BPS + 1, REVIEW, ARBITER));
    assert!(!ok(0, 0, MIN_WINDOW_SECS - 1, ARBITER));
    assert!(!ok(0, 0, MAX_REVIEW_SECS + 1, ARBITER));
    assert!(!ok(0, 0, REVIEW, MIN_WINDOW_SECS - 1));
    assert!(!ok(0, 0, REVIEW, MAX_ARBITER_SECS + 1));
}

// ---------- found by the independent review ----------

#[test]
fn a_disputed_order_stays_frozen_until_the_arbiter_runs_out_of_time() {
    let t = setup(); let (id, a, _) = t.settled(); t.c.deliver(&id); t.c.dispute(&id, &a);
    assert_eq!(t.c.claim(&id, &a), 40*U); // only the surplus
    fails!(t.c.try_claim(&id, &a), NothingToClaim);
    t.at(END + REVIEW + ARBITER - 1); fails!(t.c.try_claim(&id, &a), NothingToClaim);
    t.at(END + REVIEW + ARBITER); assert_eq!(t.c.claim(&id, &a), 160*U);
}

#[test]
fn one_buyer_cannot_sink_an_offer() {
    let t = setup(); let tiers = vec![&t.env, Tier{min_qty:10,unit_price:10*U}, Tier{min_qty:100,unit_price:6*U}];
    fails!(t.c.try_create(&t.sup, &tiers, &100, &91, &END, &DELIVERY), BadTerms);
    let id = t.c.create(&t.sup, &tiers, &100, &90, &END, &DELIVERY);
    t.join(id, 90, 6); t.join(id, 10, 10); // the biggest low order still leaves room
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(6*U));
}

#[test]
fn unreachable_tiers_are_rejected() {
    let t = setup(); let tiers = |n: u32| vec![&t.env, Tier{min_qty:n,unit_price:U}];
    fails!(t.c.try_create(&t.sup, &tiers(41), &100, &2, &END, &DELIVERY), BadTerms);
    t.c.create(&t.sup, &tiers(40), &100, &2, &END, &DELIVERY);
}

#[test]
fn the_buyer_list_is_limited() {
    let t = setup(); let id = t.offer();
    for _ in 0..MAX_BUYERS { t.join(id, 1, 10); }
    let b = t.buyer(); fails!(t.c.try_join(&id, &b, &1, &(10*U)), Full);
}

/// A known limit: orders are limited by count. 1 unit each at the best price is
/// enough to take them all, and the money comes back when the purchase fails.
#[test]
fn twenty_orders_of_one_unit_keep_real_buyers_out() {
    let t = setup_with(None, 400, 400);
    let id = t.offer();
    let mut small = std::vec::Vec::new();
    for _ in 0..MAX_BUYERS {
        small.push(t.join_raw(id, 1, 62_400_000));
    }
    assert_eq!(t.held(), 1_248_000_000);
    let real = t.buyer();
    fails!(t.c.try_join(&id, &real, &10, &(12*U)), Full);
    t.end();
    assert_eq!(t.c.settle(&id), Status::Failed);
    for b in &small {
        assert_eq!(t.c.claim(&id, b), 62_400_000);
        assert_eq!(t.bal(b), 10_000*U);
    }
    assert_eq!(t.held(), 0);
}

/// With those orders in, spots can still be taken. But only 15 fit next to 20
/// orders, so 7 sheets at most, and the first price step needs 10.
#[test]
fn shared_sheets_cannot_save_a_purchase_full_of_tiny_orders() {
    let t = setup_with(None, 400, 400);
    let id = t.offer();
    for _ in 0..MAX_BUYERS {
        t.join_raw(id, 1, 62_400_000);
    }
    t.c.set_workshop(&id, &Address::generate(&t.env));
    let two = plan(&t.env, &[(1, 0), (1, 0)]);
    for _ in 0..7 {
        let sheet = t.c.open_shared(&id, &two);
        t.c.take(&id, &sheet, &0, &t.buyer(), &(10*U));
        t.c.take(&id, &sheet, &1, &t.buyer(), &(10*U));
    }
    fails!(t.c.try_open_shared(&id, &two), Full);
    t.end();
    assert_eq!(t.c.settle(&id), Status::Failed);
}

fn account_without_trustline(env: &Env) -> Address {
    Address::from_str(env, "GAAQEAYEAUDAOCAJBIFQYDIOB4IBCEQTCQKRMFYYDENBWHA5DYPSABOV")
}

#[test]
fn a_supplier_who_cannot_receive_cannot_publish() {
    let t = setup(); let s = account_without_trustline(&t.env);
    fails!(t.c.try_create(&s, &t.tiers(), &100, &60, &END, &DELIVERY), SupplierCannotReceive);
}

/// The supplier account stopped working after publishing and never came back.
#[test]
fn money_the_supplier_cannot_receive_goes_back_in_the_end() {
    let t = setup(); let (id, a, b) = t.settled(); t.c.deliver(&id);
    t.c.claim(&id, &a);
    StellarAssetClient::new(&t.env, &t.tok).set_authorized(&t.sup, &false);
    t.at(END + REVIEW + UNPAID_SECS - 1); fails!(t.c.try_claim(&id, &a), NothingToClaim);
    t.at(END + REVIEW + UNPAID_SECS); assert_eq!(t.c.claim(&id, &a), 160*U);
    fails!(t.c.try_claim(&id, &a), NothingToClaim);
    StellarAssetClient::new(&t.env, &t.tok).set_authorized(&t.sup, &true);
    assert_eq!(t.c.release(&id), 80*U); // `b` had not taken it back
    t.c.claim(&id, &b);
    assert_eq!((t.bal(&a), t.bal(&t.sup), t.held()), (10_000*U, 80*U, 0));
}

/// Everyone picked up and nobody asked for the payment. Taking the change late
/// pays the supplier; it never gives the goods away.
#[test]
fn forgetting_the_payment_does_not_give_the_goods_away() {
    let t = setup_with(None, 400, 400);
    let id = t.offer(); let a = t.join_raw(id, 20, 104*U/10); let b = t.join_raw(id, 10, 104*U/10);
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(8*U)); t.c.deliver(&id);
    t.c.claim(&id, &b);
    t.at(END + REVIEW + UNPAID_SECS);
    assert_eq!(t.c.claim(&id, &a), 208*U - 1_664_000_000);  // only the change
    assert_eq!(t.c.claim(&id, &b), 0);                      // no change left, but it pays
    assert_eq!(t.bal(&t.sup), 240*U*96/100);
    for x in [&a, &b] { fails!(t.c.try_claim(&id, x), NothingToClaim); }
    fails!(t.c.try_release(&id), NothingToClaim);
    t.c.collect_fees();
    assert_eq!((t.bal(&t.treasury), t.held()), (240*U*8/100, 0));
}

/// The same for a place of a shared sheet: the workshop gets its part too, or it waits for it.
#[test]
fn a_late_payment_of_a_place_pays_the_workshop_too() {
    use soroban_sdk::{testutils::Events as _, Event};
    let s = shared_with(400, 400, 10); let (t, id) = (&s.t, s.id); let (e, me) = (&t.env, &t.c.address);
    let (sh, all) = before_emily(&s); let (sarah, mike) = (&all[2], &all[3]);
    t.c.take(&id, &sh, &2, &all[4], &(20*U));
    t.end(); t.c.settle(&id); t.c.deliver(&id);
    t.at(END + REVIEW + UNPAID_SECS);
    assert_eq!(t.c.claim(&id, sarah), 60*U - 449_280_000);
    assert!(e.events().all().filter_by_contract(me) == std::vec![
        Paid { id, buyer: sarah.clone(), supplier: 224_640_000, workshop: 190_080_000, fee: 34_560_000 }.to_xdr(e, me),
        Returned { id, buyer: sarah.clone(), amount: 150_720_000 }.to_xdr(e, me)]);
    assert_eq!((t.bal(&t.sup), t.bal(&s.w)), (224_640_000, 190_080_000));
    let sac = StellarAssetClient::new(e, &t.tok);
    sac.set_authorized(&s.w, &false);
    assert_eq!(t.c.claim(&id, mike), 34*U - 215_072_000);
    assert!(e.events().all().filter_by_contract(me) == std::vec![
        Paid { id, buyer: mike.clone(), supplier: 89_856_000, workshop: 108_672_000, fee: 16_544_000 }.to_xdr(e, me),
        Owed { id, workshop: s.w.clone(), amount: 108_672_000 }.to_xdr(e, me),
        Returned { id, buyer: mike.clone(), amount: 124_928_000 }.to_xdr(e, me)]);
    sac.set_authorized(&s.w, &true);
    assert_eq!(t.c.collect_owed(&s.w), 108_672_000);
    assert_eq!(t.c.collect_fees(), 34_560_000 + 16_544_000);
}

#[test]
fn stored_data_outlives_every_deadline() {
    let t = setup(); let id = t.offer();
    let longest = (MAX_OPEN_SECS + MAX_DELIVERY_SECS + MAX_REVIEW_SECS + MAX_ARBITER_SECS.max(UNPAID_SECS)) / 5;
    t.env.as_contract(&t.c.address, || {
        assert!(t.env.storage().persistent().get_ttl(&Key::Campaign(id)) as u64 > longest);
        assert!(t.env.storage().instance().get_ttl() as u64 > longest);
    });
}

#[test]
fn campaigns_do_not_share_money() {
    let t = setup(); let (x, y) = (t.offer(), t.offer());
    let a = t.join(x, 50, 10); let b = t.join(y, 5, 10);
    t.end(); t.c.settle(&x); t.c.settle(&y); t.c.claim(&x, &a); t.c.claim(&y, &b); t.c.deliver(&x); t.c.confirm(&x, &a);
    assert_eq!((t.bal(&b), t.bal(&t.sup), t.held()), (10_000*U, 300*U, 0));
}

/// Random purchases with random fees and a random ending for every buyer.
/// The expected balances are worked out here, apart from the contract.
#[test] fn random_campaigns_1() { random_campaigns(42) }
#[test] fn random_campaigns_2() { random_campaigns(4242) }
#[test] fn random_campaigns_3() { random_campaigns(777) }
#[test] fn random_campaigns_4() { random_campaigns(90210) }

fn random_campaigns(seed: u64) {
    let mut s = seed;
    let mut r = |n: u64| { s ^= s << 13; s ^= s >> 7; s ^= s << 17; s % n };
    let (mut ok, mut failed, mut undelivered, mut disputed) = (0, 0, 0, 0);
    for _ in 0..500 {
        let (bf, sf) = (r(1200) as u32, r(1200) as u32);
        let t = setup_with(None, bf, sf);
        t.env.cost_estimate().budget().reset_unlimited();
        // odd prices, so that rounding matters
        let (p3, d2, d1) = (30_000_001 + r(9_999_999) as i128, 1 + r(20_000_000) as i128, 1 + r(20_000_000) as i128);
        let list = [(10u32, p3 + d2 + d1), (25, p3 + d2), (40, p3)];
        let mut tiers = Vec::new(&t.env);
        for (q, p) in list { tiers.push_back(Tier{min_qty:q,unit_price:p}); }
        let id = t.c.create(&t.sup, &tiers, &200, &60, &END, &DELIVERY);
        let with_fee = |p: i128| { let x = p * (10_000 + bf as i128); if x % 10_000 == 0 { x / 10_000 } else { x / 10_000 + 1 } };
        let n = 1 + r(8);
        let bs: std::vec::Vec<_> = (0..n).map(|_| { let (q, m) = (1 + r(12) as u32, with_fee(p3) + r(60_000_000) as i128); (t.join_raw(id, q, m), q, m) }).collect();
        let want = list.iter().rev().find(|(min, p)| bs.iter().filter(|b| b.2 >= with_fee(*p)).map(|b| b.1).sum::<u32>() >= *min).map(|x| x.1);
        t.end();
        let st = t.c.settle(&id);
        assert_eq!(st, want.map_or(Status::Failed, Status::Settled));
        let delivered = want.is_some() && r(5) != 0;
        if delivered { t.c.deliver(&id); }
        match (want, delivered) { (None, _) => failed += 1, (_, false) => undelivered += 1, _ => ok += 1 }
        // 0 silent, 1 confirms, 2 buyer wins, 3 supplier wins, 4 arbiter absent
        let mut paid = std::vec::Vec::new();
        for (b, _, m) in &bs {
            if r(2) == 0 { let _ = t.c.try_claim(&id, b); }
            let won = want.is_some_and(|p| *m >= with_fee(p));
            let act = r(5);
            if won && delivered {
                if act >= 2 { t.c.dispute(&id, b); disputed += 1; }
                match act { 1 => t.c.confirm(&id, b), 2 => t.c.resolve(&id, b, &false), 3 => t.c.resolve(&id, b, &true), _ => () }
            }
            paid.push(won && delivered && matches!(act, 0 | 1 | 3));
            if won && !delivered && act == 1 { fails!(t.c.try_confirm(&id, b), WrongState); }
        }
        t.at(END + DELIVERY + REVIEW + ARBITER);
        let _ = t.c.try_release(&id);
        let (mut sup, mut spent) = (0, 0);
        for ((b, q, m), paid) in bs.iter().zip(paid) {
            let _ = t.c.try_claim(&id, b);
            assert!(t.c.try_claim(&id, b).is_err());
            let q = *q as i128;
            let cost = if paid { with_fee(want.unwrap()) * q } else { 0 };
            assert!(cost <= q*m);
            assert_eq!(t.bal(b), 10_000*U - cost);
            spent += cost;
            if paid { let g = want.unwrap() * q; sup += g - g * sf as i128 / 10_000; }
        }
        let _ = t.c.try_collect_fees();
        assert_eq!((t.bal(&t.sup), t.bal(&t.treasury), t.held()), (sup, spent - sup, 0));
    }
    println!("random: {ok} delivered, {undelivered} undelivered, {failed} failed, {disputed} complaints");
    assert!(ok > 50 && failed > 50 && undelivered > 20 && disputed > 100);
}

type L = (Vec<Piece>, Vec<Placement>);
fn demo(e: &Env) -> L {
    let mut p = Vec::new(e); let mut a = Vec::new(e);
    for (x,y,w,h) in [(10,10,580,380),(10,410,380,280),(410,410,380,280),(810,410,180,160),(1010,410,180,160),(810,590,180,160),(1010,590,180,160),(600,10,580,380)] {
        p.push_back(Piece{w,h}); a.push_back(Placement{x,y,rotated:false});
    }
    (p, a)
}

#[test]
fn layout_accepts_good_and_rejects_bad_plans() {
    let t = setup(); let (p, a) = demo(&t.env);
    let go = |p: &Vec<Piece>, a: &Vec<Placement>| t.c.try_check_layout(&1200, &800, &10, p, a);
    assert_eq!(go(&p, &a), Ok(Ok(())));
    let mut m = a.clone(); m.set(7, Placement{x:599,y:10,rotated:false}); // 9 mm gap
    assert_eq!(go(&p, &m), Err(Ok(Error::Overlap)));
    let mut m = a.clone(); m.set(7, Placement{x:611,y:10,rotated:false});
    assert_eq!(go(&p, &m), Err(Ok(Error::OutOfSheet)));
    let mut m = a.clone(); m.set(7, Placement{x:u32::MAX,y:10,rotated:false});
    assert_eq!(go(&p, &m), Err(Ok(Error::OutOfSheet)));
    let mut m = a.clone(); m.pop_back();
    assert_eq!(go(&p, &m), Err(Ok(Error::LayoutMismatch)));
    let mut q = p.clone(); q.set(0, Piece{w:600,h:380}); // tampered size
    assert_eq!(go(&q, &a), Err(Ok(Error::Overlap)));
}

#[test]
fn the_edge_turned_parts_and_empty_parts_count() {
    let t = setup();
    let go = |w, h, x, y, rotated| t.c.try_check_layout(&500, &300, &10, &Vec::from_array(&t.env, [Piece{w,h}]), &Vec::from_array(&t.env, [Placement{x,y,rotated}]));
    // The saw also passes between a part and each of the four edges.
    assert_eq!(go(480, 280, 10, 10, false), Ok(Ok(())));
    for (x, y) in [(9, 10), (10, 9), (11, 10), (10, 11)] {
        assert_eq!(go(480, 280, x, y, false), Err(Ok(Error::OutOfSheet)));
    }
    // Turned, the same part swaps its sides.
    assert_eq!(go(280, 480, 10, 10, true), Ok(Ok(())));
    assert_eq!(go(480, 280, 10, 10, true), Err(Ok(Error::OutOfSheet)));
    for (w, h) in [(0, 280), (480, 0)] {
        assert_eq!(go(w, h, 10, 10, false), Err(Ok(Error::LayoutMismatch)));
    }
}

fn report(e: &Env, what: &str) {
    let r = e.cost_estimate().resources();
    println!("{what}: {:.2}M instr, {} KB mem, {} write entries, {} write bytes", r.instructions as f64/1e6, r.mem_bytes/1024, r.write_entries, r.write_bytes);
}

/// The largest purchases the limits allow: every price step, every sheet that can be opened and
/// withdrawn, and 50 payments between whole orders (one each) and spots (two each).
fn measure_largest(w: &[u8], orders: u32, sheets: &[u32]) {
    use soroban_sdk::xdr::ToXdr;
    let t = setup_with(Some(w.to_vec()), 400, 400); let e = &t.env;
    let shop = t.buyer(); let workshop = t.buyer();
    let steps = Vec::from_array(e, [1, 2, 3, 4, 5].map(|n| Tier { min_qty: n, unit_price: (11 - n as i128) * U }));
    let id = t.c.create(&shop, &steps, &100, &5, &END, &DELIVERY);
    t.c.set_workshop(&id, &workshop);
    let plan = |places: u32| { let mut v = Vec::new(e); for _ in 0..places { v.push_back(SeatPlan { weight: 100, work: U, reserved: None }); } v };
    for _ in 0..MAX_SHARED - sheets.len() as u32 { let dropped = t.c.open_shared(&id, &plan(MAX_SEATS)); t.c.drop_shared(&id, &dropped); }
    println!("\n{orders} orders and {} spots", sheets.iter().sum::<u32>());
    let mut last = shop.clone();
    for _ in 0..orders { last = t.buyer(); t.c.join(&id, &last, &1, &(11*U)); }
    report(e, "join (the last one)");
    for places in sheets {
        let sheet = t.c.open_shared(&id, &plan(*places)); report(e, "open_shared");
        for place in 0..*places { last = t.buyer(); t.c.take(&id, &sheet, &place, &last, &(12*U)); }
    }
    report(e, "take (the last one)");
    println!("the stored purchase: {} bytes", t.c.get(&id).to_xdr(e).len());
    t.end(); t.c.settle(&id); report(e, "settle");
    t.c.claim(&id, &last); report(e, "claim");
    t.c.deliver(&id); report(e, "deliver");
    t.c.confirm(&id, &last); report(e, "confirm");
    t.at(END + REVIEW); t.c.release(&id); report(e, "release");
    println!("the stored purchase at the end: {} bytes", t.c.get(&id).to_xdr(e).len());
}

/// Uses the compiled Wasm, so numbers are close to what the network would meter.
#[test]
#[ignore]
fn measure_wasm() {
    let w = std::fs::read(std::env::var("NESTRA_WASM").unwrap()).unwrap();
    println!("wasm: {} bytes", w.len());
    measure_largest(&w, 20, &[6, 6, 3]);
    measure_largest(&w, 14, &[6, 6, 6]);
    println!("\n20 whole orders");
    let t = setup_with(Some(w), 400, 400); let id = t.offer();
    let buyers: std::vec::Vec<_> = (0..MAX_BUYERS).map(|_| t.buyer()).collect();
    for b in &buyers { t.c.join(&id, b, &5, &(11*U)); }
    report(&t.env, "join (20th buyer)");
    t.end(); t.c.settle(&id); report(&t.env, "settle (20 buyers)");
    t.c.deliver(&id); report(&t.env, "deliver (20 buyers)");
    t.c.confirm(&id, &buyers[19]); report(&t.env, "confirm (20 buyers)");
    t.at(END + REVIEW); t.c.release(&id); report(&t.env, "release (19 orders)");
    t.c.claim(&id, &buyers[19]); report(&t.env, "claim (20 buyers)");
    t.c.collect_fees(); report(&t.env, "collect_fees");
}

/// Our own review, 22/12: nobody is paid before the supplier says the goods are ready.
#[test]
fn confirming_before_delivery_pays_nobody() {
    let t = setup(); let (id, a, _) = t.settled();
    fails!(t.c.try_confirm(&id, &a), WrongState);
    assert_eq!(t.bal(&t.sup), 0);
    t.c.deliver(&id); t.c.confirm(&id, &a);
    assert_eq!(t.bal(&t.sup), 160*U);
}

/// Our own review, 22/12: closing late does not move the delivery date.
#[test]
fn closing_late_gives_the_supplier_no_extra_time() {
    let t = setup(); let id = t.offer(); let a = t.join(id, 20, 10);
    t.at(END + DELIVERY - 1); t.c.settle(&id);
    assert_eq!(t.c.get(&id).deliver_by, END + DELIVERY);
    t.at(END + DELIVERY);
    fails!(t.c.try_deliver(&id), TooLate);
    assert_eq!(t.c.claim(&id, &a), 200*U);
    assert_eq!((t.bal(&a), t.held()), (10_000*U, 0));
}

/// Our own review, 22/12: the steps meant for anyone really need no signature.
#[test]
fn open_steps_need_no_signature() {
    let t = setup_with(None, 400, 400); let id = t.offer();
    let a = t.join(id, 20, 12); let b = t.join(id, 10, 12);
    t.end(); t.env.set_auths(&[]);
    assert_eq!(t.c.settle(&id), Status::Settled(8*U));
    t.c.claim(&id, &a);
    t.env.mock_all_auths(); t.c.deliver(&id); t.env.set_auths(&[]);
    t.at(END + REVIEW + 1);
    t.c.release(&id); t.c.claim(&id, &b); t.c.collect_fees();
    assert_eq!(t.held(), 0);
}

#[test]
#[should_panic]
fn the_arbiter_cannot_be_the_treasury() {
    let env = Env::default();
    let (tok, same) = (Address::generate(&env), Address::generate(&env));
    env.register(Nestra, (Config { token: tok, treasury: same.clone(), arbiter: same, buyer_fee_bps: 400, seller_fee_bps: 400, review_secs: REVIEW, arbiter_secs: ARBITER },));
}

// ---- Shared units: the contract handles places and money, not sizes ----

struct S { t: T, id: u32, w: Address }
/// The official offer: 42 from 3 units and 39 from 5 (docs/project.md, section 4).
/// At most 2 each, so the smallest stock is 5.
fn shared_with(bf: u32, sf: u32, stock: u32) -> S {
    let t = setup_with(None, bf, sf);
    let tiers = vec![&t.env, Tier{min_qty:3,unit_price:42*U}, Tier{min_qty:5,unit_price:39*U}];
    let id = t.c.create(&t.sup, &tiers, &stock, &2, &END, &DELIVERY);
    let w = Address::generate(&t.env);
    t.c.set_workshop(&id, &w);
    S { t, id, w }
}
fn plan(e: &Env, list: &[(u32, i128)]) -> Vec<SeatPlan> {
    let mut v = Vec::new(e);
    for (weight, work) in list { v.push_back(SeatPlan { reserved: None, weight: *weight, work: *work }); }
    v
}
/// Sarah 60 %, Mike 24 %, Emily 16 % of the sheet. Workshop: 18 of preparation by
/// the same weights, plus 9, 7 and 5 of cutting.
fn demo_plan(e: &Env) -> Vec<SeatPlan> { plan(e, &[(60, 198_000_000), (24, 113_200_000), (16, 78_800_000)]) }
/// The demo up to the moment before Emily: two orders of 2 and two places taken.
fn before_emily(s: &S) -> (u32, [Address; 5]) {
    let (t, id) = (&s.t, s.id);
    let (sign, maker) = (t.join(id, 2, 50), t.join(id, 2, 50));
    let sh = t.c.open_shared(&id, &demo_plan(&t.env));
    let (sarah, mike, emily) = (t.buyer(), t.buyer(), t.buyer());
    t.c.take(&id, &sh, &0, &sarah, &(60*U)); t.c.take(&id, &sh, &1, &mike, &(34*U));
    (sh, [sign, maker, sarah, mike, emily])
}

/// The offer the web opens from Cut (web/src/purchase/own.ts): 42 with one sheet
/// sold and 39 with two, one each. An example buyer takes the whole one, and the
/// shared one has two places. The shop cuts its own sheets.
fn from_cut() -> (T, u32, [Address; 3]) {
    let t = setup_with(None, 400, 400);
    let tiers = vec![&t.env, Tier{min_qty:1,unit_price:42*U}, Tier{min_qty:2,unit_price:39*U}];
    let id = t.c.create(&t.sup, &tiers, &2, &1, &END, &DELIVERY);
    t.c.set_workshop(&id, &t.sup);
    t.c.open_shared(&id, &plan(&t.env, &[(524_400, 21_000_000), (349_600, 14_000_000)]));
    let example = t.join_raw(id, 1, 436_800_000);
    let first = t.buyer();
    t.c.take(&id, &0, &0, &first, &283_920_000);
    let second = t.buyer();
    (t, id, [example, first, second])
}

/// Two people fill the sheet of a link: the price drops for all, it closes before
/// its date, and each one pays for their part and nothing else.
#[test]
fn a_sheet_shared_by_link_closes_at_once_and_each_one_pays_their_part() {
    let (t, id, [example, first, second]) = from_cut();
    assert_eq!(t.c.quote(&id), Some(436_800_000));
    fails!(t.c.try_settle(&id), TooEarly);
    t.c.take(&id, &0, &1, &second, &189_280_000);
    assert_eq!(t.c.quote(&id), Some(405_600_000));
    assert_eq!(t.c.settle(&id), Status::Settled(39*U));
    // 60 % and 40 % of 39, plus their cutting, plus 4 %.
    assert_eq!((t.c.claim(&id, &first), t.c.claim(&id, &second)), (283_920_000 - 265_200_000, 189_280_000 - 176_800_000));
    assert_eq!(t.c.claim(&id, &example), 436_800_000 - 405_600_000);
    t.c.deliver(&id);
    for who in [&first, &second, &example] { t.c.confirm(&id, who); }
    // Two sheets and 3.50 of cutting, less 4 %. NESTRA keeps 4 % of each side.
    assert_eq!(t.bal(&t.sup), 815_000_000 * 96 / 100);
    assert_eq!((t.c.collect_fees(), t.held()), (815_000_000 * 8 / 100, 0));
}

/// Whoever opened the link sheet always gets everything back when it does not end well.
#[test]
fn a_sheet_shared_by_link_that_goes_wrong_returns_everything() {
    // Nobody opened the link. The example buyer still gets their sheet at the first price.
    let (t, id, [_, first, _]) = from_cut();
    t.end();
    assert_eq!((t.c.settle(&id), t.c.claim(&id, &first), t.bal(&first)), (Status::Settled(42*U), 283_920_000, 10_000*U));
    // Somebody else bought the last sheet whole, so the shared one cannot be sold any more.
    let (t, id, [_, first, second]) = from_cut();
    t.join_raw(id, 1, 436_800_000);
    fails!(t.c.try_take(&id, &0, &1, &second, &189_280_000), Full);
    assert_eq!((t.c.settle(&id), t.c.claim(&id, &first), t.bal(&first)), (Status::Settled(39*U), 283_920_000, 10_000*U));
    // It filled, and the shop never said that it was ready.
    let (t, id, [_, first, second]) = from_cut();
    t.c.take(&id, &0, &1, &second, &189_280_000);
    t.c.settle(&id);
    t.c.claim(&id, &first);
    t.at(END + DELIVERY);
    for who in [&first, &second] { t.c.claim(&id, who); assert_eq!(t.bal(who), 10_000*U); }
    // It said so, somebody complained and nobody decided.
    let (t, id, [_, first, second]) = from_cut();
    t.c.take(&id, &0, &1, &second, &189_280_000);
    t.c.settle(&id); t.c.deliver(&id); t.c.dispute(&id, &second);
    t.at(END + REVIEW + ARBITER);
    t.c.claim(&id, &second);
    assert_eq!(t.bal(&second), 10_000*U);
    t.c.confirm(&id, &first);
}

/// The numbers of the demo, to the last decimal (docs/project.md, section 4).
#[test]
fn the_last_place_completes_the_sheet_and_lowers_everyones_price() {
    let s = shared_with(400, 400, 10); let (t, id) = (&s.t, s.id);
    let (sh, all) = before_emily(&s); let emily = &all[4];
    assert_eq!(t.c.quote(&id), Some(436_800_000));      // 4 units: 42 + 4 %
    t.c.take(&id, &sh, &2, emily, &(20*U));
    assert_eq!(t.c.quote(&id), Some(405_600_000));      // the sheet counts: 39 + 4 %
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(39*U));
    assert_eq!(t.c.claim(&id, emily), 53_152_000);       // 20 - 14.6848
    t.c.deliver(&id);
    for b in &all { let _ = t.c.try_claim(&id, b); t.c.confirm(&id, b); }
    let paid = [811_200_000, 811_200_000, 449_280_000, 215_072_000, 146_848_000];
    for (b, cost) in all.iter().zip(paid) { assert_eq!(t.bal(b), 10_000*U - cost); }
    assert_eq!((t.bal(&t.sup), t.bal(&s.w)), (1_872_000_000, 374_400_000));
    assert_eq!(t.c.collect_fees(), 187_200_000);
    assert_eq!(t.held(), 0);
}

/// C12 in the demo: with 5 sheets in stock, Emily takes the last one and the
/// purchase closes on the spot, days before its date. Nobody has to wait.
#[test]
fn the_demo_closes_as_soon_as_emily_comes_in() {
    let s = shared_with(400, 400, 5); let (t, id) = (&s.t, s.id);
    let (sh, all) = before_emily(&s); let emily = &all[4];
    fails!(t.c.try_settle(&id), TooEarly);              // one sheet still for sale
    t.c.take(&id, &sh, &2, emily, &(20*U));
    assert!(t.env.ledger().timestamp() < END);
    assert_eq!(t.c.settle(&id), Status::Settled(39*U));
    assert_eq!(t.c.claim(&id, emily), 53_152_000);
    t.c.deliver(&id);
    for b in &all { let _ = t.c.try_claim(&id, b); t.c.confirm(&id, b); }
    assert_eq!((t.bal(&t.sup), t.bal(&s.w)), (1_872_000_000, 374_400_000));
    assert_eq!((t.c.collect_fees(), t.held()), (187_200_000, 0));
}

#[test]
fn an_unfinished_sheet_does_not_count_and_gives_everything_back() {
    let s = shared_with(400, 400, 10); let (t, id) = (&s.t, s.id);
    let (_, all) = before_emily(&s); let (sarah, mike) = (&all[2], &all[3]);
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(42*U));
    t.c.deliver(&id);
    fails!(t.c.try_confirm(&id, sarah), WrongState);
    fails!(t.c.try_dispute(&id, sarah), WrongState);
    assert_eq!((t.c.claim(&id, sarah), t.c.claim(&id, mike)), (60*U, 34*U));
    t.at(END + DELIVERY + REVIEW); t.c.release(&id);
    assert_eq!((t.bal(sarah), t.bal(mike), t.bal(&s.w)), (10_000*U, 10_000*U, 0));
}

#[test]
fn places_follow_their_rules() {
    let s = shared_with(400, 400, 10); let (t, id, e) = (&s.t, s.id, &s.t.env);
    for bad in [plan(e, &[(1, 0)]), plan(e, &[(1, 0); 7]), plan(e, &[(1, 0), (0, 0)]), plan(e, &[(1, 0), (1, -1)]), plan(e, &[(1, 0), (1, MAX_UNIT_PRICE + 1)]), plan(e, &[(1, 0), (1, MAX_UNIT_PRICE)]), plan(e, &[(1, 0), (1, i128::MAX / 2)])] {
        fails!(t.c.try_open_shared(&id, &bad), BadShared);
    }
    let (friend, other) = (t.buyer(), t.buyer());
    let mut kept = demo_plan(e);
    kept.set(1, SeatPlan { reserved: Some(friend.clone()), weight: 24, work: 113_200_000 });
    let sh = t.c.open_shared(&id, &kept);
    fails!(t.c.try_set_workshop(&id, &other), BadShared);               // P5: fixed once open
    fails!(t.c.try_take(&id, &sh, &2, &other, &(15*U)), LimitTooLow);   // P12: needs 15.184 at 42
    fails!(t.c.try_take(&id, &sh, &2, &other, &(MAX_UNIT_PRICE + 1)), LimitTooLow);
    fails!(t.c.try_take(&id, &sh, &1, &other, &(34*U)), SeatTaken);     // P11: kept for a friend
    fails!(t.c.try_take(&id, &sh, &3, &other, &(34*U)), NotFound);
    for who in [&t.sup, &s.w, &t.arbiter] { fails!(t.c.try_take(&id, &sh, &2, who, &(20*U)), BadOrder); }
    t.c.take(&id, &sh, &1, &friend, &(34*U));
    fails!(t.c.try_take(&id, &sh, &1, &other, &(34*U)), SeatTaken);
    t.c.take(&id, &sh, &0, &t.buyer(), &(60*U));
    fails!(t.c.try_take(&id, &sh, &0, &other, &(60*U)), SeatTaken);      // P11: a free one is the first depositor's
    fails!(t.c.try_take(&id, &sh, &2, &friend, &(20*U)), AlreadyJoined); // C13: once per purchase
    fails!(t.c.try_join(&id, &friend, &1, &(50*U)), AlreadyJoined);
    let unit = t.join(id, 1, 50);
    fails!(t.c.try_take(&id, &sh, &2, &unit, &(20*U)), AlreadyJoined);
    fails!(t.c.try_join(&id, &s.w, &1, &(50*U)), BadOrder);
    t.c.open_shared(&id, &demo_plan(e)); t.c.open_shared(&id, &demo_plan(e));
    fails!(t.c.try_open_shared(&id, &demo_plan(e)), Full);              // P4: 3 unfinished at most
    t.end();
    fails!(t.c.try_take(&id, &sh, &2, &other, &(20*U)), Closed);
    fails!(t.c.try_open_shared(&id, &demo_plan(e)), Closed);
}

#[test]
fn a_shared_unit_needs_a_workshop() {
    let t = setup(); let id = t.offer();
    fails!(t.c.try_open_shared(&id, &demo_plan(&t.env)), NoWorkshop);
    fails!(t.c.try_set_workshop(&id, &account_without_trustline(&t.env)), NoWorkshop);
    fails!(t.c.try_set_workshop(&id, &t.arbiter), BadShared);
    let b = t.join(id, 1, 10);
    fails!(t.c.try_set_workshop(&id, &b), BadShared);                    // whoever cuts cannot buy here
}

/// P9: an unfinished sheet holds no stock.
#[test]
fn the_last_place_is_refused_when_no_stock_is_left() {
    let s = shared_with(0, 0, 6); let (t, id) = (&s.t, s.id);
    let sh = t.c.open_shared(&id, &plan(&t.env, &[(1, 0), (1, 0)]));
    let three = t.c.open_shared(&id, &plan(&t.env, &[(1, 0), (1, 0), (1, 0)]));
    let (a, b) = (t.buyer(), t.buyer());
    t.c.take(&id, &sh, &0, &a, &(30*U));
    for _ in 0..3 { t.join(id, 2, 50); }
    fails!(t.c.try_take(&id, &sh, &1, &b, &(30*U)), Full);
    // Nor a first deposit into a unit that can no longer count, nor a new unit.
    fails!(t.c.try_take(&id, &three, &0, &b, &(30*U)), Full);
    fails!(t.c.try_open_shared(&id, &plan(&t.env, &[(1, 0), (1, 0)])), Full);
    t.end(); t.c.settle(&id);
    assert_eq!(t.c.claim(&id, &a), 30*U);
    // And a finished one does: 2 + 2 + the sheet leave one unit.
    let s = shared_with(0, 0, 6); let (t, id) = (&s.t, s.id);
    let sh = t.c.open_shared(&id, &plan(&t.env, &[(1, 0), (1, 0)]));
    for j in 0..2 { t.c.take(&id, &sh, &j, &t.buyer(), &(30*U)); }
    t.join(id, 2, 50); t.join(id, 2, 50);
    let late = t.buyer(); fails!(t.c.try_join(&id, &late, &2, &(50*U)), Full);
    t.c.join(&id, &late, &1, &(50*U));
}

/// P7: the parts add up to the price, and the last place of the plan takes the rest.
#[test]
fn the_parts_of_a_sheet_add_up_exactly() {
    let s = shared_with(0, 0, 10); let (t, id) = (&s.t, s.id);
    let sh = t.c.open_shared(&id, &plan(&t.env, &[(3, 0), (3, 0), (1, 0)]));
    let who = [t.buyer(), t.buyer(), t.buyer()];
    // The last place of the plan deposits first: the rest is still its own.
    for j in [2u32, 0, 1] { t.c.take(&id, &sh, &j, &who[j as usize], &(20*U)); }
    for _ in 0..2 { t.join(id, 2, 50); }
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(39*U));
    t.c.deliver(&id);
    for b in &who { t.c.claim(&id, b); t.c.confirm(&id, b); }
    // 39 x 3/7 = 16.7142857 rounded down; the last place of the plan pays the rest.
    assert_eq!((t.bal(&who[0]), t.bal(&who[1]), t.bal(&who[2])), (10_000*U - 167_142_857, 10_000*U - 167_142_857, 10_000*U - 55_714_286));
    assert_eq!(t.bal(&t.sup), 39*U);
}

/// E9: the workshop's account broke. The supplier is paid all the same and the
/// workshop's money waits for it.
#[test]
fn a_workshop_that_cannot_receive_does_not_stop_the_supplier() {
    let s = shared_with(400, 400, 10); let (t, id) = (&s.t, s.id);
    let (sh, all) = before_emily(&s); let emily = &all[4];
    t.c.take(&id, &sh, &2, emily, &(20*U));
    t.end(); t.c.settle(&id); t.c.deliver(&id);
    let sac = StellarAssetClient::new(&t.env, &t.tok);
    sac.set_authorized(&s.w, &false);
    t.c.confirm(&id, emily); t.c.confirm(&id, &all[2]);   // two payments wait, one on top of the other
    assert_eq!((t.bal(&t.sup), t.bal(&s.w)), (59_904_000 + 224_640_000, 0));
    t.env.as_contract(&t.c.address, || assert!(t.env.storage().persistent().get_ttl(&Key::Owed(s.w.clone())) >= 110 * DAY));
    fails!(t.c.try_collect_owed(emily), NothingToClaim);
    assert!(t.c.try_collect_owed(&s.w).is_err());
    sac.set_authorized(&s.w, &true);
    assert_eq!(t.c.collect_owed(&s.w), 75_648_000 + 190_080_000);
    fails!(t.c.try_collect_owed(&s.w), NothingToClaim);
    assert_eq!(t.bal(&s.w), 265_728_000);
}

#[test]
fn a_place_can_complain_like_any_order() {
    let s = shared_with(400, 400, 10); let (t, id) = (&s.t, s.id);
    let (sh, all) = before_emily(&s); let (sarah, mike, emily) = (&all[2], &all[3], &all[4]);
    t.c.take(&id, &sh, &2, emily, &(20*U));
    t.end(); t.c.settle(&id); t.c.deliver(&id);
    t.c.dispute(&id, emily); t.c.dispute(&id, mike);
    t.c.resolve(&id, emily, &false); t.c.resolve(&id, mike, &true);
    assert_eq!(t.c.claim(&id, emily), 20*U);
    t.at(END + REVIEW + 1); t.c.release(&id);          // Sarah and the two orders said nothing
    for b in &all { let _ = t.c.try_claim(&id, b); }
    assert_eq!(t.bal(emily), 10_000*U);
    assert_eq!((t.bal(sarah), t.bal(mike)), (10_000*U - 449_280_000, 10_000*U - 215_072_000));
    // Workshop: Sarah's and Mike's work, minus 4 %. Supplier: 4 units and 84 % of the sheet.
    assert_eq!(t.bal(&s.w), (198_000_000 + 113_200_000) * 96 / 100);
    assert_eq!(t.bal(&t.sup), (4 * 39*U + 39*U * 84 / 100) * 96 / 100);
    t.c.collect_fees();
    assert_eq!(t.held(), 0);
}

/// E15: every step leaves an event for the web, with the right contents.
#[test]
fn every_step_leaves_an_event() {
    use soroban_sdk::{testutils::Events as _, xdr::ContractEvent, Event};
    let t = setup_with(None, 400, 400); let (e, me) = (&t.env, &t.c.address);
    let see = |want: std::vec::Vec<ContractEvent>| assert!(e.events().all().filter_by_contract(me) == want, "wrong events");
    macro_rules! ev { ($($x:expr),*) => { std::vec![$($x.to_xdr(e, me)),*] } }
    let tiers = vec![e, Tier{min_qty:4,unit_price:42*U}, Tier{min_qty:5,unit_price:39*U}];
    let id = t.c.create(&t.sup, &tiers, &10, &2, &END, &DELIVERY);
    see(ev![Created { id, supplier: t.sup.clone() }]);
    let w = Address::generate(e); t.c.set_workshop(&id, &w);
    see(ev![WorkshopSet { id, workshop: w.clone() }]);
    let (sign, maker, sarah, mike, emily) = (t.buyer(), t.buyer(), t.buyer(), t.buyer(), t.buyer());
    t.c.join(&id, &sign, &2, &(50*U));
    see(ev![Joined { id, buyer: sign.clone(), qty: 2, deposit: 100*U }]);
    t.c.join(&id, &maker, &2, &(50*U));
    let sh = t.c.open_shared(&id, &demo_plan(e));
    see(ev![SharedOpened { id, shared: 0, seats: 3 }]);
    let extra = t.c.open_shared(&id, &demo_plan(e)); t.c.drop_shared(&id, &extra);
    see(ev![SharedDropped { id, shared: 1 }]);
    t.c.take(&id, &sh, &0, &sarah, &(60*U));
    see(ev![SeatTaken { id, shared: 0, seat: 0, buyer: sarah.clone(), deposit: 60*U, complete: false }]);
    t.c.take(&id, &sh, &1, &mike, &(34*U)); t.c.take(&id, &sh, &2, &emily, &(20*U));
    see(ev![SeatTaken { id, shared: 0, seat: 2, buyer: emily.clone(), deposit: 20*U, complete: true }]);
    t.end(); t.c.settle(&id);
    see(ev![Closed { id, price: 39*U }]);
    t.c.claim(&id, &emily);
    see(ev![Returned { id, buyer: emily.clone(), amount: 53_152_000 }]);
    t.c.deliver(&id);
    see(ev![Ready { id, review_until: END + REVIEW }]);
    t.c.dispute(&id, &emily);
    see(ev![Disputed { id, buyer: emily.clone() }]);
    t.c.dispute(&id, &maker);
    t.c.resolve(&id, &emily, &false);
    see(ev![Undone { id, buyer: emily.clone() }]);
    t.c.resolve(&id, &maker, &true);
    see(ev![Paid { id, buyer: maker.clone(), supplier: 748_800_000, workshop: 0, fee: 62_400_000 }]);
    // The workshop cannot receive: the event says its money is waiting.
    let sac = StellarAssetClient::new(e, &t.tok);
    sac.set_authorized(&w, &false);
    t.c.confirm(&id, &sarah);
    see(ev![Paid { id, buyer: sarah.clone(), supplier: 224_640_000, workshop: 190_080_000, fee: 34_560_000 }, Owed { id, workshop: w.clone(), amount: 190_080_000 }]);
    // Nobody else answered: an order and Mike's place are paid by time.
    t.at(END + REVIEW); t.c.release(&id);
    see(ev![Paid { id, buyer: sign.clone(), supplier: 748_800_000, workshop: 0, fee: 62_400_000 },
        Paid { id, buyer: mike.clone(), supplier: 89_856_000, workshop: 108_672_000, fee: 16_544_000 },
        Owed { id, workshop: w.clone(), amount: 108_672_000 }]);
    sac.set_authorized(&w, &true);
    t.c.collect_owed(&w);
    see(ev![Collected { to: w.clone(), amount: 298_752_000 }]);
    t.c.collect_fees();
    see(ev![Collected { to: t.treasury.clone(), amount: 175_904_000 }]);
    // A purchase that fails says so with price 0.
    t.at(START); let id2 = t.offer(); t.end(); t.c.settle(&id2);
    see(ev![Closed { id: id2, price: 0 }]);
}

/// P12: the last place of a plan takes the rounding rest, so by a stroop it can
/// cost more at the cheaper tier. Its deposit must cover that too.
#[test]
fn a_place_covers_its_cost_at_every_tier() {
    let t = setup(); let e = &t.env;
    let tiers = vec![e, Tier{min_qty:4,unit_price:420_000_000}, Tier{min_qty:5,unit_price:419_999_999}];
    let id = t.c.create(&t.sup, &tiers, &10, &2, &END, &DELIVERY);
    t.c.set_workshop(&id, &Address::generate(e));
    let sh = t.c.open_shared(&id, &plan(e, &[(1, 0), (1, 0), (1, 0)]));
    let who = [t.buyer(), t.buyer(), t.buyer()];
    t.c.take(&id, &sh, &0, &who[0], &(20*U)); t.c.take(&id, &sh, &1, &who[1], &(20*U));
    // A third of 42 is 14 exactly, but at 41.9999999 the rest makes it 14.0000001.
    fails!(t.c.try_take(&id, &sh, &2, &who[2], &140_000_000), LimitTooLow);
    t.c.take(&id, &sh, &2, &who[2], &140_000_001);
    let units = [t.join(id, 2, 50), t.join(id, 2, 50)];
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(419_999_999));
    fails!(t.c.try_claim(&id, &who[2]), NothingToClaim);
    t.c.deliver(&id);
    for b in who.iter().chain(&units) { let _ = t.c.try_claim(&id, b); t.c.confirm(&id, b); }
    assert_eq!((t.bal(&t.sup), t.held()), (5 * 419_999_999, 0));
}

/// A place whose part of the sheet rounds to nothing still owes the workshop.
#[test]
fn a_silent_place_that_only_owes_the_workshop_is_still_paid() {
    let s = shared_with(400, 400, 10); let (t, id) = (&s.t, s.id);
    let sh = t.c.open_shared(&id, &plan(&t.env, &[(1, 5*U), (4_000_000_000, 0)]));
    let (a, b) = (t.buyer(), t.buyer());
    t.c.take(&id, &sh, &0, &a, &(6*U)); t.c.take(&id, &sh, &1, &b, &(45*U));
    let (u1, u2) = (t.join(id, 2, 50), t.join(id, 2, 50));
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(39*U)); t.c.deliver(&id);
    for x in [&b, &u1, &u2] { t.c.confirm(&id, x); }
    t.at(END + REVIEW);
    assert_eq!(t.c.release(&id), 0);                    // nothing for the supplier...
    assert_eq!(t.bal(&s.w), 48_000_000);                // ...but the workshop gets its 5 minus 4 %
    fails!(t.c.try_release(&id), NothingToClaim);
    t.at(END + REVIEW + UNPAID_SECS);
    assert_eq!(t.c.claim(&id, &a), 6*U - 52_000_000);   // only what was left over
}

#[test]
fn a_kept_place_cannot_leave_a_unit_dead() {
    let s = shared_with(400, 400, 10); let (t, id, e) = (&s.t, s.id, &s.t.env);
    let kept = |who: &Address| { let mut p = demo_plan(e); p.set(0, SeatPlan { reserved: Some(who.clone()), weight: 60, work: 198_000_000 }); p };
    let unit = t.join(id, 1, 50);
    fails!(t.c.try_open_shared(&id, &kept(&unit)), BadShared);          // already buying whole units
    for who in [&t.sup, &s.w, &t.arbiter] { fails!(t.c.try_open_shared(&id, &kept(who)), BadShared); }
    let (f, g, other) = (t.buyer(), t.buyer(), t.buyer());
    let mut twice = kept(&f); twice.set(1, SeatPlan { reserved: Some(f.clone()), weight: 24, work: 113_200_000 });
    fails!(t.c.try_open_shared(&id, &twice), BadShared);                // twice in one plan
    let a = t.c.open_shared(&id, &kept(&f));
    fails!(t.c.try_open_shared(&id, &kept(&f)), BadShared);             // kept in two units
    let b = t.c.open_shared(&id, &demo_plan(e));
    fails!(t.c.try_take(&id, &a, &0, &other, &(60*U)), SeatTaken);
    // Nobody asked `f`. If it takes another place, the kept one becomes free.
    t.c.take(&id, &b, &0, &f, &(60*U));
    t.c.take(&id, &a, &0, &other, &(60*U));
    fails!(t.c.try_open_shared(&id, &kept(&f)), BadShared);             // already in a place
    // The same if the account buys whole units instead.
    let c = t.c.open_shared(&id, &kept(&g));
    t.c.join(&id, &g, &1, &(50*U));
    t.c.take(&id, &c, &0, &t.buyer(), &(60*U));
}

/// P4: three unfinished at most, so a finished one makes room.
#[test]
fn a_finished_unit_makes_room_for_another() {
    let s = shared_with(0, 0, 10); let (t, id) = (&s.t, s.id);
    let two = plan(&t.env, &[(1, 0), (1, 0)]);
    let a = t.c.open_shared(&id, &two); t.c.open_shared(&id, &two); t.c.open_shared(&id, &two);
    fails!(t.c.try_open_shared(&id, &two), Full);
    t.c.take(&id, &a, &0, &t.buyer(), &(30*U)); t.c.take(&id, &a, &1, &t.buyer(), &(30*U));
    t.c.open_shared(&id, &two);
}

/// However many units the workshop opens and withdraws, the purchase can
/// always be closed and everyone can take their money.
#[test]
fn opening_and_withdrawing_units_has_an_end() {
    let s = shared_with(0, 0, 10); let (t, id) = (&s.t, s.id);
    let two = plan(&t.env, &[(1, 0), (1, 0)]);
    let (a, b) = (t.join(id, 2, 50), t.join(id, 2, 50));
    for _ in 0..MAX_SHARED { let u = t.c.open_shared(&id, &two); t.c.drop_shared(&id, &u); }
    fails!(t.c.try_open_shared(&id, &two), Full);
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(42*U));
    assert_eq!((t.c.claim(&id, &a), t.c.claim(&id, &b)), (16*U, 16*U));
}

#[test]
fn our_errors_are_numbered_above_the_tokens() {
    use Error::*;
    for e in [NotFound, BadTerms, BadOrder, Closed, TooEarly, AlreadyJoined, Full, NothingToClaim, NotSettled, LimitTooLow, TooLate,
        WrongState, BadConfig, SupplierCannotReceive, NoWorkshop, BadShared, SeatTaken, LayoutMismatch, OutOfSheet, Overlap] {
        assert!(e as u32 > 100);
    }
}

#[test]
fn the_workshop_can_withdraw_a_unit_nobody_deposited_in() {
    let s = shared_with(400, 400, 10); let (t, id, e) = (&s.t, s.id, &s.t.env);
    let (a, b, c) = (t.c.open_shared(&id, &demo_plan(e)), t.c.open_shared(&id, &demo_plan(e)), t.c.open_shared(&id, &demo_plan(e)));
    fails!(t.c.try_open_shared(&id, &demo_plan(e)), Full);
    t.c.take(&id, &a, &0, &t.buyer(), &(60*U));
    fails!(t.c.try_drop_shared(&id, &a), WrongState);                   // someone's money is in it
    fails!(t.c.try_drop_shared(&id, &9), NotFound);
    t.c.drop_shared(&id, &b);
    fails!(t.c.try_drop_shared(&id, &b), WrongState);
    fails!(t.c.try_take(&id, &b, &0, &t.buyer(), &(60*U)), NotFound);
    assert_eq!(t.c.open_shared(&id, &demo_plan(e)), 3);                 // room again; numbers are not reused
    t.join(id, 2, 50);
    assert_eq!(t.c.quote(&id), None);                                   // 2 units: the withdrawn one never counts
    t.end(); t.c.settle(&id);
    fails!(t.c.try_drop_shared(&id, &c), Closed);
}

/// C10: at most 50, counting each order once and each spot twice (shop and workshop).
/// It keeps the stored purchase and the work of `release` small.
#[test]
fn orders_and_places_fit_in_fifty_payments() {
    let offer = || {
        let t = setup(); let tiers = vec![&t.env, Tier{min_qty:4,unit_price:42*U}];
        let id = t.c.create(&t.sup, &tiers, &100, &2, &END, &DELIVERY);
        t.c.set_workshop(&id, &Address::generate(&t.env));
        (t, id)
    };
    // 20 orders leave room for 15 places.
    let (t, id) = offer(); let e = &t.env;
    for _ in 0..20 { t.join(id, 1, 50); }
    t.c.open_shared(&id, &plan(e, &[(1, 0); 6])); t.c.open_shared(&id, &plan(e, &[(1, 0); 6]));
    fails!(t.c.try_open_shared(&id, &plan(e, &[(1, 0); 6])), Full);
    t.c.open_shared(&id, &plan(e, &[(1, 0); 3]));
    // 18 places leave room for 14 orders.
    let (t, id) = offer(); let e = &t.env;
    for _ in 0..3 { t.c.open_shared(&id, &plan(e, &[(1, 0); 6])); }
    for _ in 0..14 { t.join(id, 1, 50); }
    let b = t.buyer(); fails!(t.c.try_join(&id, &b, &1, &(50*U)), Full);
}

/// C12: with no stock left nobody else can come in, so it may close early.
#[test]
fn a_sold_out_purchase_can_close_before_the_date() {
    let s = shared_with(400, 400, 6); let (t, id) = (&s.t, s.id);
    let (sh, all) = before_emily(&s); let emily = &all[4];
    let open = t.c.open_shared(&id, &demo_plan(&t.env));
    fails!(t.c.try_settle(&id), TooEarly);
    t.c.take(&id, &sh, &2, emily, &(20*U));
    fails!(t.c.try_settle(&id), TooEarly);              // 5 of 6
    t.join(id, 1, 50);
    assert_eq!(t.c.settle(&id), Status::Settled(39*U));
    // Closed is closed, although the date has not come.
    let late = t.buyer();
    fails!(t.c.try_join(&id, &late, &1, &(50*U)), Closed);
    fails!(t.c.try_take(&id, &open, &0, &late, &(60*U)), Closed);
    fails!(t.c.try_open_shared(&id, &demo_plan(&t.env)), Closed);
    fails!(t.c.try_set_workshop(&id, &late), Closed);
    // The supplier keeps the delivery time it published, counted from the date.
    t.at(END + DELIVERY - 1); t.c.deliver(&id);
}

/// C1
#[test]
fn tiers_must_be_few_and_get_cheaper() {
    let t = setup(); let e = &t.env;
    let mk = |l: &[(u32, i128)]| { let mut v = Vec::new(e); for (q, p) in l { v.push_back(Tier{min_qty:*q,unit_price:*p*U}); } v };
    for bad in [mk(&[(10,10),(20,9),(30,8),(40,7),(50,6),(55,5)]), mk(&[(10,10),(10,8)]), mk(&[(10,10),(20,10)]), mk(&[(20,9),(10,10)]), mk(&[])] {
        fails!(t.c.try_create(&t.sup, &bad, &100, &50, &END, &DELIVERY), BadTerms);
    }
    t.c.create(&t.sup, &mk(&[(10,10),(20,9),(30,8),(40,7),(50,6)]), &100, &50, &END, &DELIVERY);
}

/// C4: the limit is compared with the best price plus the service.
#[test]
fn the_limit_must_reach_the_best_price_with_the_fee() {
    let t = setup_with(None, 400, 400); let id = t.offer(); let b = t.buyer();
    fails!(t.c.try_join(&id, &b, &60, &(62_400_000 - 1)), LimitTooLow);
    t.c.join(&id, &b, &60, &62_400_000);
}

/// P4: opening a shared unit is the workshop's approval, so only it can sign.
#[test]
fn shared_steps_need_the_right_signature() {
    let s = shared_with(400, 400, 10); let (t, id, e) = (&s.t, s.id, &s.t.env);
    let (other, b) = (t.buyer(), t.buyer()); let p = demo_plan(e);
    let id2 = t.offer(); let w2 = Address::generate(e);
    let ready = t.c.open_shared(&id, &p);
    let sign = |who: &Address, name: &'static str, args: Vec<soroban_sdk::Val>| {
        t.env.mock_auths(&[MockAuth { address: who, invoke: &MockAuthInvoke { contract: &t.c.address, fn_name: name, args, sub_invokes: &[] } }]);
    };
    for who in [&t.sup, &other] {
        sign(who, "open_shared", (id, p.clone()).into_val(e)); assert!(t.c.try_open_shared(&id, &p).is_err());
        sign(who, "drop_shared", (id, ready).into_val(e)); assert!(t.c.try_drop_shared(&id, &ready).is_err());
    }
    for who in [&s.w, &other, &w2] {
        sign(who, "set_workshop", (id2, w2.clone()).into_val(e)); assert!(t.c.try_set_workshop(&id2, &w2).is_err());
    }
    sign(&other, "take", (id, ready, 0u32, b.clone(), 60*U).into_val(e)); assert!(t.c.try_take(&id, &ready, &0, &b, &(60*U)).is_err());
    // and the right ones work
    sign(&t.sup, "set_workshop", (id2, w2.clone()).into_val(e)); t.c.set_workshop(&id2, &w2);
    sign(&s.w, "open_shared", (id, p.clone()).into_val(e)); t.c.open_shared(&id, &p);
    sign(&s.w, "drop_shared", (id, ready).into_val(e)); t.c.drop_shared(&id, &ready);
}

/// Random purchases with shared units. What everyone should end up with is
/// worked out here, without asking the contract.
#[test]
fn random_shared_purchases() {
    let mut seed: u64 = 20261222;
    let mut r = |n: u64| { seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407); (seed >> 33) % n };
    let (mut done, mut failed, mut partial) = (0, 0, 0);
    for _ in 0..150 {
        let (bf, sf) = (r(2001) as u32, r(2001) as u32);
        let t = setup_with(None, bf, sf);
        let (p1, p2) = (40*U + r(3*U as u64) as i128, 30*U + r(9*U as u64) as i128);
        let tiers = vec![&t.env, Tier{min_qty:3,unit_price:p1}, Tier{min_qty:5,unit_price:p2}];
        let id = t.c.create(&t.sup, &tiers, &8, &2, &END, &DELIVERY);
        let w = Address::generate(&t.env); t.c.set_workshop(&id, &w);
        let up = |x: i128| (x * (10_000 + bf as i128) + 9_999) / 10_000;
        let cut = |x: i128| x - x * sf as i128 / 10_000;
        // (buyer, deposit, sheet, place) and per sheet its (weight, work) list
        let mut seats = std::vec::Vec::new(); let mut sheets = std::vec::Vec::new();
        for s in 0..r(4) as u32 {
            let n = 2 + r(5) as usize;
            let list: std::vec::Vec<(u32, i128)> = (0..n).map(|_| (1 + r(997) as u32, r(20*U as u64) as i128)).collect();
            assert_eq!(t.c.open_shared(&id, &plan(&t.env, &list)), s);
            let skip = if r(3) == 0 { r(n as u64) as usize } else { n };
            let total: i128 = list.iter().map(|x| x.0 as i128).sum();
            for (j, &(weight, work)) in list.iter().enumerate() {
                if j == skip { continue; }
                let dep = up(p1 * weight as i128 / total + p1 + work) + r(U as u64) as i128;
                let b = t.buyer(); t.c.take(&id, &s, &(j as u32), &b, &dep);
                seats.push((b, dep, s as usize, j));
            }
            sheets.push((list, skip == n));
        }
        let mut units = std::vec::Vec::new();
        for _ in 0..r(4) {
            let (q, m) = (1 + r(2) as u32, up(p2) + r((14*U) as u64) as i128);
            let b = t.buyer();
            if t.c.try_join(&id, &b, &q, &m).is_ok() { units.push((b, q, m)); }
        }
        let full = sheets.iter().filter(|x| x.1).count() as u32;
        let want = [(3, p1), (5, p2)].iter().rev()
            .find(|(min, p)| units.iter().filter(|u| u.2 >= up(*p)).map(|u| u.1).sum::<u32>() + full >= *min).map(|x| x.1);
        t.end();
        assert_eq!(t.c.settle(&id), want.map_or(Status::Failed, Status::Settled));
        if want.is_some() { t.c.deliver(&id); done += 1 } else { failed += 1 }
        if sheets.iter().any(|x| !x.1) { partial += 1 }
        let (mut sup, mut work, mut spent) = (0, 0, 0);
        // 0 silent, 1 confirms, 2 gets the money back
        let mut act = |b: &Address, won: bool| -> bool {
            let a = r(3);
            if won { match a { 1 => t.c.confirm(&id, b), 2 => { t.c.dispute(&id, b); t.c.resolve(&id, b, &false) }, _ => () } }
            else { assert!(t.c.try_confirm(&id, b).is_err()); }
            won && a != 2
        };
        let mut ends = std::vec::Vec::new();
        for (b, q, m) in &units {
            let pays = act(b, want.is_some_and(|p| *m >= up(p)));
            let cost = if pays { let p = want.unwrap(); sup += cut(p * *q as i128); up(p) * *q as i128 } else { 0 };
            ends.push((b, cost));
        }
        for (b, dep, s, j) in &seats {
            let (list, whole) = &sheets[*s];
            let pays = act(b, want.is_some() && *whole);
            let cost = if pays {
                let p = want.unwrap();
                let total: i128 = list.iter().map(|x| x.0 as i128).sum();
                let part = if j + 1 < list.len() { p * list[*j].0 as i128 / total }
                    else { p - list[..*j].iter().map(|x| p * x.0 as i128 / total).sum::<i128>() };
                sup += cut(part); work += cut(list[*j].1);
                up(part + list[*j].1)
            } else { 0 };
            assert!(cost <= *dep);
            ends.push((b, cost));
        }
        t.at(END + DELIVERY + REVIEW + ARBITER);
        let _ = t.c.try_release(&id);
        for (b, cost) in ends {
            let _ = t.c.try_claim(&id, b);
            assert!(t.c.try_claim(&id, b).is_err());
            assert_eq!(t.bal(b), 10_000*U - cost);
            spent += cost;
        }
        let _ = t.c.try_collect_fees();
        assert_eq!((t.bal(&t.sup), t.bal(&w), t.bal(&t.treasury), t.held()), (sup, work, spent - sup - work, 0));
    }
    println!("random shared: {done} delivered, {failed} failed, {partial} with an unfinished sheet");
    assert!(done > 30 && failed > 20 && partial > 20);
}

/// The promise of the product, on random purchases: one more buyer never raises
/// the price. After every order and every place taken, the price per unit that
/// `quote` answers is the same or lower. Once there is a price it stays, whoever
/// is refused changes nothing, and the purchase closes at the last price quoted.
///
/// A known limit: the last place of a plan takes the rounding rest
/// (`a_place_covers_its_cost_at_every_tier`). So at a lower price that place, and
/// only that one, can cost a few stroops more. Never more than `REST`.
#[test]
fn one_more_buyer_never_raises_the_price() {
    // At most one stroop for each place of the plan but two, with the highest buyer fee on top.
    const REST: i128 = ((MAX_SEATS as i128 - 2) * (BPS + MAX_FEE_BPS as i128) + BPS - 1) / BPS;
    let mut seed: u64 = 20261224;
    let mut r = |n: u64| { seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407); (seed >> 33) % n };
    let (mut came_in, mut refused, mut first, mut lower, mut by_a_place, mut rests) = (0, 0, 0, 0, 0, 0);
    for _ in 0..150 {
        let (bf, sf) = (r(2001) as u32, r(2001) as u32);
        let t = setup_with(None, bf, sf);
        let up = |x: i128| (x * (10_000 + bf as i128) + 9_999) / 10_000;
        // 1 to 5 tiers, each one bigger and cheaper. Some are a few stroops apart, so that rounding matters.
        let (mut min, mut p) = (0, 60*U + r(30*U as u64) as i128);
        let mut list = std::vec::Vec::new();
        for _ in 0..1 + r(5) {
            let apart = if r(3) == 0 { 3 } else { 9*U as u64 };
            (min, p) = (min + 1 + r(4) as u32, p - 1 - r(apart) as i128);
            list.push(Tier{min_qty:min,unit_price:p});
        }
        let (top, most) = (list[0].unit_price, 1 + r(3) as u32);
        let id = t.c.create(&t.sup, &Vec::from_slice(&t.env, &list), &(min + most + r(24) as u32), &most, &END, &DELIVERY);
        t.c.set_workshop(&id, &Address::generate(&t.env));
        let cfg = t.c.get_config();
        // The places nobody took yet, as (sheet, place).
        let mut free: std::vec::Vec<(u32, u32)> = std::vec::Vec::new();
        for _ in 0..30 {
            let was = t.c.quote(&id);
            // 0 the workshop opens a sheet, 1 and 2 an order of whole units, 3 to 7 a place
            let kind = r(if free.is_empty() { 4 } else { 8 });
            let ok = match kind {
                0 => {
                    let weights = if r(2) == 0 { 3 } else { 997 };
                    let places: std::vec::Vec<(u32, i128)> = (0..2 + r(5)).map(|_| (1 + r(weights) as u32, r(20*U as u64) as i128)).collect();
                    let opened = t.c.try_open_shared(&id, &plan(&t.env, &places));
                    if let Ok(Ok(sheet)) = opened { free.extend((0..places.len() as u32).map(|j| (sheet, j))); }
                    opened.is_ok()
                }
                1 | 2 => t.c.try_join(&id, &t.buyer(), &(1 + r(most as u64) as u32), &(up(p) + r((up(top) - up(p) + 2*U) as u64) as i128)).is_ok(),
                _ => {
                    // Mostly the first free place, so that sheets get finished. Now and then one that is taken or is not there.
                    let (sheet, place) = if free.is_empty() || r(8) == 0 { (r(4) as u32, r(6) as u32) } else { free[0] };
                    let taken = t.c.try_take(&id, &sheet, &place, &t.buyer(), &up(top + 20*U)).is_ok();
                    if taken { free.retain(|x| *x != (sheet, place)); }
                    taken
                }
            };
            let now = t.c.quote(&id);
            if !ok { assert_eq!(now, was, "a refused step changed the price"); refused += 1; continue; }
            assert!(was.is_none_or(|a| now.is_some_and(|b| b <= a)), "the price went up or went away, from {was:?} to {now:?}");
            came_in += (kind > 0) as u32;
            let (Some(a), Some(b)) = (was, now) else { first += (now != was) as u32; continue };
            if b == a { continue; }
            (lower, by_a_place) = (lower + 1, by_a_place + (kind > 2) as u32);
            // What every place of a finished sheet pays at the price before and at the new one.
            let price = |quoted: i128| list.iter().find(|x| up(x.unit_price) == quoted).unwrap().unit_price;
            for sh in t.c.get(&id).shared.iter().filter(complete) {
                for j in 0..sh.seats.len() {
                    let more = seat_deal(&cfg, &sh, j, price(b)).cost - seat_deal(&cfg, &sh, j, price(a)).cost;
                    assert!(more <= if j + 1 == sh.seats.len() { REST } else { 0 }, "a place pays {more} stroops more at the lower price");
                    rests += (more > 0) as u32;
                }
            }
        }
        let last = t.c.quote(&id);
        t.end();
        let closed = match t.c.settle(&id) { Status::Settled(price) => Some(up(price)), _ => None };
        assert_eq!(closed, last, "it closed at another price");
    }
    println!("one more buyer: {came_in} came in, {refused} steps refused, {first} first prices, {lower} lower prices, {by_a_place} of them by a place, {rests} rounding rests");
    // A run in which the price hardly moves would prove nothing.
    assert!(came_in > 2000 && refused > 500 && first > 100 && lower > 100 && by_a_place > 20 && rests > 0);
}

/// Our error numbers start at 101, so a failure inside the token contract is
/// never shown as one of ours.
#[test]
fn a_token_failure_does_not_look_like_one_of_ours() {
    let t = setup(); let id = t.offer();
    let poor = Address::generate(&t.env);
    assert!(matches!(t.c.try_join(&id, &poor, &1, &(10*U)), Err(Err(_))));
}

/// C12: closing early must not make the time to complain run out before the
/// date everyone was told.
#[test]
fn an_early_close_does_not_shorten_the_time_to_complain() {
    let s = shared_with(0, 0, 6); let (t, id) = (&s.t, s.id);
    let a = t.join(id, 2, 50); t.join(id, 2, 50); t.join(id, 2, 50);
    t.c.settle(&id); t.c.deliver(&id);                   // both right away, long before the date
    t.at(START + REVIEW); fails!(t.c.try_release(&id), TooEarly);
    t.at(END + REVIEW - 1); t.c.dispute(&id, &a);
    t.at(END + REVIEW); assert_eq!(t.c.release(&id), 4 * 39*U);
}

/// Two more examples: small shops and
/// workshops buy whole units with the same contract, and close when sold out.
#[test]
fn small_shops_and_workshops_use_the_same_contract() {
    for (tiers, stock, most, orders, limit, each, price) in [
        ([(10, 10), (20, 8)], 20, 8, [8, 7, 5], 12, 83_200_000i128, 8),
        ([(3, 42), (5, 39)], 5, 2, [2, 2, 1], 48, 405_600_000, 39),
    ] {
        let t = setup_with(None, 400, 400);
        let mut v = Vec::new(&t.env);
        for (min_qty, p) in tiers { v.push_back(Tier { min_qty, unit_price: p*U }); }
        let id = t.c.create(&t.sup, &v, &stock, &most, &END, &DELIVERY);
        let who = orders.map(|q| t.join(id, q, limit));
        assert_eq!(t.c.settle(&id), Status::Settled(price*U));
        t.c.deliver(&id);
        for (b, q) in who.iter().zip(orders) {
            t.c.claim(&id, b); t.c.confirm(&id, b);
            assert_eq!(t.bal(b), 10_000*U - each * q as i128);
        }
        t.c.collect_fees(); assert_eq!(t.held(), 0);
    }
}

/// What the Cut screen of the web sends: a shop that cuts its own sheets, one
/// place per piece weighted by its area in mm², and a single buyer who takes
/// one. Nobody else comes, so after the date the whole deposit goes back.
#[test]
fn a_shop_that_cuts_its_own_sheets_opens_a_plan_by_area_and_a_lone_buyer_gets_all_back() {
    let t = setup_with(None, 400, 400);
    let tiers = vec![&t.env, Tier{min_qty:3,unit_price:42*U}, Tier{min_qty:5,unit_price:39*U}];
    let id = t.c.create(&t.sup, &tiers, &5, &2, &END, &DELIVERY);
    t.c.set_workshop(&id, &t.sup);
    // 690 x 760, 460 x 456 and 460 x 304 mm: 60, 24 and 16 % of what is cut.
    let pieces = vec![&t.env, Piece{w:690,h:760}, Piece{w:460,h:456}, Piece{w:460,h:304}];
    let at = vec![&t.env, Placement{x:10,y:10,rotated:false}, Placement{x:710,y:10,rotated:false}, Placement{x:710,y:476,rotated:false}];
    t.c.check_layout(&1200, &800, &10, &pieces, &at);
    let sh = t.c.open_shared(&id, &plan(&t.env, &[(524_400, 198_000_000), (209_760, 113_200_000), (139_840, 78_800_000)]));
    let b = t.buyer();
    // The most this place can cost: 16 % of 42, plus 7.88 of cutting, plus 4 %.
    fails!(t.c.try_take(&id, &sh, &2, &b, &(151_840_000 - 1)), LimitTooLow);
    t.c.take(&id, &sh, &2, &b, &151_840_000);
    let seats = t.c.get(&id).shared.get_unchecked(sh).seats;
    assert_eq!((seats.get_unchecked(2).plan.weight, seats.get_unchecked(2).limit, seats.get_unchecked(0).buyer), (139_840, 151_840_000, None));
    fails!(t.c.try_settle(&id), TooEarly);
    t.end(); assert_eq!(t.c.settle(&id), Status::Failed);
    assert_eq!((t.c.claim(&id, &b), t.held()), (151_840_000, 0));
}

// ---- Whole units, exact moments and complaints: nothing is lost by one stroop ----

/// What the contract still has to give for one purchase, worked out from what it
/// keeps of each buyer, plus the fees nobody collected and what waits for the workshop.
fn owes(t: &T, id: u32, workshop: &Address) -> i128 {
    let c = t.c.get(&id);
    t.env.as_contract(&t.c.address, || {
        let cfg = config(&t.env);
        let kept = all(&t.env, &c).iter().map(|(kind, a, b)| {
            let at = if kind == 0 { At::Order(a) } else { At::Seat(a, b) };
            let sl = slot(&c, at);
            let spent = if sl.state == OrderState::Paid { bought(&cfg, &c, at).unwrap().cost } else { 0 };
            sl.deposit - sl.returned - spent
        }).sum::<i128>();
        let fees: i128 = t.env.storage().instance().get(&Key::Fees).unwrap_or(0);
        kept + fees + t.env.storage().persistent().get(&Key::Owed(workshop.clone())).unwrap_or(0)
    })
}

/// P7 for every small price, where the rounding is as big as the parts.
#[test]
fn seat_parts_preserve_every_base_unit() {
    let e = Env::new_with_config(EnvTestConfig { capture_snapshot_at_drop: false });
    e.cost_estimate().budget().reset_unlimited();
    for weights in [&[1u32, 1, 1][..], &[1, 2, 7], &[1, 1, 1, 1, 1, 1], &[1, 999, 1]] {
        let mut seats = Vec::new(&e);
        for w in weights { seats.push_back(Seat { plan: SeatPlan { reserved: None, weight: *w, work: 0 }, buyer: None, limit: 0, returned: 0, state: OrderState::Held }); }
        let sh = Shared { seats };
        for price in 1..=10_000i128 {
            let parts: std::vec::Vec<i128> = (0..sh.seats.len()).map(|j| seat_part(&sh, j, price)).collect();
            assert!(parts.iter().all(|p| *p >= 0), "{weights:?} at {price}: {parts:?}");
            assert_eq!(parts.iter().sum::<i128>(), price, "{weights:?}");
        }
    }
}

/// P12: split in three, a price of 3 is 1 + 1 + 1 and a price of 2 is 0 + 0 + 2.
/// The last spot costs one more at the cheaper price, and its deposit covers it.
#[test]
fn cheaper_tier_can_raise_last_seat_by_one_unit() {
    let t = setup();
    let tiers = vec![&t.env, Tier{min_qty:1,unit_price:3}, Tier{min_qty:2,unit_price:2}];
    let id = t.c.create(&t.sup, &tiers, &2, &1, &END, &DELIVERY);
    t.c.set_workshop(&id, &t.sup);
    let sh = t.c.open_shared(&id, &plan(&t.env, &[(1, 0), (1, 0), (1, 0)]));
    let whole = t.join_raw(id, 1, 3);
    let who = [t.buyer(), t.buyer(), t.buyer()];
    for j in 0..2u32 { t.c.take(&id, &sh, &j, &who[j as usize], &1); }
    fails!(t.c.try_take(&id, &sh, &2, &who[2], &1), LimitTooLow);
    t.c.take(&id, &sh, &2, &who[2], &2);
    assert_eq!(t.c.settle(&id), Status::Settled(2)); // nothing is left to sell
    for b in [&whole, &who[0], &who[1]] { assert_eq!(t.c.claim(&id, b), 1); }
    fails!(t.c.try_claim(&id, &who[2]), NothingToClaim);
    t.c.deliver(&id);
    for b in [&whole, &who[0], &who[1], &who[2]] { t.c.confirm(&id, b); }
    assert_eq!([&whole, &who[0], &who[1], &who[2]].map(|b| 10_000*U - t.bal(b)), [2, 0, 0, 2]);
    assert_eq!((t.bal(&t.sup), t.held()), (4, 0));
}

/// After each step, what was deposited is what went back, what was paid, the fees and
/// what is still owed. Taking the change before or after the pickup ends the same.
#[test]
fn claims_and_payouts_conserve_integer_balances() {
    let run = |change_first: bool| {
        let t = setup_with(None, 400, 400);
        let tiers = vec![&t.env, Tier{min_qty:1,unit_price:1_000_003}, Tier{min_qty:2,unit_price:1_000_000}]; // neither can be split by 7
        let id = t.c.create(&t.sup, &tiers, &2, &1, &END, &DELIVERY);
        let w = Address::generate(&t.env);
        t.c.set_workshop(&id, &w);
        let sh = t.c.open_shared(&id, &plan(&t.env, &[(3, 100_001), (3, 50_003), (1, 25_007)]));
        let all = [t.join_raw(id, 1, 1_100_000), t.buyer(), t.buyer(), t.buyer()];
        for j in 0..3u32 { t.c.take(&id, &sh, &j, &all[1 + j as usize], &700_000); }
        let deposited = 1_100_000 + 3 * 700_000;
        let check = |returned: i128| {
            assert_eq!(t.held(), owes(&t, id, &w));
            assert_eq!(returned + t.bal(&t.sup) + t.bal(&w) + t.bal(&t.treasury) + owes(&t, id, &w), deposited);
        };
        let mut returned = 0;
        check(returned);
        assert_eq!(t.c.settle(&id), Status::Settled(1_000_000)); check(returned);
        for change in [change_first, !change_first] {
            if change {
                for b in &all { returned += t.c.claim(&id, b); check(returned); }
            } else {
                t.c.deliver(&id);
                for b in &all { t.c.confirm(&id, b); check(returned); }
            }
        }
        t.c.collect_fees();
        assert_eq!((t.held(), owes(&t, id, &w)), (0, 0));
        (all.map(|b| t.bal(&b)), t.bal(&t.sup), t.bal(&w), t.bal(&t.treasury))
    };
    let ends = run(true);
    assert_eq!(ends, run(false));
    // The whole unit pays 1,040,000. The parts are 428,571 + 428,571 + 142,858, each with its work and 4 % rounded up.
    assert_eq!(ends.0.map(|b| 10_000*U - b), [1_040_000, 549_715, 497_717, 174_580]);
}

/// The change went back first and the complaint was won later: the two together are
/// the deposit, once. It is the same when the arbiter never answers.
#[test]
fn dispute_after_surplus_claim_cannot_refund_twice() {
    for arbiter_answers in [true, false] {
        let s = shared_with(400, 400, 10); let (t, id) = (&s.t, s.id);
        let (sh, all) = before_emily(&s);
        t.c.take(&id, &sh, &2, &all[4], &(20*U));
        t.end(); t.c.settle(&id);
        // A spot and an order of two whole units, with what each one costs.
        let who = [(&all[4], 20*U, 146_848_000), (&all[0], 100*U, 811_200_000)];
        for (b, deposit, cost) in who { assert_eq!(t.c.claim(&id, b), deposit - cost); }
        t.c.deliver(&id);
        for (b, ..) in who { t.c.dispute(&id, b); fails!(t.c.try_claim(&id, b), NothingToClaim); }
        if arbiter_answers { for (b, ..) in who { t.c.resolve(&id, b, &false); } } else { t.at(END + REVIEW + ARBITER); }
        for (b, _, cost) in who {
            assert_eq!(t.c.claim(&id, b), cost);
            assert_eq!(t.bal(b), 10_000*U);
            fails!(t.c.try_claim(&id, b), NothingToClaim);
            fails!(t.c.try_confirm(&id, b), WrongState);
        }
        assert_eq!((t.bal(&t.sup), t.bal(&s.w), t.held()), (0, 0, owes(t, id, &s.w)));
    }
}

/// One second before each date and on the date itself.
#[test]
fn deadline_boundaries_preserve_exclusive_settlement() {
    let (deliver_by, review_until) = (END + DELIVERY, END + DELIVERY - 1 + REVIEW);
    let open = || {
        let s = shared_with(0, 0, 10); let (t, id) = (&s.t, s.id);
        let (sh, all) = before_emily(&s);
        t.at(END - 1);
        t.c.take(&id, &sh, &2, &all[4], &(20*U));
        t.c.open_shared(&id, &demo_plan(&t.env));
        fails!(t.c.try_settle(&id), TooEarly);
        t.at(END);
        fails!(t.c.try_take(&id, &1, &0, &t.buyer(), &(60*U)), Closed);
        fails!(t.c.try_join(&id, &t.buyer(), &1, &(50*U)), Closed);
        assert_eq!(t.c.settle(&id), Status::Settled(39*U));
        (s, all)
    };
    // The goods are late by one second: nobody pays and everybody gets everything back.
    let (s, all) = open(); let (t, id) = (&s.t, s.id);
    t.at(deliver_by); fails!(t.c.try_deliver(&id), TooLate);
    for b in &all { t.c.claim(&id, b); assert_eq!(t.bal(b), 10_000*U); }
    assert_eq!((t.bal(&t.sup), t.bal(&s.w), t.held()), (0, 0, 0));
    // In time by one second.
    let (s, all) = open(); let (t, id) = (&s.t, s.id); let [sign, maker, sarah, mike, emily] = &all;
    t.at(deliver_by - 1); fails!(t.c.try_claim(&id, &t.buyer()), NotFound);
    for b in &all { t.c.claim(&id, b); } // only the change
    t.c.deliver(&id);
    t.at(review_until - 1);
    fails!(t.c.try_release(&id), TooEarly);
    for b in [mike, sarah, emily] { t.c.dispute(&id, b); }
    t.at(review_until);
    fails!(t.c.try_dispute(&id, sign), TooLate);
    assert_eq!(t.c.release(&id), 4 * 39*U); // the two orders that said nothing, and no complaint
    fails!(t.c.try_release(&id), NothingToClaim);
    for b in [sign, maker] { fails!(t.c.try_claim(&id, b), NothingToClaim); }
    t.at(review_until + ARBITER - 1);
    fails!(t.c.try_claim(&id, emily), NothingToClaim);
    t.c.resolve(&id, mike, &true);
    t.at(review_until + ARBITER);
    fails!(t.c.try_resolve(&id, emily, &true), TooLate);
    let paid = (t.bal(&t.sup), t.bal(&s.w));
    assert_eq!(paid, (4 * 39*U + 39*U * 24 / 100, 113_200_000));
    // Nobody answered Emily: it all goes back, and after that nothing can be paid with it.
    t.c.claim(&id, emily);
    fails!(t.c.try_confirm(&id, emily), WrongState);
    assert_eq!((t.bal(emily), t.bal(&t.sup), t.bal(&s.w)), (10_000*U, paid.0, paid.1));
    // Sarah takes back her complaint instead: it is paid, and after that nothing goes back.
    t.c.confirm(&id, sarah);
    fails!(t.c.try_claim(&id, sarah), NothingToClaim);
    assert_eq!((t.bal(&t.sup), t.bal(&s.w), t.held()), (paid.0 + 39*U * 60 / 100, paid.1 + 198_000_000, 0));
}

/// Whole units, a full sheet and one that did not fill, with a workshop that cannot
/// receive for a while. The contract always has what it owes, and in the end nothing is left.
#[test]
fn mixed_partial_units_and_owed_workshop_remain_solvent() {
    let s = shared_with(400, 400, 10); let (t, id) = (&s.t, s.id);
    let solvent = || assert_eq!(t.held(), owes(t, id, &s.w));
    let (sh, all) = before_emily(&s);
    t.c.take(&id, &sh, &2, &all[4], &(20*U));
    let half = t.c.open_shared(&id, &demo_plan(&t.env));
    let alone = t.buyer(); t.c.take(&id, &half, &0, &alone, &(60*U)); solvent();
    let sac = StellarAssetClient::new(&t.env, &t.tok);
    sac.set_authorized(&s.w, &false);
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(39*U));
    assert_eq!(t.c.claim(&id, &alone), 60*U); solvent(); // that sheet never counted
    for b in &all { t.c.claim(&id, b); solvent(); }
    t.c.deliver(&id);
    fails!(t.c.try_confirm(&id, &alone), WrongState);
    for b in &all { t.c.confirm(&id, b); solvent(); }
    let work = (198_000_000 + 113_200_000 + 78_800_000) * 96 / 100;
    assert_eq!((t.bal(&t.sup), t.bal(&s.w), t.bal(&alone)), (5 * 39*U * 96 / 100, 0, 10_000*U));
    assert!(t.c.try_collect_owed(&s.w).is_err()); solvent();
    sac.set_authorized(&s.w, &true);
    assert_eq!(t.c.collect_owed(&s.w), work); solvent();
    t.c.collect_fees(); solvent();
    assert_eq!((t.bal(&s.w), t.held()), (work, 0));
}

// ---------- any step, in any order ----------

mod any_order;
