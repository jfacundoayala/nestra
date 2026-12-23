#![no_std]
//! One automatic person of the NESTRA demo (Sarah, Mike, the sign shop...).
//! It does only what the demo contract that created it says. Test money only.
use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractimpl, symbol_short, vec, Address, Env, IntoVal, Symbol, Val, Vec,
};

const DAY: u32 = 17_280;
const BOSS: Symbol = symbol_short!("boss");

#[contract]
pub struct Person;

#[contractimpl]
impl Person {
    pub fn __constructor(env: Env, boss: Address) {
        env.storage().instance().set(&BOSS, &boss);
    }

    /// Calls `function` of `contract` as this person. With `pays`, that call may
    /// also take exactly that amount of that token from them, once.
    pub fn act(env: Env, contract: Address, function: Symbol, args: Vec<Val>, pays: Option<(Address, i128)>) -> Val {
        let boss: Address = env.storage().instance().get(&BOSS).unwrap();
        boss.require_auth();
        env.storage().instance().extend_ttl(110 * DAY, 120 * DAY);
        if let Some((token, amount)) = pays {
            env.authorize_as_current_contract(vec![&env, InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: token,
                    fn_name: symbol_short!("transfer"),
                    args: (env.current_contract_address(), contract.clone(), amount).into_val(&env),
                },
                sub_invocations: vec![&env],
            })]);
        }
        env.invoke_contract(&contract, &function, args)
    }
}
