#![no_std]
//! NESTRA (prototype): buy just what you need, at a better price, by pooling small orders.
//! Every buyer deposits up to their own limit; at the deadline the contract
//! picks the best price tier the pooled demand can really reach. The supplier
//! is paid per buyer, only once that buyer's goods were received.
//!
//! There is no admin. The arbiter can only send a disputed order's money to its
//! buyer or to its supplier, and every step has a deadline with a default exit.
// Removing the `&` that Clippy points at changes the compiled file, and the one
// on Stellar would no longer match this source.
#![allow(clippy::needless_borrows_for_generic_args)]
use soroban_sdk::{contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token, Address, Env, Vec};

mod sheet;
pub use sheet::{Piece, Placement};

pub const MAX_BUYERS: u32 = 20;
pub const MAX_TIERS: u32 = 5;
/// A shared unit has 2 to 6 places, and a purchase at most 3 unfinished ones.
pub const MIN_SEATS: u32 = 2;
pub const MAX_SEATS: u32 = 6;
pub const MAX_OPEN_SHARED: u32 = 3;
/// Shared units ever opened in one purchase, withdrawn ones included. Keeps
/// the stored purchase small whatever the workshop does.
pub const MAX_SHARED: u32 = 12;
/// Orders + 2 x places never pass this: one payment per receiver must fit in
/// one transaction, whoever ends up holding the money.
pub const MAX_PAYMENTS: u32 = 50;
/// Longest time an offer may stay open, and longest delivery time.
pub const MAX_OPEN_SECS: u64 = 30 * 86_400;
pub const MAX_DELIVERY_SECS: u64 = 30 * 86_400;
pub const MAX_REVIEW_SECS: u64 = 14 * 86_400;
pub const MAX_ARBITER_SECS: u64 = 30 * 86_400;
/// Shortest review and arbiter windows. Real offers should use days.
pub const MIN_WINDOW_SECS: u64 = 300;
/// If nobody asked for the payment this long after the review time, `claim`
/// tries it once more. Only if the supplier cannot be paid does the money go
/// back to the buyer, so it is never locked forever.
pub const UNPAID_SECS: u64 = 30 * 86_400;
/// 20 % per side.
pub const MAX_FEE_BPS: u32 = 2_000;
const BPS: i128 = 10_000;
/// Keeps every later multiplication far away from overflow (100,000 million USDC).
const MAX_UNIT_PRICE: i128 = 1_000_000_000_000_000_000;
const DAY: u32 = 17_280;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
/// Numbered from 101 so they never look like an error of the token contract.
#[repr(u32)]
pub enum Error {
    NotFound = 101,
    BadTerms = 102,
    BadOrder = 103,
    Closed = 104,
    TooEarly = 105,
    AlreadyJoined = 106,
    Full = 107,
    NothingToClaim = 108,
    NotSettled = 109,
    /// The limit is below the cheapest price, so the order could never buy.
    LimitTooLow = 110,
    TooLate = 111,
    /// The order is not in a state that allows this step.
    WrongState = 112,
    BadConfig = 113,
    SupplierCannotReceive = 114,
    /// The purchase has no workshop, or it cannot receive the token.
    NoWorkshop = 115,
    BadShared = 116,
    /// The place already has an owner, or is kept for someone else.
    SeatTaken = 117,
    LayoutMismatch = 120,
    OutOfSheet = 121,
    Overlap = 122,
}

/// Fixed forever when the contract is deployed.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    /// The only currency accepted (USDC).
    pub token: Address,
    pub treasury: Address,
    pub arbiter: Address,
    /// Service fee added to the buyer's price, in hundredths of a percent.
    pub buyer_fee_bps: u32,
    /// Service fee taken from what the supplier receives.
    pub seller_fee_bps: u32,
    /// Time buyers have to report a problem after delivery.
    pub review_secs: u64,
    /// Time the arbiter has afterwards. If it runs out, the buyer wins.
    pub arbiter_secs: u64,
}

/// From `min_qty` units on, every unit costs `unit_price` (before the buyer fee).
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Tier {
    pub min_qty: u32,
    pub unit_price: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Status {
    Open,
    /// Wholesale price reached; the payload is the supplier's unit price.
    Settled(i128),
    Failed,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum OrderState {
    /// The purchase money is still inside the contract.
    Held = 0,
    Disputed = 1,
    /// The supplier was paid.
    Paid = 2,
    /// The purchase was undone in favour of the buyer.
    Refunded = 3,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Order {
    pub buyer: Address,
    pub qty: u32,
    /// Most the buyer pays per unit, service fee included.
    pub max_price: i128,
    /// Already sent back to the buyer.
    pub returned: i128,
    pub state: OrderState,
}

/// One place in a shared unit, as the workshop defines it. The web works out
/// both numbers from the cutting plan; the contract only handles the money.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SeatPlan {
    /// Kept for this account. `None` means free: the first deposit takes it.
    pub reserved: Option<Address>,
    /// Share of the unit's price, as a weight against the other places.
    pub weight: u32,
    /// Fixed amount for the workshop (preparation + this place's cutting), before fees.
    pub work: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Seat {
    pub plan: SeatPlan,
    /// Who deposited. `None` until someone takes the place.
    pub buyer: Option<Address>,
    /// Total deposited for this place, fees included.
    pub limit: i128,
    pub returned: i128,
    pub state: OrderState,
}

/// A unit bought between several people. It counts as one unit of the
/// purchase only when every place has its deposit.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Shared {
    pub seats: Vec<Seat>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Campaign {
    pub supplier: Address,
    pub tiers: Vec<Tier>,
    pub stock: u32,
    pub max_per_buyer: u32,
    pub deadline: u64,
    pub delivery_secs: u64,
    pub status: Status,
    /// Set when it settles.
    pub deliver_by: u64,
    /// Set when the supplier marks it delivered; 0 before that.
    pub review_until: u64,
    pub orders: Vec<Order>,
    /// Who cuts the shared units. Chosen by the supplier.
    pub workshop: Option<Address>,
    pub shared: Vec<Shared>,
}

#[contractevent]
pub struct Created { #[topic] pub id: u32, pub supplier: Address }
#[contractevent]
pub struct WorkshopSet { #[topic] pub id: u32, pub workshop: Address }
#[contractevent]
pub struct Joined { #[topic] pub id: u32, pub buyer: Address, pub qty: u32, pub deposit: i128 }
#[contractevent]
pub struct SharedOpened { #[topic] pub id: u32, pub shared: u32, pub seats: u32 }
#[contractevent]
pub struct SeatTaken { #[topic] pub id: u32, pub shared: u32, pub seat: u32, pub buyer: Address, pub deposit: i128, pub complete: bool }
/// `price` is the supplier's unit price, or 0 if the purchase failed.
#[contractevent]
pub struct Closed { #[topic] pub id: u32, pub price: i128 }
#[contractevent]
pub struct Ready { #[topic] pub id: u32, pub review_until: u64 }
/// What each one earned for this buyer's part. If the workshop could not be
/// paid at that moment, an `Owed` event follows in the same call, with the
/// total it could not receive.
#[contractevent]
pub struct Paid { #[topic] pub id: u32, pub buyer: Address, pub supplier: i128, pub workshop: i128, pub fee: i128 }
#[contractevent]
pub struct Disputed { #[topic] pub id: u32, pub buyer: Address }
#[contractevent]
pub struct Undone { #[topic] pub id: u32, pub buyer: Address }
#[contractevent]
pub struct Returned { #[topic] pub id: u32, pub buyer: Address, pub amount: i128 }
/// The workshop could not receive this payment. The money waits for it.
#[contractevent]
pub struct Owed { #[topic] pub id: u32, pub workshop: Address, pub amount: i128 }
#[contractevent]
pub struct SharedDropped { #[topic] pub id: u32, pub shared: u32 }
#[contractevent]
pub struct Collected { pub to: Address, pub amount: i128 }

/// Where a buyer stands in a purchase: a whole-unit order or a place.
#[derive(Copy, Clone)]
enum At {
    Order(u32),
    Seat(u32, u32),
}

/// One buyer's position, whatever its kind.
struct Slot {
    deposit: i128,
    returned: i128,
    state: OrderState,
}

/// What a bought position costs and who gets what. `cost` is exactly
/// `supplier + workshop + fee`.
struct Deal {
    cost: i128,
    supplier: i128,
    workshop: i128,
    fee: i128,
}

#[contracttype]
pub enum Key {
    Config,
    Next,
    /// Service fees earned and not collected yet.
    Fees,
    /// Money a workshop could not receive when it was paid. It stays theirs.
    Owed(Address),
    Campaign(u32),
}

fn config(env: &Env) -> Config {
    env.storage().instance().get(&Key::Config).unwrap()
}

fn load(env: &Env, id: u32) -> Result<Campaign, Error> {
    env.storage().persistent().get(&Key::Campaign(id)).ok_or(Error::NotFound)
}

/// A campaign can hold money for 104 days at most (open + delivery + review +
/// arbiter or unpaid time), so 110 days of rent are kept.
fn save(env: &Env, id: u32, c: &Campaign) {
    let key = Key::Campaign(id);
    env.storage().persistent().set(&key, c);
    env.storage().persistent().extend_ttl(&key, 110 * DAY, 120 * DAY);
    env.storage().instance().extend_ttl(110 * DAY, 120 * DAY);
}

fn now(env: &Env) -> u64 {
    env.ledger().timestamp()
}

/// What a buyer pays per unit, fee included and rounded up.
fn buyer_price(cfg: &Config, unit_price: i128) -> i128 {
    (unit_price * (BPS + cfg.buyer_fee_bps as i128) + BPS - 1) / BPS
}

/// A dropped unit has no places and never counts.
fn complete(sh: &Shared) -> bool {
    !sh.seats.is_empty() && sh.seats.iter().all(|x| x.buyer.is_some())
}

/// True while a place kept for this account is still waiting for it.
fn kept_for(c: &Campaign, who: &Address) -> bool {
    c.shared.iter().any(|sh| sh.seats.iter().any(|x| x.buyer.is_none() && x.plan.reserved.as_ref() == Some(who)))
}

/// Nobody asks an account before keeping a place for it. So when that account
/// comes into the purchase, any place still waiting for it becomes free:
/// a reservation can neither shut its owner out nor leave a unit dead.
fn free_kept(c: &mut Campaign, who: &Address) {
    for s in 0..c.shared.len() {
        let mut sh = c.shared.get_unchecked(s);
        for j in 0..sh.seats.len() {
            let mut x = sh.seats.get_unchecked(j);
            if x.buyer.is_none() && x.plan.reserved.as_ref() == Some(who) {
                x.plan.reserved = None;
                sh.seats.set(j, x);
            }
        }
        c.shared.set(s, sh);
    }
}

fn sold_out(c: &Campaign) -> bool {
    c.orders.iter().map(|o| o.qty).sum::<u32>() + complete_count(c) >= c.stock
}

fn owner(c: &Campaign, at: At) -> Address {
    match at {
        At::Order(i) => c.orders.get_unchecked(i).buyer,
        At::Seat(s, j) => c.shared.get_unchecked(s).seats.get_unchecked(j).buyer.unwrap(),
    }
}

/// Shared units that already count as one unit each.
fn complete_count(c: &Campaign) -> u32 {
    c.shared.iter().filter(complete).count() as u32
}

fn seat_count(c: &Campaign) -> u32 {
    c.shared.iter().map(|sh| sh.seats.len()).sum()
}

/// Units wanted by buyers who accept paying `price` (fee included). Every place
/// of a complete shared unit accepts all prices, so it always counts.
fn demand_at(c: &Campaign, price: i128) -> u32 {
    c.orders.iter().filter(|o| o.max_price >= price).map(|o| o.qty).sum::<u32>() + complete_count(c)
}

/// Cheapest tier whose minimum is met counting only buyers who accept its price.
fn clearing_price(cfg: &Config, c: &Campaign) -> Option<i128> {
    c.tiers.iter().rev().find(|t| demand_at(c, buyer_price(cfg, t.unit_price)) >= t.min_qty).map(|t| t.unit_price)
}

fn after_fee(cfg: &Config, amount: i128) -> i128 {
    amount - amount * cfg.seller_fee_bps as i128 / BPS
}

/// A whole-unit order. Together the parts are exactly what the buyer pays.
fn order_deal(cfg: &Config, price: i128, qty: u32) -> Deal {
    let supplier = after_fee(cfg, price * qty as i128);
    let cost = buyer_price(cfg, price) * qty as i128;
    Deal { cost, supplier, workshop: 0, fee: cost - supplier }
}

/// This place's part of the unit price. Rounded down; the last place of the
/// plan takes what is left, so the parts always add up to the price.
fn seat_part(sh: &Shared, j: u32, price: i128) -> i128 {
    let total: i128 = sh.seats.iter().map(|x| x.plan.weight as i128).sum();
    let part = |k: u32| price * sh.seats.get_unchecked(k).plan.weight as i128 / total;
    if j + 1 < sh.seats.len() {
        part(j)
    } else {
        price - (0..j).map(part).sum::<i128>()
    }
}

fn seat_deal(cfg: &Config, sh: &Shared, j: u32, price: i128) -> Deal {
    let (part, work) = (seat_part(sh, j, price), sh.seats.get_unchecked(j).plan.work);
    let cost = ((part + work) * (BPS + cfg.buyer_fee_bps as i128) + BPS - 1) / BPS;
    let (supplier, workshop) = (after_fee(cfg, part), after_fee(cfg, work));
    Deal { cost, supplier, workshop, fee: cost - supplier - workshop }
}

fn slot(c: &Campaign, at: At) -> Slot {
    match at {
        At::Order(i) => {
            let o = c.orders.get_unchecked(i);
            Slot { deposit: o.max_price * o.qty as i128, returned: o.returned, state: o.state }
        }
        At::Seat(s, j) => {
            let x = c.shared.get_unchecked(s).seats.get_unchecked(j);
            Slot { deposit: x.limit, returned: x.returned, state: x.state }
        }
    }
}

fn update(c: &mut Campaign, at: At, returned: i128, state: OrderState) {
    match at {
        At::Order(i) => {
            let mut o = c.orders.get_unchecked(i);
            (o.returned, o.state) = (returned, state);
            c.orders.set(i, o);
        }
        At::Seat(s, j) => {
            let mut sh = c.shared.get_unchecked(s);
            let mut x = sh.seats.get_unchecked(j);
            (x.returned, x.state) = (returned, state);
            sh.seats.set(j, x);
            c.shared.set(s, sh);
        }
    }
}

/// The deal of this position if it is part of a settled purchase. A whole-unit
/// order buys when its limit reaches the price; a place, when its unit is complete.
fn bought(cfg: &Config, c: &Campaign, at: At) -> Option<Deal> {
    let Status::Settled(p) = c.status else { return None };
    match at {
        At::Order(i) => {
            let o = c.orders.get_unchecked(i);
            (o.max_price >= buyer_price(cfg, p)).then(|| order_deal(cfg, p, o.qty))
        }
        At::Seat(s, j) => {
            let sh = c.shared.get_unchecked(s);
            complete(&sh).then(|| seat_deal(cfg, &sh, j, p))
        }
    }
}

/// True when the purchase itself must go back to the buyer.
fn undone(env: &Env, cfg: &Config, c: &Campaign, state: OrderState) -> bool {
    match state {
        OrderState::Refunded => true,
        OrderState::Paid => false,
        OrderState::Held if c.review_until == 0 => now(env) >= c.deliver_by,
        OrderState::Held => false,
        OrderState::Disputed => now(env) >= c.review_until + cfg.arbiter_secs,
    }
}

fn find(c: &Campaign, buyer: &Address) -> Result<At, Error> {
    if let Some(i) = c.orders.iter().position(|o| o.buyer == *buyer) {
        return Ok(At::Order(i as u32));
    }
    for (s, sh) in c.shared.iter().enumerate() {
        if let Some(j) = sh.seats.iter().position(|x| x.buyer.as_ref() == Some(buyer)) {
            return Ok(At::Seat(s as u32, j as u32));
        }
    }
    Err(Error::NotFound)
}

/// Every position of the purchase, orders first.
fn all(env: &Env, c: &Campaign) -> Vec<(u32, u32, u32)> {
    let mut v = Vec::new(env);
    for i in 0..c.orders.len() {
        v.push_back((0, i, 0));
    }
    for s in 0..c.shared.len() {
        for j in 0..c.shared.get_unchecked(s).seats.len() {
            if c.shared.get_unchecked(s).seats.get_unchecked(j).buyer.is_some() {
                v.push_back((1, s, j));
            }
        }
    }
    v
}

fn can_receive(env: &Env, cfg: &Config, who: &Address) -> bool {
    matches!(token::TokenClient::new(env, &cfg.token).try_balance(who), Ok(Ok(_)))
}

/// Pays the supplier and the workshop, and books the fee. The fee waits in the
/// contract, so a problem with the treasury account can never stop a payment.
/// The two are paid apart: if the workshop cannot receive, its money waits
/// for it here and the supplier is paid all the same.
fn pay(env: &Env, cfg: &Config, id: u32, c: &Campaign, supplier: i128, workshop: i128, fee: i128) {
    let fees: i128 = env.storage().instance().get(&Key::Fees).unwrap_or(0);
    env.storage().instance().set(&Key::Fees, &(fees + fee));
    if workshop > 0 {
        let w = c.workshop.clone().unwrap();
        let sent = token::TokenClient::new(env, &cfg.token).try_transfer(&env.current_contract_address(), &w, &workshop);
        if !matches!(sent, Ok(Ok(_))) {
            let key = Key::Owed(w.clone());
            let owed: i128 = env.storage().persistent().get(&key).unwrap_or(0);
            env.storage().persistent().set(&key, &(owed + workshop));
            env.storage().persistent().extend_ttl(&key, 110 * DAY, 120 * DAY);
            Owed { id, workshop: w, amount: workshop }.publish(env);
        }
    }
    if supplier > 0 {
        send(env, cfg, &c.supplier, supplier);
    }
}

fn send(env: &Env, cfg: &Config, to: &Address, amount: i128) {
    token::TokenClient::new(env, &cfg.token).transfer(&env.current_contract_address(), to, &amount);
}

#[contract]
pub struct Nestra;

#[contractimpl]
impl Nestra {
    pub fn __constructor(env: Env, config: Config) {
        let c = &config;
        if c.buyer_fee_bps > MAX_FEE_BPS || c.seller_fee_bps > MAX_FEE_BPS
            || c.review_secs < MIN_WINDOW_SECS || c.review_secs > MAX_REVIEW_SECS
            || c.arbiter_secs < MIN_WINDOW_SECS || c.arbiter_secs > MAX_ARBITER_SECS
            // Whoever decides complaints must not earn the fee of the outcome.
            || c.arbiter == c.treasury
        {
            panic_with_error!(&env, Error::BadConfig);
        }
        env.storage().instance().set(&Key::Config, c);
    }

    /// Supplier publishes an offer. Bigger tiers must be strictly cheaper.
    pub fn create(env: Env, supplier: Address, tiers: Vec<Tier>, stock: u32, max_per_buyer: u32, deadline: u64, delivery_secs: u64) -> Result<u32, Error> {
        supplier.require_auth();
        let (t0, cfg) = (now(&env), config(&env));
        if tiers.is_empty() || tiers.len() > MAX_TIERS
            || deadline <= t0 || deadline - t0 > MAX_OPEN_SECS
            || delivery_secs == 0 || delivery_secs > MAX_DELIVERY_SECS
            || max_per_buyer == 0 || max_per_buyer > stock
            || supplier == cfg.arbiter
        {
            return Err(Error::BadTerms);
        }
        let mut prev: Option<Tier> = None;
        for t in tiers.iter() {
            let ordered = prev.is_none_or(|p| t.min_qty > p.min_qty && t.unit_price < p.unit_price);
            if t.min_qty == 0 || t.unit_price <= 0 || t.unit_price > MAX_UNIT_PRICE || t.min_qty > stock || !ordered
                || t.min_qty > max_per_buyer.saturating_mul(MAX_BUYERS)
            {
                return Err(Error::BadTerms);
            }
            prev = Some(t);
        }
        // One buyer alone can never take so much that the others cannot reach the first tier.
        if stock - max_per_buyer < tiers.first_unchecked().min_qty {
            return Err(Error::BadTerms);
        }
        // Fails when the supplier's account is not ready to receive the token.
        if !can_receive(&env, &cfg, &supplier) {
            return Err(Error::SupplierCannotReceive);
        }
        let id: u32 = env.storage().instance().get(&Key::Next).unwrap_or(0);
        env.storage().instance().set(&Key::Next, &(id + 1));
        save(&env, id, &Campaign {
            supplier: supplier.clone(), tiers, stock, max_per_buyer, deadline, delivery_secs,
            status: Status::Open, deliver_by: 0, review_until: 0, orders: Vec::new(&env),
            workshop: None, shared: Vec::new(&env),
        });
        Created { id, supplier }.publish(&env);
        Ok(id)
    }

    /// Supplier chooses who cuts the shared units. Fixed once the first one is open.
    pub fn set_workshop(env: Env, id: u32, workshop: Address) -> Result<(), Error> {
        let cfg = config(&env);
        let mut c = load(&env, id)?;
        c.supplier.require_auth();
        if c.status != Status::Open || now(&env) >= c.deadline {
            return Err(Error::Closed);
        }
        if !c.shared.is_empty() || workshop == cfg.arbiter || c.orders.iter().any(|o| o.buyer == workshop) {
            return Err(Error::BadShared);
        }
        if !can_receive(&env, &cfg, &workshop) {
            return Err(Error::NoWorkshop);
        }
        c.workshop = Some(workshop.clone());
        save(&env, id, &c);
        WorkshopSet { id, workshop }.publish(&env);
        Ok(())
    }

    /// Workshop opens a shared unit: its places, each with its weight and its
    /// workshop amount. Signing it is approving the plan. Nothing changes afterwards.
    pub fn open_shared(env: Env, id: u32, seats: Vec<SeatPlan>) -> Result<u32, Error> {
        let cfg = config(&env);
        let mut c = load(&env, id)?;
        let workshop = c.workshop.clone().ok_or(Error::NoWorkshop)?;
        workshop.require_auth();
        if c.status != Status::Open || now(&env) >= c.deadline {
            return Err(Error::Closed);
        }
        if seats.len() < MIN_SEATS || seats.len() > MAX_SEATS {
            return Err(Error::BadShared);
        }
        for (j, p) in seats.iter().enumerate() {
            // A place kept for someone who can never take it would leave the unit dead.
            let taken = |a: &Address| *a == c.supplier || *a == workshop || *a == cfg.arbiter
                || seats.iter().take(j).any(|q| q.reserved.as_ref() == Some(a))
                || find(&c, a).is_ok() || kept_for(&c, a);
            if p.weight == 0 || p.work < 0 || p.work > MAX_UNIT_PRICE || p.reserved.as_ref().is_some_and(taken) {
                return Err(Error::BadShared);
            }
        }
        let open = c.shared.iter().filter(|sh| !sh.seats.is_empty() && !complete(sh)).count() as u32;
        // With no stock left a new unit could never count.
        if sold_out(&c) || c.shared.len() >= MAX_SHARED || open >= MAX_OPEN_SHARED || c.orders.len() + 2 * (seat_count(&c) + seats.len()) > MAX_PAYMENTS {
            return Err(Error::Full);
        }
        let mut list = Vec::new(&env);
        for plan in seats.iter() {
            list.push_back(Seat { plan, buyer: None, limit: 0, returned: 0, state: OrderState::Held });
        }
        // Every place must be one somebody can really pay for.
        let unit = Shared { seats: list };
        for j in 0..unit.seats.len() {
            if c.tiers.iter().any(|t| seat_deal(&cfg, &unit, j, t.unit_price).cost > MAX_UNIT_PRICE) {
                return Err(Error::BadShared);
            }
        }
        let shared = c.shared.len();
        c.shared.push_back(unit);
        save(&env, id, &c);
        SharedOpened { id, shared, seats: seats.len() }.publish(&env);
        Ok(shared)
    }

    /// Buyer takes a place and deposits `limit`, the most they accept to pay for
    /// it, fees included. It must cover the first tier, so a place can never
    /// make its shared unit fall for being short.
    pub fn take(env: Env, id: u32, shared: u32, seat: u32, buyer: Address, limit: i128) -> Result<(), Error> {
        buyer.require_auth();
        let cfg = config(&env);
        let mut c = load(&env, id)?;
        if c.status != Status::Open || now(&env) >= c.deadline {
            return Err(Error::Closed);
        }
        if buyer == c.supplier || buyer == cfg.arbiter || Some(&buyer) == c.workshop.as_ref() {
            return Err(Error::BadOrder);
        }
        if find(&c, &buyer).is_ok() {
            return Err(Error::AlreadyJoined);
        }
        // An unfinished shared unit holds no stock. Once none is left it can
        // never count, so no more deposits go into it.
        if sold_out(&c) {
            return Err(Error::Full);
        }
        free_kept(&mut c, &buyer);
        let mut sh = c.shared.get(shared).ok_or(Error::NotFound)?;
        let mut x = sh.seats.get(seat).ok_or(Error::NotFound)?;
        if x.buyer.is_some() || x.plan.reserved.as_ref().is_some_and(|r| *r != buyer) {
            return Err(Error::SeatTaken);
        }
        // Checked against every tier: the last place of a plan takes the rounding
        // rest, so by a few stroops it can cost more at a cheaper tier.
        let need = c.tiers.iter().map(|t| seat_deal(&cfg, &sh, seat, t.unit_price).cost).max().unwrap_or(0);
        if limit > MAX_UNIT_PRICE || limit < need {
            return Err(Error::LimitTooLow);
        }
        (x.buyer, x.limit) = (Some(buyer.clone()), limit);
        sh.seats.set(seat, x);
        let done = complete(&sh);
        c.shared.set(shared, sh);
        save(&env, id, &c);
        token::TokenClient::new(&env, &cfg.token).transfer(&buyer, &env.current_contract_address(), &limit);
        SeatTaken { id, shared, seat, buyer, deposit: limit, complete: done }.publish(&env);
        Ok(())
    }

    /// Workshop withdraws a shared unit nobody deposited in yet, for example
    /// one opened with a mistake. Its number is not used again.
    pub fn drop_shared(env: Env, id: u32, shared: u32) -> Result<(), Error> {
        let mut c = load(&env, id)?;
        c.workshop.clone().ok_or(Error::NoWorkshop)?.require_auth();
        if c.status != Status::Open {
            return Err(Error::Closed);
        }
        let sh = c.shared.get(shared).ok_or(Error::NotFound)?;
        if sh.seats.is_empty() || sh.seats.iter().any(|x| x.buyer.is_some()) {
            return Err(Error::WrongState);
        }
        c.shared.set(shared, Shared { seats: Vec::new(&env) });
        save(&env, id, &c);
        SharedDropped { id, shared }.publish(&env);
        Ok(())
    }

    /// Buyer commits `qty` units and deposits their own limit (`qty * max_price`, fee included).
    pub fn join(env: Env, id: u32, buyer: Address, qty: u32, max_price: i128) -> Result<(), Error> {
        buyer.require_auth();
        let cfg = config(&env);
        let mut c = load(&env, id)?;
        if c.status != Status::Open || now(&env) >= c.deadline {
            return Err(Error::Closed);
        }
        if qty == 0 || qty > c.max_per_buyer || buyer == c.supplier || buyer == cfg.arbiter || Some(&buyer) == c.workshop.as_ref() {
            return Err(Error::BadOrder);
        }
        // An order that can never buy would only take stock away from real buyers.
        if max_price < buyer_price(&cfg, c.tiers.last_unchecked().unit_price) {
            return Err(Error::LimitTooLow);
        }
        if find(&c, &buyer).is_ok() {
            return Err(Error::AlreadyJoined);
        }
        free_kept(&mut c, &buyer);
        let taken: u32 = c.orders.iter().map(|o| o.qty).sum::<u32>() + complete_count(&c);
        if c.orders.len() >= MAX_BUYERS || qty > c.stock - taken || c.orders.len() + 1 + 2 * seat_count(&c) > MAX_PAYMENTS {
            return Err(Error::Full);
        }
        let deposit = max_price.checked_mul(qty as i128).ok_or(Error::BadOrder)?;
        c.orders.push_back(Order { buyer: buyer.clone(), qty, max_price, returned: 0, state: OrderState::Held });
        save(&env, id, &c);
        token::TokenClient::new(&env, &cfg.token).transfer(&buyer, &env.current_contract_address(), &deposit);
        Joined { id, buyer, qty, deposit }.publish(&env);
        Ok(())
    }

    /// Final price per unit for the buyer, fee included, if the campaign closed right now.
    pub fn quote(env: Env, id: u32) -> Result<Option<i128>, Error> {
        let cfg = config(&env);
        Ok(clearing_price(&cfg, &load(&env, id)?).map(|p| buyer_price(&cfg, p)))
    }

    /// After the deadline, or once the stock is sold out, anyone can close it.
    /// The purchase money stays here until delivery.
    pub fn settle(env: Env, id: u32) -> Result<Status, Error> {
        let mut c = load(&env, id)?;
        if c.status != Status::Open {
            return Err(Error::Closed);
        }
        // With no stock left nobody else can come in and the price cannot
        // change any more, so it may close before the date.
        if now(&env) < c.deadline && !sold_out(&c) {
            return Err(Error::TooEarly);
        }
        c.status = clearing_price(&config(&env), &c).map_or(Status::Failed, Status::Settled);
        // Counted from the deadline, not from this call: closing late must not
        // give the supplier extra time while the buyers' money waits, and
        // closing early must not take away the time the supplier published.
        c.deliver_by = c.deadline + c.delivery_secs;
        save(&env, id, &c);
        Closed { id, price: if let Status::Settled(p) = c.status { p } else { 0 } }.publish(&env);
        Ok(c.status)
    }

    /// Supplier says the goods are ready. Starts the time to report problems.
    pub fn deliver(env: Env, id: u32) -> Result<(), Error> {
        let mut c = load(&env, id)?;
        c.supplier.require_auth();
        if !matches!(c.status, Status::Settled(_)) || c.review_until != 0 {
            return Err(Error::WrongState);
        }
        if now(&env) >= c.deliver_by {
            return Err(Error::TooLate);
        }
        // Never before the published date: after an early close, the time to
        // report a problem must not run out when nobody expects it yet.
        c.review_until = now(&env).max(c.deadline) + config(&env).review_secs;
        save(&env, id, &c);
        Ready { id, review_until: c.review_until }.publish(&env);
        Ok(())
    }

    /// "I got it": pays the supplier for this buyer's units. Also withdraws a
    /// complaint. Only after the supplier marked the goods as ready.
    pub fn confirm(env: Env, id: u32, buyer: Address) -> Result<(), Error> {
        buyer.require_auth();
        Self::close_order(&env, id, &buyer, true, &[OrderState::Held, OrderState::Disputed])
    }

    /// Buyer reports a problem after delivery. Only this buyer's money is frozen.
    pub fn dispute(env: Env, id: u32, buyer: Address) -> Result<(), Error> {
        buyer.require_auth();
        let cfg = config(&env);
        let mut c = load(&env, id)?;
        let at = find(&c, &buyer)?;
        let sl = slot(&c, at);
        if bought(&cfg, &c, at).is_none() || c.review_until == 0 || sl.state != OrderState::Held {
            return Err(Error::WrongState);
        }
        if now(&env) >= c.review_until {
            return Err(Error::TooLate);
        }
        update(&mut c, at, sl.returned, OrderState::Disputed);
        save(&env, id, &c);
        Disputed { id, buyer }.publish(&env);
        Ok(())
    }

    /// Arbiter decides one complaint: pay the supplier, or give the money back to the buyer.
    pub fn resolve(env: Env, id: u32, buyer: Address, pay_supplier: bool) -> Result<(), Error> {
        let cfg = config(&env);
        cfg.arbiter.require_auth();
        let c = load(&env, id)?;
        if now(&env) >= c.review_until + cfg.arbiter_secs {
            return Err(Error::TooLate);
        }
        Self::close_order(&env, id, &buyer, pay_supplier, &[OrderState::Disputed])
    }

    /// Once the time to report problems is over, anyone can pay the supplier for
    /// every buyer who neither confirmed nor complained.
    pub fn release(env: Env, id: u32) -> Result<i128, Error> {
        let cfg = config(&env);
        let mut c = load(&env, id)?;
        if c.review_until == 0 {
            return Err(Error::WrongState);
        }
        if now(&env) < c.review_until {
            return Err(Error::TooEarly);
        }
        let (mut amount, mut work, mut fee, mut paid) = (0, 0, 0, 0u32);
        for (kind, a, b) in all(&env, &c).iter() {
            let at = if kind == 0 { At::Order(a) } else { At::Seat(a, b) };
            let sl = slot(&c, at);
            if let (OrderState::Held, Some(d)) = (sl.state, bought(&cfg, &c, at)) {
                amount += d.supplier;
                work += d.workshop;
                fee += d.fee;
                paid += 1;
                update(&mut c, at, sl.returned, OrderState::Paid);
                Paid { id, buyer: owner(&c, at), supplier: d.supplier, workshop: d.workshop, fee: d.fee }.publish(&env);
            }
        }
        // Counted by positions, not by the supplier's money: a place can owe
        // the workshop alone.
        if paid == 0 {
            return Err(Error::NothingToClaim);
        }
        save(&env, id, &c);
        pay(&env, &cfg, id, &c, amount, work, fee);
        Ok(amount)
    }

    /// Sends the buyer everything that is theirs right now: what they did not
    /// spend, or all of it if the purchase failed, was not delivered in time or
    /// was undone. Each buyer claims alone, so one broken account can never
    /// block the others. Anyone may call it; the money only goes to the buyer.
    pub fn claim(env: Env, id: u32, buyer: Address) -> Result<i128, Error> {
        let cfg = config(&env);
        let mut c = load(&env, id)?;
        if c.status == Status::Open {
            return Err(Error::NotSettled);
        }
        let at = find(&c, &buyer)?;
        let mut sl = slot(&c, at);
        let (mut kept, mut late) = (0, false);
        if let Some(d) = bought(&cfg, &c, at) {
            if sl.state == OrderState::Held && c.review_until != 0 && now(&env) >= c.review_until + UNPAID_SECS {
                // Forgetting to call `release` must not turn into free goods.
                late = Self::pay_late(&env, &cfg, id, &mut c, at, &d);
                sl.state = if late { OrderState::Paid } else { OrderState::Refunded };
            }
            if undone(&env, &cfg, &c, sl.state) {
                sl.state = OrderState::Refunded;
            } else {
                kept = d.cost;
            }
        }
        let back = sl.deposit - kept - sl.returned;
        if back == 0 && late {
            return Ok(0);
        }
        if back <= 0 {
            return Err(Error::NothingToClaim);
        }
        update(&mut c, at, sl.returned + back, sl.state);
        save(&env, id, &c);
        send(&env, &cfg, &buyer, back);
        Returned { id, buyer, amount: back }.publish(&env);
        Ok(back)
    }

    /// Sends the earned fees to NESTRA's treasury. Anyone may call it.
    pub fn collect_fees(env: Env) -> Result<i128, Error> {
        let cfg = config(&env);
        let fees: i128 = env.storage().instance().get(&Key::Fees).unwrap_or(0);
        if fees == 0 {
            return Err(Error::NothingToClaim);
        }
        env.storage().instance().set(&Key::Fees, &0i128);
        env.storage().instance().extend_ttl(110 * DAY, 120 * DAY);
        send(&env, &cfg, &cfg.treasury, fees);
        Collected { to: cfg.treasury, amount: fees }.publish(&env);
        Ok(fees)
    }

    /// Sends a workshop the money it could not receive when it was paid. Anyone may call it.
    pub fn collect_owed(env: Env, workshop: Address) -> Result<i128, Error> {
        let key = Key::Owed(workshop.clone());
        let owed: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        if owed == 0 {
            return Err(Error::NothingToClaim);
        }
        env.storage().persistent().remove(&key);
        env.storage().instance().extend_ttl(110 * DAY, 120 * DAY);
        send(&env, &config(&env), &workshop, owed);
        Collected { to: workshop, amount: owed }.publish(&env);
        Ok(owed)
    }

    pub fn get(env: Env, id: u32) -> Result<Campaign, Error> {
        load(&env, id)
    }

    pub fn get_config(env: Env) -> Config {
        config(&env)
    }

    /// Checks a shared-sheet cutting plan. Sizes in millimetres.
    pub fn check_layout(_env: Env, width: u32, height: u32, gap: u32, pieces: Vec<Piece>, plan: Vec<Placement>) -> Result<(), Error> {
        sheet::check(width, height, gap, &pieces, &plan)
    }
}

impl Nestra {
    /// Pays an order nobody confirmed or complained about. False, with nothing
    /// changed, if the supplier cannot receive.
    fn pay_late(env: &Env, cfg: &Config, id: u32, c: &mut Campaign, at: At, d: &Deal) -> bool {
        let sl = slot(c, at);
        update(c, at, sl.returned, OrderState::Paid);
        save(env, id, c);
        let sent = token::TokenClient::new(env, &cfg.token).try_transfer(&env.current_contract_address(), &c.supplier, &d.supplier);
        if !matches!(sent, Ok(Ok(_))) {
            update(c, at, sl.returned, sl.state);
            save(env, id, c);
            return false;
        }
        Paid { id, buyer: owner(c, at), supplier: d.supplier, workshop: d.workshop, fee: d.fee }.publish(env);
        pay(env, cfg, id, c, 0, d.workshop, d.fee);
        true
    }

    /// Ends one order if it is in one of the `from` states.
    fn close_order(env: &Env, id: u32, buyer: &Address, pay_supplier: bool, from: &[OrderState]) -> Result<(), Error> {
        let cfg = config(env);
        let mut c = load(env, id)?;
        let at = find(&c, buyer)?;
        let sl = slot(&c, at);
        let d = bought(&cfg, &c, at).ok_or(Error::WrongState)?;
        // Nothing is paid before the supplier says the goods are ready.
        if c.review_until == 0 || !from.contains(&sl.state) {
            return Err(Error::WrongState);
        }
        update(&mut c, at, sl.returned, if pay_supplier { OrderState::Paid } else { OrderState::Refunded });
        save(env, id, &c);
        if pay_supplier {
            Paid { id, buyer: buyer.clone(), supplier: d.supplier, workshop: d.workshop, fee: d.fee }.publish(env);
            pay(env, &cfg, id, &c, d.supplier, d.workshop, d.fee);
        } else {
            Undone { id, buyer: buyer.clone() }.publish(env);
        }
        Ok(())
    }
}

#[cfg(test)]
mod test;
