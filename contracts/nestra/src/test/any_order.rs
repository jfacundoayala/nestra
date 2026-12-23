//! Any step, by anyone, in any order. After each one, the money in the contract
//! must be exactly what it still owes. Other tests follow a purchase from start to
//! end; this one looks for the order of steps nobody thought of.

use super::*;

const PEOPLE: u64 = 9;
const DAYS: u64 = 86_400;

/// Repeatable random numbers: the same seed always gives the same steps.
struct Dice(u64);
impl Dice {
    fn roll(&mut self, sides: u64) -> u64 {
        self.0 = self.0.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        (self.0 >> 33) % sides
    }
    fn usdc(&mut self, most: u64) -> i128 { self.roll(most * U as u64) as i128 }
}

/// What the contract still owes for one purchase, added up from its orders.
fn owed(c: &Campaign, cfg: &Config) -> i128 {
    let mut places = std::vec::Vec::new();
    for i in 0..c.orders.len() { places.push(At::Order(i)); }
    for (s, sheet) in (0u32..).zip(c.shared.iter()) {
        for (j, seat) in (0u32..).zip(sheet.seats.iter()) {
            if seat.buyer.is_some() { places.push(At::Seat(s, j)); }
        }
    }
    places.into_iter().map(|at| {
        let order = slot(c, at);
        let spent = if order.state == OrderState::Paid { bought(cfg, c, at).unwrap().cost } else { 0 };
        assert!(order.returned >= 0 && order.returned + spent <= order.deposit, "an order got back more than it paid");
        order.deposit - order.returned - spent
    }).sum()
}

/// Two purchases with random prices, fees and stock, and up to 120 random steps.
fn purchases(dice: &mut Dice) -> (u32, u32) {
    let (buyer_fee, seller_fee) = (dice.roll(2_001) as u32, dice.roll(2_001) as u32);
    let t = setup_with(None, buyer_fee, seller_fee);
    t.env.cost_estimate().budget().reset_unlimited();
    let with_fee = |price: i128| (price * (10_000 + buyer_fee as i128) + 9_999) / 10_000;

    let low = 1 + dice.usdc(40);
    let high = low + 1 + dice.usdc(9);
    let tiers = vec![&t.env, Tier { min_qty: 3, unit_price: high }, Tier { min_qty: 4 + dice.roll(3) as u32, unit_price: low }];
    let ids = [6 + dice.roll(4) as u32, 6 + dice.roll(4) as u32].map(|stock| t.c.create(&t.sup, &tiers, &stock, &2, &END, &DELIVERY));
    let workshop = Address::generate(&t.env);
    for id in ids { t.c.set_workshop(&id, &workshop); }
    let people: std::vec::Vec<Address> = (0..PEOPLE).map(|_| t.buyer()).collect();
    let cfg = t.c.get_config();
    let freeze = |who: &Address, free: bool| StellarAssetClient::new(&t.env, &t.tok).set_authorized(who, &free);

    let (mut now, mut accepted) = (START, 0);
    for step in 0..60 + dice.roll(60) {
        let id = ids[dice.roll(2) as usize];
        let who = &people[dice.roll(PEOPLE) as usize];
        // The first steps fill the purchases. The rest can be anything.
        let ok = match if step < 30 { dice.roll(11) } else { 5 + dice.roll(17) } {
            0..=2 => t.c.try_join(&id, who, &(1 + dice.roll(2) as u32), &(with_fee(low) + dice.usdc(12))).is_ok(),
            3 | 4 => {
                let mut seats = Vec::new(&t.env);
                for _ in 0..2 + dice.roll(2) {
                    let reserved = (dice.roll(5) == 0).then(|| people[dice.roll(PEOPLE) as usize].clone());
                    let weight = if dice.roll(6) == 0 { u32::MAX } else { 1 + dice.roll(90) as u32 };
                    seats.push_back(SeatPlan { reserved, weight, work: dice.usdc(9) });
                }
                t.c.try_open_shared(&id, &seats).is_ok()
            }
            5..=9 => t.c.try_take(&id, &(dice.roll(3) as u32), &(dice.roll(3) as u32), who, &(with_fee(high + 9 * U) + dice.usdc(1))).is_ok(),
            10 => dice.roll(6) == 0 && t.c.try_drop_shared(&id, &(dice.roll(3) as u32)).is_ok(),
            11 => {
                let full = sold_out(&t.c.get(&id));
                let closed = t.c.try_settle(&id).is_ok();
                if closed && full { assert_eq!(t.c.get(&id).status, Status::Settled(low), "a full purchase must get its best price"); }
                closed
            }
            12 | 13 => t.c.try_deliver(&id).is_ok(),
            14 => t.c.try_confirm(&id, who).is_ok(),
            15 => t.c.try_dispute(&id, who).is_ok(),
            16 => t.c.try_resolve(&id, who, &(dice.roll(2) == 0)).is_ok(),
            17 => t.c.try_release(&id).is_ok(),
            18 => {
                let before = t.bal(who);
                let back = t.c.try_claim(&id, who);
                if let Ok(Ok(amount)) = &back { assert_eq!(t.bal(who) - before, *amount); }
                back.is_ok()
            }
            19 => { freeze([&t.sup, &workshop, who][dice.roll(3) as usize], dice.roll(2) == 0); true }
            20 => t.c.try_collect_fees().is_ok() | t.c.try_collect_owed(&workshop).is_ok(),
            _ => { now += [1, 50, 250, 400, 900, 31 * DAYS][dice.roll(6) as usize]; t.at(now); true }
        };
        accepted += ok as u32;

        let mut expected: i128 = ids.iter().map(|id| owed(&t.c.get(id), &cfg)).sum();
        t.env.as_contract(&t.c.address, || {
            expected += t.env.storage().instance().get::<_, i128>(&Key::Fees).unwrap_or(0);
            expected += t.env.storage().persistent().get::<_, i128>(&Key::Owed(workshop.clone())).unwrap_or(0);
        });
        assert_eq!(t.held(), expected, "the money does not add up");
    }

    // The end: every account works again and a long time goes by.
    for who in [&t.sup, &workshop].into_iter().chain(&people) { freeze(who, true); }
    t.at(now + 200 * DAYS);
    let mut paid = 0;
    for id in ids {
        let _ = t.c.try_settle(&id);
        let _ = t.c.try_release(&id);
        for who in &people {
            let _ = t.c.try_claim(&id, who);
            assert!(t.c.try_claim(&id, who).is_err(), "someone took the same money twice");
        }
        paid += t.c.get(&id).orders.iter().filter(|o| o.state == OrderState::Paid).count() as u32;
    }
    let _ = t.c.try_collect_fees();
    let _ = t.c.try_collect_owed(&workshop);
    assert_eq!(t.held(), 0, "money was left inside");
    let everyone: i128 = people.iter().chain([&t.sup, &workshop, &t.treasury]).map(|who| t.bal(who)).sum();
    assert_eq!(everyone, PEOPLE as i128 * 10_000 * U);
    (accepted, paid)
}

/// `NESTRA_ROUNDS` asks for a longer run.
fn any_order(seed: u64) {
    let rounds = std::env::var("NESTRA_ROUNDS").ok().and_then(|n| n.parse().ok()).unwrap_or(50);
    let mut dice = Dice(seed);
    let (mut accepted, mut paid) = (0, 0);
    for _ in 0..rounds { let (a, p) = purchases(&mut dice); accepted += a; paid += p; }
    println!("seed {seed}: {rounds} rounds, {accepted} steps accepted, {paid} orders of whole units paid");
    // A run in which nothing happens would prove nothing.
    assert!(accepted > 20 * rounds && paid > 0);
}

#[test] fn any_step_in_any_order_1() { any_order(1) }
#[test] fn any_step_in_any_order_2() { any_order(77) }
#[test] fn any_step_in_any_order_3() { any_order(991) }
#[test] fn any_step_in_any_order_4() { any_order(20_261_223) }

/// The time to complain counts from the closing date the purchase was published with,
/// even if it sold out and closed earlier.
#[test]
fn the_time_to_complain_counts_from_the_closing_date() {
    let t = setup();
    let tiers = vec![&t.env, Tier { min_qty: 3, unit_price: 42 * U }];
    let id = t.c.create(&t.sup, &tiers, &5, &2, &END, &DELIVERY);
    for qty in [2, 2, 1] { t.join(id, qty, 50); }
    t.c.settle(&id); t.c.deliver(&id); // at START, long before END
    assert_eq!(t.c.get(&id).review_until, END + REVIEW);
}

/// A known limit, written down in docs/security.md. A false complaint that the arbiter
/// never answers is refunded, and the others keep the price that order helped to reach.
#[test]
fn an_unanswered_false_complaint_costs_the_shop_the_lower_price() {
    let t = setup();
    let tiers = vec![&t.env, Tier { min_qty: 3, unit_price: 42 * U }, Tier { min_qty: 5, unit_price: 39 * U }];
    let id = t.c.create(&t.sup, &tiers, &5, &2, &END, &DELIVERY);
    let honest = [t.join(id, 2, 50), t.join(id, 1, 50)];
    let liar = t.join(id, 2, 50);
    assert_eq!(t.c.settle(&id), Status::Settled(39 * U));
    t.c.deliver(&id);
    t.c.dispute(&id, &liar);
    for b in &honest { t.c.confirm(&id, b); }
    t.at(END + REVIEW + ARBITER);
    assert_eq!(t.c.claim(&id, &liar), 100 * U);
    assert_eq!(t.bal(&t.sup), 3 * 39 * U); // 3 units at the price of 5
}
