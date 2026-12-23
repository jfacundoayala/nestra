#![no_std]
//! A mailbox for one order paid with x402, usually by someone's AI agent.
//!
//! x402 only knows how to send USDC to an address. So each order has an address
//! of its own, this contract, and the mailbox itself is the buyer in NESTRA.
//! Its address comes from the order: changing any detail gives another address.
//! Nobody has to trust the agent or our server: what counts is what arrived.
//!
//! The money has two ways out only: the purchase, or `refund`.
use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype, panic_with_error, symbol_short, token::TokenClient, vec,
    xdr::ScErrorType, Address, Env, IntoVal, Symbol,
};

const DAY: u32 = 17_280;
const SETUP: Symbol = symbol_short!("setup");
const IN: Symbol = symbol_short!("in");

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// NESTRA did not answer. Nothing moved, and it can be tried again.
    NoAnswer = 201,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Order {
    pub purchase: u32,
    pub shared: u32,
    pub seat: u32,
    /// The most this order can cost, fees included. It is what has to arrive.
    pub limit: i128,
    /// Who picks the goods up: only they can confirm or complain.
    pub owner: Address,
    /// Where everything that is not spent goes back to.
    pub refund: Address,
}

#[contracttype]
#[derive(Clone)]
pub struct Setup { pub nestra: Address, pub token: Address, pub order: Order }

#[contractclient(name = "NestraClient")]
pub trait NestraCalls {
    fn take(env: Env, id: u32, shared: u32, seat: u32, buyer: Address, limit: i128);
    fn confirm(env: Env, id: u32, buyer: Address);
    fn dispute(env: Env, id: u32, buyer: Address);
    fn claim(env: Env, id: u32, buyer: Address) -> i128;
}

/// The payment arrived and the spot is taken.
#[contractevent]
pub struct Entered { #[topic] pub owner: Address, pub purchase: u32, pub limit: i128 }
/// Money that went back to `refund`.
#[contractevent]
pub struct Returned { #[topic] pub refund: Address, pub purchase: u32, pub amount: i128 }

#[contract]
pub struct Mailbox;

fn setup(env: &Env) -> Setup {
    env.storage().instance().extend_ttl(110 * DAY, 120 * DAY);
    env.storage().instance().get(&SETUP).unwrap()
}

/// Sends back whatever is in the mailbox and says how much.
fn give_back(env: &Env, s: &Setup) -> i128 {
    let (here, token) = (env.current_contract_address(), TokenClient::new(env, &s.token));
    let amount = token.balance(&here);
    // If `refund` cannot receive now, the money waits here for another try. It
    // must not undo the order: anyone could send a cent just to block it.
    if amount == 0 || !matches!(token.try_transfer(&here, &s.order.refund, &amount), Ok(Ok(_))) {
        return 0;
    }
    Returned { refund: s.order.refund.clone(), purchase: s.order.purchase, amount }.publish(env);
    amount
}

#[contractimpl]
impl Mailbox {
    pub fn __constructor(env: Env, nestra: Address, token: Address, order: Order) {
        env.storage().instance().set(&SETUP, &Setup { nestra, token, order });
        env.storage().instance().set(&IN, &false);
    }

    /// Uses the money that arrived. If it is enough and the spot is still
    /// free, the spot is taken. Everything else goes back, also a second
    /// payment. True if the order is in. Anyone may call it.
    pub fn enter(env: Env) -> bool {
        let s = setup(&env);
        let here = env.current_contract_address();
        let mut entered: bool = env.storage().instance().get(&IN).unwrap();
        if !entered && TokenClient::new(&env, &s.token).balance(&here) >= s.order.limit {
            let o = &s.order;
            env.authorize_as_current_contract(vec![&env, InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext { contract: s.token.clone(), fn_name: symbol_short!("transfer"), args: (here.clone(), s.nestra.clone(), o.limit).into_val(&env) },
                sub_invocations: vec![&env],
            })]);
            entered = match NestraClient::new(&env, &s.nestra).try_take(&o.purchase, &o.shared, &o.seat, &here, &o.limit) {
                Ok(Ok(())) => true,
                // NESTRA said no: the spot is gone, the time is over…
                Err(Ok(e)) if e.is_type(ScErrorType::Contract) => false,
                // NESTRA could not even answer, for example because this call
                // comes from inside another one of its own. That is no reason to
                // send a good payment back: undo everything and let them try again.
                _ => panic_with_error!(&env, Error::NoAnswer),
            };
            if entered {
                env.storage().instance().set(&IN, &true);
                Entered { owner: o.owner.clone(), purchase: o.purchase, limit: o.limit }.publish(&env);
            }
        }
        give_back(&env, &s);
        entered
    }

    /// Takes out of NESTRA what was not spent, or everything if the purchase
    /// failed, and sends it to `refund`. Anyone may call it.
    pub fn collect(env: Env) -> i128 {
        // Before that, money that just arrived is for `enter`: nobody should be
        // able to send it back ahead of time.
        if !Self::is_in(env.clone()) {
            return 0;
        }
        let s = setup(&env);
        // An error only means there is nothing to take out now.
        let _ = NestraClient::new(&env, &s.nestra).try_claim(&s.order.purchase, &env.current_contract_address());
        give_back(&env, &s)
    }

    /// "I picked it up": pays the shop and the workshop.
    pub fn confirm(env: Env) {
        let s = setup(&env);
        s.order.owner.require_auth();
        NestraClient::new(&env, &s.nestra).confirm(&s.order.purchase, &env.current_contract_address());
    }

    /// Reports a problem with the goods.
    pub fn dispute(env: Env) {
        let s = setup(&env);
        s.order.owner.require_auth();
        NestraClient::new(&env, &s.nestra).dispute(&s.order.purchase, &env.current_contract_address());
    }

    pub fn get_order(env: Env) -> Order {
        setup(&env).order
    }
    /// The order is in the purchase.
    pub fn is_in(env: Env) -> bool {
        env.storage().instance().get(&IN).unwrap()
    }
}
