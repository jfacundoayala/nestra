#![no_std]
//! A permission with a limit for someone's AI agent.
//!
//! The person signs once: this agent, in this shop, up to this much, until this
//! date. The agent then buys spots in NESTRA for them without asking again.
//!
//! The money never goes through the agent. The person's USDC allowance is given
//! to this contract, which only knows one thing to do with it: pay an order that
//! belongs to the person and whose change goes back to the person. Stellar keeps
//! the count and the date, because the allowance is the token's own.
//!
//! The shop matters because anyone can sell in NESTRA: without it, an agent could
//! open a shop, sell to its own person and be paid for something never delivered.
//! This contract never holds money, has no owner, and its settings never change.
use soroban_sdk::{
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype, panic_with_error, symbol_short, token::TokenClient, Address, BytesN, Env, Map, Symbol, TryFromVal, Val, Vec,
};

const DAY: u32 = 17_280;
const SETUP: Symbol = symbol_short!("setup");
/// How many of a person's orders `get_orders` remembers.
const REMEMBERED: u32 = 20;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// The person gave no permission, took it back, or its date passed.
    NoPermit = 301,
    /// The order can cost more than what is left of the limit.
    OverLimit = 302,
    /// The purchase did not take the order, usually because the spot is gone.
    NotIn = 303,
    /// This same order is in the purchase already.
    AlreadyIn = 304,
    /// A limit of nothing, or a date that passed.
    BadPermit = 305,
    /// That purchase is from a shop the person did not choose.
    OtherShop = 306,
}

/// What the person allowed. How much is left is in the token: see `left`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Permit {
    pub agent: Address,
    /// The only one it can buy from.
    pub shop: Address,
    pub limit: i128,
    /// The last ledger in which the agent can buy. There is one every 5 seconds.
    pub until: u32,
}

/// The same as in the mailbox, where each field is explained.
#[contracttype]
#[derive(Clone)]
pub struct Order { pub purchase: u32, pub shared: u32, pub seat: u32, pub limit: i128, pub owner: Address, pub refund: Address }
/// The settings of the gate.
#[contracttype]
#[derive(Clone)]
pub struct GateSetup { pub nestra: Address, pub token: Address, pub mailbox: BytesN<32> }
#[contracttype]
#[derive(Clone)]
pub struct Setup { pub gate: Address, pub token: Address, pub nestra: Address }
#[contracttype]
enum Key { Permit(Address), Orders(Address) }

#[contractclient(name = "GateClient")]
pub trait GateCalls {
    fn address_of(env: Env, order: Order) -> Address;
    fn enter(env: Env, order: Order) -> bool;
    fn get_setup(env: Env) -> GateSetup;
}
#[contractclient(name = "NestraClient")]
pub trait NestraCalls {
    /// The whole purchase. Here only one of its fields matters.
    fn get(env: Env, id: u32) -> Map<Symbol, Val>;
}
#[contractclient(name = "MailboxClient")]
pub trait MailboxCalls {
    fn is_in(env: Env) -> bool;
}

#[contractevent]
pub struct Allowed { #[topic] pub owner: Address, #[topic] pub agent: Address, pub shop: Address, pub limit: i128, pub until: u32 }
/// The agent took a spot for the person. `limit` is what left their account.
#[contractevent]
pub struct Bought { #[topic] pub owner: Address, #[topic] pub agent: Address, pub purchase: u32, pub limit: i128, pub mailbox: Address }
#[contractevent]
pub struct Stopped { #[topic] pub owner: Address }

#[contract]
pub struct PermitContract;

fn setup(env: &Env) -> Setup {
    env.storage().instance().extend_ttl(110 * DAY, 120 * DAY);
    env.storage().instance().get(&SETUP).unwrap()
}

/// Who sells in a purchase, if it exists.
fn shop_of(env: &Env, nestra: &Address, purchase: u32) -> Option<Address> {
    let Ok(Ok(found)) = NestraClient::new(env, nestra).try_get(&purchase) else { return None };
    Address::try_from_val(env, &found.get(Symbol::new(env, "supplier"))?).ok()
}

#[contractimpl]
impl PermitContract {
    /// `gate` says which token is used and opens the mailboxes.
    pub fn __constructor(env: Env, gate: Address) {
        let GateSetup { nestra, token, .. } = GateClient::new(&env, &gate).get_setup();
        env.storage().instance().set(&SETUP, &Setup { gate, token, nestra });
    }

    /// Lets `agent` spend up to `limit` of `owner` in what `shop` sells in NESTRA,
    /// until the ledger `until`. There is one permission per person: a new one
    /// replaces it whole.
    pub fn allow(env: Env, owner: Address, agent: Address, shop: Address, limit: i128, until: u32) {
        owner.require_auth();
        let now = env.ledger().sequence();
        if limit <= 0 || until < now {
            panic_with_error!(&env, Error::BadPermit);
        }
        let (saved, key) = (env.storage().temporary(), Key::Permit(owner.clone()));
        saved.set(&key, &Permit { agent: agent.clone(), shop: shop.clone(), limit, until });
        saved.extend_ttl(&key, until - now, until - now);
        TokenClient::new(&env, &setup(&env).token).approve(&owner, &env.current_contract_address(), &limit, &until);
        Allowed { owner, agent, shop, limit, until }.publish(&env);
    }

    /// Takes the permission back. What the agent bought before stays bought.
    pub fn stop(env: Env, owner: Address) {
        owner.require_auth();
        env.storage().temporary().remove(&Key::Permit(owner.clone()));
        TokenClient::new(&env, &setup(&env).token).approve(&owner, &env.current_contract_address(), &0, &0);
        Stopped { owner }.publish(&env);
    }

    /// The agent takes a spot for `owner`. `limit` is the most it can cost, fees
    /// included, and all of it counts against the permission, although what is
    /// not spent goes back to the person. Either the spot is theirs at the end
    /// or nothing moved. Returns the mailbox: the person confirms or complains there.
    pub fn buy(env: Env, owner: Address, purchase: u32, shared: u32, seat: u32, limit: i128) -> Address {
        let Some(Permit { agent, shop, .. }) = Self::get_permit(env.clone(), owner.clone()) else { panic_with_error!(&env, Error::NoPermit) };
        agent.require_auth();
        let s = setup(&env);
        let gate = GateClient::new(&env, &s.gate);
        // The agent does not choose these two: whose it is and where the change goes.
        let order = Order { purchase, shared, seat, limit, owner: owner.clone(), refund: owner.clone() };
        let mailbox = gate.address_of(&order);
        // Asked first, so an agent that repeats an order learns that it is in, and
        // not that it cannot afford it. Paying again would only use up the limit.
        if mailbox.executable().is_some() && MailboxClient::new(&env, &mailbox).is_in() {
            panic_with_error!(&env, Error::AlreadyIn);
        }
        match shop_of(&env, &s.nestra, purchase) {
            None => panic_with_error!(&env, Error::NotIn),
            Some(seller) if seller != shop => panic_with_error!(&env, Error::OtherShop),
            _ => {}
        }
        if limit > Self::left(env.clone(), owner.clone()) {
            panic_with_error!(&env, Error::OverLimit);
        }
        TokenClient::new(&env, &s.token).transfer_from(&env.current_contract_address(), &owner, &mailbox, &limit);
        if !gate.enter(&order) {
            panic_with_error!(&env, Error::NotIn);
        }
        // So the person finds it even if the agent never tells them.
        let (saved, key) = (env.storage().persistent(), Key::Orders(owner.clone()));
        let mut orders: Vec<Address> = saved.get(&key).unwrap_or(Vec::new(&env));
        if orders.len() == REMEMBERED {
            orders.pop_front();
        }
        orders.push_back(mailbox.clone());
        saved.set(&key, &orders);
        saved.extend_ttl(&key, 110 * DAY, 120 * DAY);
        Bought { owner, agent, purchase, limit, mailbox: mailbox.clone() }.publish(&env);
        mailbox
    }

    /// The permission of a person, while it lasts.
    pub fn get_permit(env: Env, owner: Address) -> Option<Permit> {
        let permit: Option<Permit> = env.storage().temporary().get(&Key::Permit(owner));
        permit.filter(|p| p.until >= env.ledger().sequence())
    }

    /// What the agent can still spend, as the token counts it.
    pub fn left(env: Env, owner: Address) -> i128 {
        TokenClient::new(&env, &setup(&env).token).allowance(&owner, &env.current_contract_address())
    }

    /// The mailboxes of what agents bought for a person with a limit, the newest
    /// last. It keeps the last 20, also after the permission ends.
    pub fn get_orders(env: Env, owner: Address) -> Vec<Address> {
        env.storage().persistent().get(&Key::Orders(owner)).unwrap_or(Vec::new(&env))
    }

    pub fn get_setup(env: Env) -> Setup {
        setup(&env)
    }
}

#[cfg(test)]
mod test;
