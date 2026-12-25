//! Solvency, boundary and dispute tests for NESTRA, plus a stateful randomized
//! fuzzer that checks external money conservation after every single step:
//!   D_total == R_total + S_paid + T_paid + F_collected + H
//! D = deposits accepted, R = refunds paid by claim, S = supplier balance,
//! T = workshop balance, F = treasury balance, H = token balance of the contract.
//! Only tests: lib.rs is not touched.

use super::*;

const DAYS: u64 = 86_400;
const MINT: i128 = 10_000 * U;

/// xorshift64: deterministic, the same seed always replays the same campaigns.
struct Rng(u64);
impl Rng {
    fn next(&mut self) -> u64 { let mut x = self.0; x ^= x << 13; x ^= x >> 7; x ^= x << 17; self.0 = x; x }
    fn roll(&mut self, n: u64) -> u64 { self.next() % n }
    fn amount(&mut self, most: i128) -> i128 { (self.next() % (most as u64)) as i128 }
}

/// External book: what came in and what went out, seen from token balances.
struct Book { d: i128, r: i128, people: std::vec::Vec<Address>, ws: Option<Address> }
impl Book {
    fn check(&self, t: &T, where_: &str) {
        let s = t.bal(&t.sup);
        let w = self.ws.as_ref().map(|w| t.bal(w)).unwrap_or(0);
        let f = t.bal(&t.treasury);
        let h = t.held();
        assert_eq!(self.d, self.r + s + w + f + h, "D != R + S + T + F + H at {where_}");
        let pb: i128 = self.people.iter().map(|p| t.bal(p)).sum();
        assert_eq!(pb, self.people.len() as i128 * MINT - self.d + self.r, "buyers' balances disagree with D - R at {where_}");
    }
}

/// What the contract still owes buyers for one purchase, from its own state.
fn still_owed(c: &Campaign, cfg: &Config) -> i128 {
    let mut total = 0;
    let mut at = std::vec::Vec::new();
    for i in 0..c.orders.len() { at.push(At::Order(i)); }
    for (s, sh) in (0u32..).zip(c.shared.iter()) {
        for (j, x) in (0u32..).zip(sh.seats.iter()) { if x.buyer.is_some() { at.push(At::Seat(s, j)); } }
    }
    for a in at {
        let sl = slot(c, a);
        let spent = if sl.state == OrderState::Paid { bought(cfg, c, a).unwrap().cost } else { 0 };
        assert!(sl.returned >= 0 && sl.returned + spent <= sl.deposit, "a position got back more than it paid");
        total += sl.deposit - sl.returned - spent;
    }
    total
}

fn internal(t: &T, id: u32, ws: &Address) -> i128 {
    let cfg = t.c.get_config();
    let mut e = still_owed(&t.c.get(&id), &cfg);
    t.env.as_contract(&t.c.address, || {
        e += t.env.storage().instance().get::<_, i128>(&Key::Fees).unwrap_or(0);
        e += t.env.storage().persistent().get::<_, i128>(&Key::Owed(ws.clone())).unwrap_or(0);
    });
    e
}

fn unit(e: &Env, weights: &[u32], works: &[i128]) -> Shared {
    let mut seats = Vec::new(e);
    for (w, k) in weights.iter().zip(works) {
        seats.push_back(Seat { plan: SeatPlan { reserved: None, weight: *w, work: *k }, buyer: None, limit: 0, returned: 0, state: OrderState::Held });
    }
    Shared { seats }
}

fn need(cfg: &Config, c: &Campaign, s: u32, j: u32) -> i128 {
    let sh = c.shared.get_unchecked(s);
    c.tiers.iter().map(|t| seat_deal(cfg, &sh, j, t.unit_price).cost).max().unwrap()
}

// ---------------------------------------------------------------------------
// 1. The parts of a shared unit add up to the price, to the last base unit.
// ---------------------------------------------------------------------------
#[test]
fn seat_parts_preserve_every_base_unit() {
    let env = Env::default();
    env.cost_estimate().budget().reset_unlimited();
    let mut rng = Rng(0x5EED_0001);
    let mut cases = 0u64;
    for _ in 0..20_000 {
        let n = 2 + rng.roll(5) as usize; // 2..6 places
        let weights: std::vec::Vec<u32> = (0..n).map(|_| if rng.roll(8) == 0 { u32::MAX - rng.roll(1000) as u32 } else { 1 + rng.roll(100_000) as u32 }).collect();
        let works: std::vec::Vec<i128> = (0..n).map(|_| rng.amount(50 * U)).collect();
        let sh = unit(&env, &weights, &works);
        let price = 1 + rng.amount(1_000 * U);
        let cfg = Config { token: Address::generate(&env), treasury: Address::generate(&env), arbiter: Address::generate(&env),
            buyer_fee_bps: rng.roll(2_001) as u32, seller_fee_bps: rng.roll(2_001) as u32, review_secs: 300, arbiter_secs: 300 };
        let mut sum = 0;
        for j in 0..n as u32 {
            let p = seat_part(&sh, j, price);
            assert!(p >= 0, "negative part");
            sum += p;
            let d = seat_deal(&cfg, &sh, j, price);
            assert_eq!(d.cost, d.supplier + d.workshop + d.fee, "deal parts != cost");
            assert!(d.fee >= 0 && d.supplier >= 0 && d.workshop >= 0);
        }
        assert_eq!(sum, price, "parts lost or created base units");
        cases += 1;
    }
    // The exact grid of the engineering brief: every price 1..=10_000 with these weights.
    let mut grid = 0u64;
    for w in [&[1u32, 1, 1][..], &[1, 2, 7], &[1, 1, 1, 1, 1, 1], &[1, 999, 1]] {
        let sh = unit(&env, w, &std::vec![0; w.len()]);
        for price in 1..=10_000i128 {
            let parts: std::vec::Vec<i128> = (0..w.len() as u32).map(|j| seat_part(&sh, j, price)).collect();
            assert!(parts.iter().all(|p| *p >= 0));
            assert_eq!(parts.iter().sum::<i128>(), price, "weights {w:?} price {price}");
            grid += 1;
        }
    }
    println!("seat_parts: {cases} random units + {grid} grid cases, 0 base units lost");
}

// ---------------------------------------------------------------------------
// 2. The rounding rest makes the last place 1 stroop dearer at a cheaper tier;
//    take() asks for the max over tiers, so it is still covered.
// ---------------------------------------------------------------------------
#[test]
fn cheaper_tier_can_raise_last_seat_by_one_unit() {
    let env = Env::default();
    let sh = unit(&env, &[1, 1, 1], &[0, 0, 0]);
    // 9 -> parts 3,3,3 ; 8 -> parts 2,2,4: the last place pays 1 more at the cheaper price.
    assert_eq!((seat_part(&sh, 0, 9), seat_part(&sh, 1, 9), seat_part(&sh, 2, 9)), (3, 3, 3));
    assert_eq!((seat_part(&sh, 0, 8), seat_part(&sh, 1, 8), seat_part(&sh, 2, 8)), (2, 2, 4));

    let t = setup(); // 0 % fees
    let tiers = vec![&t.env, Tier { min_qty: 1, unit_price: 9 }, Tier { min_qty: 2, unit_price: 8 }];
    let id = t.c.create(&t.sup, &tiers, &3, &1, &END, &DELIVERY);
    let ws = Address::generate(&t.env);
    t.c.set_workshop(&id, &ws);
    let sh_id = t.c.open_shared(&id, &vec![&t.env, SeatPlan { reserved: None, weight: 1, work: 0 }, SeatPlan { reserved: None, weight: 1, work: 0 }, SeatPlan { reserved: None, weight: 1, work: 0 }]);
    let who: std::vec::Vec<Address> = (0..4).map(|_| t.buyer()).collect();
    t.c.take(&id, &sh_id, &0, &who[0], &3);
    t.c.take(&id, &sh_id, &1, &who[1], &3);
    // The cost at the first tier (3) is not enough: the cheaper tier needs 4.
    fails!(t.c.try_take(&id, &sh_id, &2, &who[2], &3), LimitTooLow);
    t.c.take(&id, &sh_id, &2, &who[2], &4);
    t.c.join(&id, &who[3], &1, &9);
    fails!(t.c.try_settle(&id), TooEarly); // 2 of 3 units: not sold out yet
    t.end();
    assert_eq!(t.c.settle(&id), Status::Settled(8));
    t.c.deliver(&id);
    for b in &who { t.c.confirm(&id, b); }
    for b in &who { let _ = t.c.try_claim(&id, b); }
    // 2 + 2 + 4 for the sheet, 8 for the order (1 surplus back to the order).
    assert_eq!(t.bal(&t.sup), 16);
    assert_eq!([&who[0], &who[1], &who[2], &who[3]].map(|b| MINT - t.bal(b)), [2, 2, 4, 8]);
    assert_eq!(t.held(), 0);

    // The brief's exact variant: tier 1 at 3 (parts 1,1,1), tier 2 at 2 (parts 0,0,2).
    assert_eq!((seat_part(&sh, 0, 2), seat_part(&sh, 1, 2), seat_part(&sh, 2, 2)), (0, 0, 2));
    let t = setup();
    let tiers = vec![&t.env, Tier { min_qty: 1, unit_price: 3 }, Tier { min_qty: 2, unit_price: 2 }];
    let id = t.c.create(&t.sup, &tiers, &3, &1, &END, &DELIVERY);
    let ws = Address::generate(&t.env);
    t.c.set_workshop(&id, &ws);
    let one = SeatPlan { reserved: None, weight: 1, work: 0 };
    let sh_id = t.c.open_shared(&id, &vec![&t.env, one.clone(), one.clone(), one]);
    let who: std::vec::Vec<Address> = (0..4).map(|_| t.buyer()).collect();
    t.c.take(&id, &sh_id, &0, &who[0], &1);
    t.c.take(&id, &sh_id, &1, &who[1], &1);
    fails!(t.c.try_take(&id, &sh_id, &2, &who[2], &1), LimitTooLow);
    t.c.take(&id, &sh_id, &2, &who[2], &2);
    t.c.join(&id, &who[3], &1, &3);
    t.end();
    assert_eq!(t.c.settle(&id), Status::Settled(2));
    t.c.deliver(&id);
    for b in &who { t.c.confirm(&id, b); let _ = t.c.try_claim(&id, b); }
    assert_eq!([&who[0], &who[1], &who[2], &who[3]].map(|b| MINT - t.bal(b)), [0, 0, 2, 2]);
    assert_eq!((t.bal(&t.sup), t.held()), (4, 0));
}

// ---------------------------------------------------------------------------
// 3. Claims, payouts and fees conserve integer balances end to end.
// ---------------------------------------------------------------------------
#[test]
fn claims_and_payouts_conserve_integer_balances() {
    let t = setup_with(None, 137, 263);
    let cfg = t.c.get_config();
    let tiers = vec![&t.env, Tier { min_qty: 10, unit_price: 10 * U + 3 }, Tier { min_qty: 30, unit_price: 8 * U + 7 }, Tier { min_qty: 50, unit_price: 6 * U + 1 }];
    let id = t.c.create(&t.sup, &tiers, &100, &60, &END, &DELIVERY);
    let people: std::vec::Vec<Address> = (0..4).map(|_| t.buyer()).collect();
    let mut book = Book { d: 0, r: 0, people: people.clone(), ws: None };
    let cheapest = buyer_price(&cfg, 6 * U + 1);
    let plan = [(20u32, 11 * U), (10, 9 * U), (5, cheapest), (7, 12 * U)];
    for (b, (q, m)) in people.iter().zip(plan) { t.c.join(&id, b, &q, &m); book.d += m * q as i128; book.check(&t, "join"); }
    t.end();
    assert_eq!(t.c.settle(&id), Status::Settled(8 * U + 7));
    // The order limited to the cheapest tier is left out: it gets everything back.
    for b in &people { book.r += t.c.claim(&id, b); book.check(&t, "claim"); }
    assert_eq!(t.bal(&people[2]), MINT);
    t.c.deliver(&id); book.check(&t, "deliver");
    t.c.confirm(&id, &people[0]); book.check(&t, "confirm");
    t.c.dispute(&id, &people[3]); book.check(&t, "dispute");
    t.c.resolve(&id, &people[3], &true); book.check(&t, "resolve");
    t.at(END + REVIEW + 1);
    t.c.release(&id); book.check(&t, "release");
    book.r += t.c.try_claim(&id, &people[1]).map(|r| r.unwrap()).unwrap_or(0);
    t.c.collect_fees(); book.check(&t, "collect_fees");
    assert_eq!(t.held(), 0);
    let c = t.c.get(&id);
    let (mut sup, mut fee) = (0, 0);
    for i in [0u32, 1, 3] {
        let d = order_deal(&cfg, 8 * U + 7, c.orders.get_unchecked(i).qty);
        sup += d.supplier; fee += d.fee;
        assert_eq!(MINT - t.bal(&people[i as usize]), d.cost, "buyer paid other than its cost");
    }
    assert_eq!((t.bal(&t.sup), t.bal(&t.treasury)), (sup, fee));
    println!("claims_and_payouts: D={} R={} S={} F={} H=0", book.d, book.r, sup, fee);

    // The brief's variant: fees 400/400, a 3-place sheet with a price the weights
    // do not divide, two orders of the same steps: same money for everybody.
    let run = |claim_first: bool| -> std::vec::Vec<i128> {
        let t = setup_with(None, 400, 400);
        let tiers = vec![&t.env, Tier { min_qty: 1, unit_price: 42 * U + 1 }, Tier { min_qty: 2, unit_price: 39 * U + 2 }];
        let id = t.c.create(&t.sup, &tiers, &3, &1, &END, &DELIVERY);
        let ws = Address::generate(&t.env);
        t.c.set_workshop(&id, &ws);
        let sh = t.c.open_shared(&id, &vec![&t.env, SeatPlan { reserved: None, weight: 3, work: 1_000_001 }, SeatPlan { reserved: None, weight: 3, work: 2_000_003 }, SeatPlan { reserved: None, weight: 1, work: 0 }]);
        let people: std::vec::Vec<Address> = (0..4).map(|_| t.buyer()).collect();
        let mut book = Book { d: 0, r: 0, people: people.clone(), ws: Some(ws.clone()) };
        let cfg = t.c.get_config();
        for j in 0..3u32 { let lim = need(&cfg, &t.c.get(&id), sh, j) + 777; t.c.take(&id, &sh, &j, &people[j as usize], &lim); book.d += lim; book.check(&t, "take"); }
        t.c.join(&id, &people[3], &1, &(50 * U)); book.d += 50 * U; book.check(&t, "join");
        t.end(); t.c.settle(&id); book.check(&t, "settle");
        if claim_first { for p in &people { book.r += t.c.claim(&id, p); book.check(&t, "claim"); } }
        t.c.deliver(&id); book.check(&t, "deliver");
        for p in &people { t.c.confirm(&id, p); book.check(&t, "confirm"); }
        if !claim_first { for p in &people { book.r += t.c.claim(&id, p); book.check(&t, "claim"); } }
        t.c.collect_fees(); book.check(&t, "fees");
        assert_eq!(t.held(), 0);
        people.iter().chain([&t.sup, &ws, &t.treasury]).map(|a| t.bal(a)).collect()
    };
    let (a, b) = (run(true), run(false));
    assert_eq!(a, b, "the order of claim and confirm changed who got what");
    println!("claims_and_payouts 400/400: both orders end with the same 7 balances");
}

// ---------------------------------------------------------------------------
// 4. Claiming the surplus first and then winning a dispute returns exactly the
//    deposit, never more (three exits: refund, arbiter timeout, supplier wins).
// ---------------------------------------------------------------------------
#[test]
fn dispute_after_surplus_claim_cannot_refund_twice() {
    for exit in 0..3 {
        let t = setup_with(None, 250, 150);
        let cfg = t.c.get_config();
        let id = t.offer();
        let a = t.join(id, 20, 10);
        let b = t.join(id, 10, 10);
        t.end(); assert_eq!(t.c.settle(&id), Status::Settled(8 * U));
        let cost = order_deal(&cfg, 8 * U, 20).cost;
        let surplus = t.c.claim(&id, &a);
        assert_eq!(surplus, 200 * U - cost);
        t.c.deliver(&id);
        t.c.dispute(&id, &a);
        match exit {
            0 => { t.c.resolve(&id, &a, &false); assert_eq!(t.c.claim(&id, &a), cost); }
            1 => { t.at(END + REVIEW + ARBITER); fails!(t.c.try_resolve(&id, &a, &false), TooLate); assert_eq!(t.c.claim(&id, &a), cost); }
            _ => { t.c.resolve(&id, &a, &true); }
        }
        fails!(t.c.try_claim(&id, &a), NothingToClaim);
        if exit != 2 { assert_eq!(t.bal(&t.sup), 0, "exit {exit}: supplier got paid for a refunded order"); }
        assert!(t.c.try_resolve(&id, &a, &false).is_err()); // WrongState, or TooLate after the arbiter window
        fails!(t.c.try_dispute(&id, &a), WrongState);
        let back = MINT - t.bal(&a);
        assert_eq!(back, if exit == 2 { cost } else { 0 }, "exit {exit}: buyer net cost");
        t.c.confirm(&id, &b); let _ = t.c.try_claim(&id, &b); let _ = t.c.try_collect_fees();
        assert_eq!(t.held(), 0, "exit {exit}: money left inside");
    }
}

// ---------------------------------------------------------------------------
// 5. At every deadline exactly one side of the boundary is allowed.
// ---------------------------------------------------------------------------
#[test]
fn deadline_boundaries_preserve_exclusive_settlement() {
    let t = setup_with(None, 250, 150);
    let (ida, idb) = (t.offer(), t.offer());
    t.at(END - 1);
    let (a1, a2, a3) = (t.join(ida, 20, 10), t.join(ida, 10, 10), t.join(ida, 5, 10));
    let b1 = t.join(idb, 30, 10);
    fails!(t.c.try_settle(&ida), TooEarly);          // deadline - 1: still open
    t.end();                                          // deadline: closed for entries, open for settle
    assert!(t.c.try_join(&ida, &t.buyer(), &1, &(10 * U)).is_err());
    assert_eq!(t.c.settle(&ida), Status::Settled(8 * U));
    assert_eq!(t.c.settle(&idb), Status::Settled(8 * U));
    fails!(t.c.try_settle(&ida), Closed);
    let deliver_by = END + DELIVERY;
    t.at(deliver_by - 1); t.c.deliver(&ida);          // last valid second
    t.at(deliver_by); fails!(t.c.try_deliver(&idb), TooLate);
    assert_eq!(t.c.claim(&idb, &b1), 300 * U);       // undelivered: all back
    let ru = t.c.get(&ida).review_until;
    assert_eq!(ru, deliver_by - 1 + REVIEW);
    t.at(ru - 1);
    t.c.dispute(&ida, &a1); t.c.dispute(&ida, &a3);
    fails!(t.c.try_release(&ida), TooEarly);
    t.at(ru);
    fails!(t.c.try_dispute(&ida, &a2), TooLate);
    t.c.release(&ida);                                // pays a2 only
    assert_eq!(t.c.get(&ida).orders.get_unchecked(1).state, OrderState::Paid);
    t.at(ru + ARBITER - 1); t.c.resolve(&ida, &a1, &true);
    t.at(ru + ARBITER); fails!(t.c.try_resolve(&ida, &a3, &false), TooLate);
    assert_eq!(t.c.claim(&ida, &a3), 50 * U);         // arbiter silent: the buyer wins everything
    for w in [&a1, &a2] { let _ = t.c.try_claim(&ida, w); }
    t.c.collect_fees();
    assert_eq!(t.held(), 0);
}

// ---------------------------------------------------------------------------
// 6. Whole orders + a complete sheet + an unfinished sheet, with the workshop
//    frozen while it is paid: its money waits as Owed, everything adds up.
// ---------------------------------------------------------------------------
#[test]
fn mixed_partial_units_and_owed_workshop_remain_solvent() {
    let t = setup_with(None, 333, 177);
    let cfg = t.c.get_config();
    let tiers = vec![&t.env, Tier { min_qty: 3, unit_price: 42 * U + 7 }, Tier { min_qty: 5, unit_price: 39 * U + 3 }];
    let id = t.c.create(&t.sup, &tiers, &10, &2, &END, &DELIVERY);
    let ws = Address::generate(&t.env);
    t.c.set_workshop(&id, &ws);
    let people: std::vec::Vec<Address> = (0..6).map(|_| t.buyer()).collect();
    let mut book = Book { d: 0, r: 0, people: people.clone(), ws: Some(ws.clone()) };
    let full = t.c.open_shared(&id, &vec![&t.env,
        SeatPlan { reserved: None, weight: 7, work: 13_000_001 }, SeatPlan { reserved: None, weight: 5, work: 7_700_000 }, SeatPlan { reserved: None, weight: 3, work: 5_000_003 }]);
    let part = t.c.open_shared(&id, &vec![&t.env, SeatPlan { reserved: None, weight: 1, work: 3 * U }, SeatPlan { reserved: None, weight: 2, work: 3 * U }]);
    for j in 0..3u32 {
        let lim = need(&cfg, &t.c.get(&id), full, j) + 12_345;
        t.c.take(&id, &full, &j, &people[j as usize], &lim); book.d += lim; book.check(&t, "take");
    }
    let lim = need(&cfg, &t.c.get(&id), part, 0) + 1;
    t.c.take(&id, &part, &0, &people[3], &lim); book.d += lim; book.check(&t, "take partial");
    for b in &people[4..] { t.c.join(&id, b, &2, &(50 * U)); book.d += 100 * U; book.check(&t, "join"); }
    t.end(); assert_eq!(t.c.settle(&id), Status::Settled(39 * U + 3));
    t.c.deliver(&id);
    let sac = StellarAssetClient::new(&t.env, &t.tok);
    sac.set_authorized(&ws, &false);                  // the workshop cannot receive
    t.c.confirm(&id, &people[0]); book.check(&t, "confirm frozen");
    t.at(END + REVIEW);
    t.c.release(&id); book.check(&t, "release frozen");
    for b in &people { if let Ok(Ok(r)) = t.c.try_claim(&id, b) { book.r += r; } book.check(&t, "claim"); }
    assert_eq!(MINT - t.bal(&people[3]), 0, "the unfinished place got everything back");
    let c = t.c.get(&id);
    let sh = c.shared.get_unchecked(full);
    let owed: i128 = (0..3).map(|j| seat_deal(&cfg, &sh, j, 39 * U + 3).workshop).sum();
    t.env.as_contract(&t.c.address, || assert_eq!(t.env.storage().persistent().get::<_, i128>(&Key::Owed(ws.clone())), Some(owed)));
    assert_eq!(t.bal(&ws), 0);
    assert!(t.c.try_collect_owed(&ws).is_err());       // still frozen: stays owed
    sac.set_authorized(&ws, &true);
    assert_eq!(t.c.collect_owed(&ws), owed); book.check(&t, "collect_owed");
    t.c.collect_fees(); book.check(&t, "collect_fees");
    assert_eq!(t.held(), 0);
    assert_eq!(t.bal(&ws), owed);
    println!("mixed: owed to workshop while frozen = {owed}, D={} R={}", book.d, book.r);
}

// ---------------------------------------------------------------------------
// 7. Stateful randomized fuzzer. NESTRA_SOLV_CAMPAIGNS changes the count.
// ---------------------------------------------------------------------------
#[derive(Default)]
struct Stats { campaigns: u64, tried: u64, accepted: u64, checks: u64, settled: u64, failed: u64, owed_seen: u64, disputes: u64, resolves: u64, releases: u64, claims: u64, shared_full: u64, shared_partial: u64, retries: u64 }

fn one_campaign(rng: &mut Rng, st: &mut Stats) {
    let (bf, sf) = (rng.roll(501) as u32, rng.roll(501) as u32);
    let (rv, ar) = (300 + rng.roll(900), 300 + rng.roll(900));
    let t = deploy(None, bf, sf, rv, ar);
    t.env.cost_estimate().budget().reset_unlimited();
    let cfg = t.c.get_config();
    // Tiers: 2..3, random non-divisible prices, strictly cheaper.
    let (id, stock, mpb) = loop {
        let stock = 6 + rng.roll(7) as u32;
        let mpb = 2 + rng.roll(2) as u32;
        let mut tiers = Vec::new(&t.env);
        let (mut q, mut p) = (1 + rng.roll(3) as u32, 5 * U + rng.amount(40 * U));
        for _ in 0..2 + rng.roll(2) {
            if q > stock || p <= 0 { break; }
            tiers.push_back(Tier { min_qty: q, unit_price: p });
            q += 1 + rng.roll(3) as u32;
            p -= 1 + rng.amount(p / 4 + 1);
        }
        match t.c.try_create(&t.sup, &tiers, &stock, &mpb, &END, &DELIVERY) { Ok(Ok(id)) => break (id, stock, mpb), _ => st.retries += 1 }
    };
    let _ = stock;
    let ws = Address::generate(&t.env);
    t.c.set_workshop(&id, &ws);
    let people: std::vec::Vec<Address> = (0..10).map(|_| t.buyer()).collect();
    let mut book = Book { d: 0, r: 0, people: people.clone(), ws: Some(ws.clone()) };
    let sac = StellarAssetClient::new(&t.env, &t.tok);
    let mut now = START;
    let mut frozen_ws = false;

    let verify = |book: &Book, st: &mut Stats, what: &str| {
        book.check(&t, what);
        assert_eq!(t.held(), internal(&t, id, &ws), "contract balance != what it owes at {what}");
        st.checks += 1;
    };

    // Open phase.
    for _ in 0..12 + rng.roll(28) {
        let who = &people[rng.roll(10) as usize];
        st.tried += 1;
        let ok = match rng.roll(11) {
            0..=3 => {
                let c = t.c.get(&id);
                let tier = c.tiers.get_unchecked(rng.roll(c.tiers.len() as u64) as u32);
                let qty = 1 + rng.roll(mpb as u64) as u32;
                let max = buyer_price(&cfg, tier.unit_price) + if rng.roll(3) == 0 { 0 } else { rng.amount(2 * U) };
                let r = t.c.try_join(&id, who, &qty, &max).is_ok();
                if r { book.d += max * qty as i128; }
                r
            }
            4 | 5 => {
                let mut seats = Vec::new(&t.env);
                for _ in 0..2 + rng.roll(3) {
                    let weight = if rng.roll(10) == 0 { u32::MAX - rng.roll(7) as u32 } else { 1 + rng.roll(997) as u32 };
                    seats.push_back(SeatPlan { reserved: None, weight, work: rng.amount(5 * U) });
                }
                t.c.try_open_shared(&id, &seats).is_ok()
            }
            6..=9 => {
                let c = t.c.get(&id);
                if c.shared.is_empty() { false } else {
                    let s = rng.roll(c.shared.len() as u64) as u32;
                    let n = c.shared.get_unchecked(s).seats.len();
                    if n == 0 { false } else {
                        let j = rng.roll(n as u64) as u32;
                        let lim = need(&cfg, &c, s, j) + if rng.roll(3) == 0 { 0 } else { rng.amount(3 * U) };
                        let r = t.c.try_take(&id, &s, &j, who, &lim).is_ok();
                        if r { book.d += lim; }
                        r
                    }
                }
            }
            _ => { now += rng.roll(150); t.at(now); true }
        };
        st.accepted += ok as u64;
        verify(&book, st, "open phase");
    }
    {
        let c = t.c.get(&id);
        for sh in c.shared.iter() {
            if sh.seats.is_empty() { continue; }
            if complete(&sh) { st.shared_full += 1 } else if sh.seats.iter().any(|x| x.buyer.is_some()) { st.shared_partial += 1 }
        }
    }

    // Lifecycle phase: any step, any order, with time jumps to the exact edges.
    for _ in 0..25 + rng.roll(50) {
        let c = t.c.get(&id);
        // Mostly someone who really holds a position, sometimes a stranger.
        let inside: std::vec::Vec<&Address> = people.iter().filter(|p| find(&c, p).is_ok()).collect();
        let who = if !inside.is_empty() && rng.roll(5) != 0 { inside[rng.roll(inside.len() as u64) as usize] } else { &people[rng.roll(10) as usize] };
        st.tried += 1;
        let ok = match rng.roll(20) {
            0 => { let r = t.c.try_settle(&id); if let Ok(Ok(s)) = &r { if matches!(s, Status::Settled(_)) { st.settled += 1 } else { st.failed += 1 } } r.is_ok() }
            1 | 2 => { let r = t.c.try_claim(&id, who); if let Ok(Ok(x)) = r { book.r += x; st.claims += 1; true } else { false } }
            3 | 12 => t.c.try_deliver(&id).is_ok(),
            4 => t.c.try_confirm(&id, who).is_ok(),
            5 | 13 | 14 => { let r = t.c.try_dispute(&id, who).is_ok(); st.disputes += r as u64; r }
            6 | 15 => {
                // The arbiter answers a real complaint when there is one.
                let disputed: std::vec::Vec<&Address> = people.iter().filter(|p| find(&c, p).map(|a| slot(&c, a).state == OrderState::Disputed).unwrap_or(false)).collect();
                let target = if disputed.is_empty() { who } else { disputed[rng.roll(disputed.len() as u64) as usize] };
                let r = t.c.try_resolve(&id, target, &(rng.roll(2) == 0)).is_ok(); st.resolves += r as u64; r
            }
            7 => { let r = t.c.try_release(&id).is_ok(); st.releases += r as u64; r }
            8 => t.c.try_collect_owed(&ws).is_ok(),
            9 => t.c.try_collect_fees().is_ok(),
            10 => { frozen_ws = !frozen_ws; sac.set_authorized(&ws, &!frozen_ws); true }
            11 => { sac.set_authorized(&t.sup, &(rng.roll(4) != 0)); true }
            _ => {
                let ru = c.review_until;
                let targets = [now + 1, now + 50, now + 120, END, END + DELIVERY - 1, END + DELIVERY, ru.saturating_sub(1), ru, ru + ar - 1, ru + ar, ru + UNPAID_SECS, now + 31 * DAYS];
                let to = targets[rng.roll(targets.len() as u64) as usize];
                if to > now { now = to; t.at(now); }
                true
            }
        };
        st.accepted += ok as u64;
        t.env.as_contract(&t.c.address, || { if t.env.storage().persistent().get::<_, i128>(&Key::Owed(ws.clone())).unwrap_or(0) > 0 { st.owed_seen += 1; } });
        verify(&book, st, "lifecycle");
    }

    // Everyone works again, long after every window: every obligation settles.
    sac.set_authorized(&ws, &true); sac.set_authorized(&t.sup, &true);
    now += 200 * DAYS; t.at(now);
    if let Ok(Ok(s)) = t.c.try_settle(&id) { if matches!(s, Status::Settled(_)) { st.settled += 1 } else { st.failed += 1 } }
    let _ = t.c.try_release(&id);
    for p in &people {
        if let Ok(Ok(x)) = t.c.try_claim(&id, p) { book.r += x; }
        assert!(!matches!(t.c.try_claim(&id, p), Ok(Ok(x)) if x > 0), "someone took the same money twice");
        verify(&book, st, "final claim");
    }
    let _ = t.c.try_collect_owed(&ws);
    let _ = t.c.try_collect_fees();
    verify(&book, st, "end");
    assert_eq!(t.held(), 0, "H != 0 after every obligation settled");
    let everyone: i128 = people.iter().chain([&t.sup, &ws, &t.treasury]).map(|w| t.bal(w)).sum();
    assert_eq!(everyone, 10 * MINT, "money created or destroyed");
    st.campaigns += 1;
}

#[test]
fn stateful_random_sequences_conserve_every_base_unit() {
    // Default is a short deterministic run so `cargo test` stays usable. A longer
    // proof is `NESTRA_SOLV_CAMPAIGNS=250 cargo test stateful_random` or 1000 in release.
    let n: u64 = std::env::var("NESTRA_SOLV_CAMPAIGNS").ok().and_then(|v| v.parse().ok()).unwrap_or(25);
    let seed: u64 = std::env::var("NESTRA_SOLV_SEED").ok().and_then(|v| v.parse().ok()).unwrap_or(0x2EE6_4066);
    let mut rng = Rng(seed);
    let mut st = Stats::default();
    for _ in 0..n { one_campaign(&mut rng, &mut st); }
    println!("SOLVENCY_FUZZ seed={seed:#x} campaigns={} ops_tried={} ops_accepted={} invariant_checks={} settled={} failed={} shared_complete={} shared_partial={} disputes={} resolves={} releases={} claims={} steps_with_owed>0={} create_retries={}",
        st.campaigns, st.tried, st.accepted, st.checks, st.settled, st.failed, st.shared_full, st.shared_partial, st.disputes, st.resolves, st.releases, st.claims, st.owed_seen, st.retries);
    assert_eq!(st.campaigns, n);
    assert!(st.settled > 0 && st.disputes > 0 && st.resolves > 0, "the run did not reach the interesting states");
    // A frozen workshop is rarer. The dedicated mixed test covers it; a longer fuzz run should still see it.
    if n >= 250 { assert!(st.owed_seen > 0, "the long run did not freeze a workshop"); }
}
