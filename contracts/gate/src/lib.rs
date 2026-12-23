#![no_std]
//! The door for orders paid with x402. It tells the address of the mailbox of
//! an order before that mailbox exists, and creates it once the money is there.
//! It never holds money, has no owner, and its settings never change.
use soroban_sdk::{contract, contractclient, contractimpl, contracttype, symbol_short, xdr::ToXdr, Address, BytesN, ContractExecutable, Env, Symbol};

const DAY: u32 = 17_280;
const SETUP: Symbol = symbol_short!("setup");

/// The same as in the mailbox, where each field is explained.
#[contracttype]
#[derive(Clone)]
pub struct Order { pub purchase: u32, pub shared: u32, pub seat: u32, pub limit: i128, pub owner: Address, pub refund: Address }
#[contracttype]
#[derive(Clone)]
pub struct Setup { pub nestra: Address, pub token: Address, pub mailbox: BytesN<32> }

#[contractclient(name = "MailboxClient")]
pub trait MailboxCalls {
    fn enter(env: Env) -> bool;
}

#[contract]
pub struct Gate;

fn setup(env: &Env) -> Setup {
    env.storage().instance().extend_ttl(110 * DAY, 120 * DAY);
    env.storage().instance().get(&SETUP).unwrap()
}
fn salt(env: &Env, order: &Order) -> BytesN<32> {
    env.crypto().sha256(&order.clone().to_xdr(env)).to_bytes()
}

#[contractimpl]
impl Gate {
    /// `mailbox` is the uploaded code of the mailboxes.
    pub fn __constructor(env: Env, nestra: Address, token: Address, mailbox: BytesN<32>) {
        env.storage().instance().set(&SETUP, &Setup { nestra, token, mailbox });
    }

    /// Where to pay for this order. The mailbox does not need to exist yet.
    pub fn address_of(env: Env, order: Order) -> Address {
        env.deployer().with_current_contract(salt(&env, &order)).deployed_address()
    }

    /// Opens the mailbox, if it is not open, and uses what arrived. True if the
    /// order is in the purchase. Anyone may call it, as many times as they want.
    pub fn enter(env: Env, order: Order) -> bool {
        let s = setup(&env);
        let deployer = env.deployer().with_current_contract(salt(&env, &order));
        let mut mailbox = deployer.deployed_address();
        if mailbox.executable().is_none() {
            mailbox = deployer.deploy_contract(ContractExecutable::Wasm(s.mailbox), (s.nestra, s.token, order));
        }
        MailboxClient::new(&env, &mailbox).enter()
    }

    pub fn get_setup(env: Env) -> Setup {
        setup(&env)
    }
}

#[cfg(test)]
mod test;
