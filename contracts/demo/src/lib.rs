#![no_std]
//! The stage of the NESTRA demo. It plays everyone except the visitor, who is
//! Emily, and sets up a new purchase for each visit in a single transaction.
//!
//! It has no privilege in the NESTRA contract: there it is one more shop. The
//! numbers are the official example (docs/project.md, section 4).
//! Only for the test network: anyone may call it and it gives test USDC away.
//! The USDC comes out of this contract's own balance, and anyone can add more.
// Prices are written in cents: 19_80 is 19.80.
#![allow(clippy::mistyped_literal_suffixes, clippy::inconsistent_digit_grouping)]
use soroban_sdk::{
    contract, contractclient, contractevent, contractimpl, contracttype, symbol_short, token::{StellarAssetClient, TokenClient}, vec, Address, BytesN, ContractExecutable, Env, Executable, IntoVal,
    Symbol, Val, Vec,
};

const DAY: u32 = 17_280;
const DAY_SECS: u64 = 86_400;
const CENT: i128 = 100_000;
/// What Emily puts in, and the money each visitor gets.
pub const EMILY_DEPOSIT: i128 = 20_00 * CENT;
const SARAH_DEPOSIT: i128 = 58_00 * CENT;
const MIKE_DEPOSIT: i128 = 32_00 * CENT;
/// Most the two whole-sheet buyers accept per sheet: the first tier, 42 + 4 %.
const SHEET_LIMIT: i128 = 43_68 * CENT;
/// Deadlines for the scenes about something going wrong, so nobody waits.
const SHORT: u64 = 5;

/// Order of the cast in storage.
const WORKSHOP: u32 = 0;
const SARAH: u32 = 1;
const MIKE: u32 = 2;
const SIGN_SHOP: u32 = 3;
const MAKER: u32 = 4;
const CAST: u32 = 5;

/// The parts of the NESTRA contract used here.
#[contracttype]
#[derive(Clone)]
pub struct Tier { pub min_qty: u32, pub unit_price: i128 }
#[contracttype]
#[derive(Clone)]
pub struct SeatPlan { pub reserved: Option<Address>, pub weight: u32, pub work: i128 }
#[contractclient(name = "NestraClient")]
pub trait NestraCalls {
    fn create(env: Env, supplier: Address, tiers: Vec<Tier>, stock: u32, max_per_buyer: u32, deadline: u64, delivery_secs: u64) -> u32;
    fn set_workshop(env: Env, id: u32, workshop: Address);
    fn settle(env: Env, id: u32) -> Val;
    fn deliver(env: Env, id: u32);
    fn claim(env: Env, id: u32, buyer: Address) -> i128;
}
#[contractclient(name = "PersonClient")]
pub trait PersonCalls {
    fn act(env: Env, contract: Address, function: Symbol, args: Vec<Val>, pays: Option<(Address, i128)>) -> Val;
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum Scene {
    /// One place is left, and it is Emily's size.
    LastSpot,
    /// Emily is in and the purchase closed, but the shop never delivers.
    NoDelivery,
    /// Nobody takes the last place and the time runs out.
    NobodyCame,
}

#[contracttype]
#[derive(Clone)]
pub struct Stage {
    pub nestra: Address,
    pub token: Address,
    pub cast: Vec<Address>,
}
const STAGE: Symbol = symbol_short!("stage");

#[contractevent]
pub struct Prepared { #[topic] pub visitor: Address, pub id: u32, pub scene: Scene }

fn stage(env: &Env) -> Stage {
    env.storage().instance().extend_ttl(110 * DAY, 120 * DAY);
    env.storage().instance().get(&STAGE).unwrap()
}

impl Stage {
    fn person(&self, who: u32) -> Address {
        self.cast.get_unchecked(who)
    }
    fn give(&self, env: &Env, to: &Address, amount: i128) {
        TokenClient::new(env, &self.token).transfer(&env.current_contract_address(), to, &amount);
    }
    fn act(&self, env: &Env, who: u32, function: Symbol, args: Vec<Val>, pays: i128) {
        if pays > 0 {
            self.give(env, &self.person(who), pays);
        }
        let pays = (pays > 0).then(|| (self.token.clone(), pays));
        PersonClient::new(env, &self.person(who)).act(&self.nestra, &function, &args, &pays);
    }
    fn take(&self, env: &Env, id: u32, who: u32, seat: u32, limit: i128) {
        self.act(env, who, symbol_short!("take"), (id, 0u32, seat, self.person(who), limit).into_val(env), limit);
    }
    fn join(&self, env: &Env, id: u32, who: u32) {
        self.act(env, who, symbol_short!("join"), (id, self.person(who), 2u32, SHEET_LIMIT).into_val(env), 2 * SHEET_LIMIT);
    }
}

#[contract]
pub struct Demo;

#[contractimpl]
impl Demo {
    /// `person` is the uploaded code of the automatic people. Afterwards this
    /// contract needs USDC: each visit uses 284.72.
    pub fn __constructor(env: Env, nestra: Address, token: Address, person: BytesN<32>) {
        let mut cast = Vec::new(&env);
        for who in 0..CAST {
            let salt = BytesN::from_array(&env, &[who as u8; 32]);
            cast.push_back(env.deployer().with_current_contract(salt).deploy_contract(ContractExecutable::Wasm(person.clone()), (env.current_contract_address(),)));
        }
        env.storage().instance().set(&STAGE, &Stage { nestra, token, cast });
    }

    /// Gives the visitor 20 USDC and sets up their own purchase.
    pub fn prepare(env: Env, visitor: Address, scene: Scene) -> u32 {
        // An account made with a fingerprint only receives money here, so it
        // is not asked to sign. It signs what matters: its own deposit.
        if scene != Scene::LastSpot || visitor.executable() == Some(Executable::Account) {
            visitor.require_auth();
        }
        let s = stage(&env);
        let nestra = NestraClient::new(&env, &s.nestra);
        StellarAssetClient::new(&env, &s.token).trust(&visitor);
        s.give(&env, &visitor, EMILY_DEPOSIT);

        let (open, delivery) = if scene == Scene::LastSpot { (29 * DAY_SECS, 7 * DAY_SECS) } else { (SHORT, SHORT) };
        let tiers = vec![&env, Tier { min_qty: 3, unit_price: 42_00 * CENT }, Tier { min_qty: 5, unit_price: 39_00 * CENT }];
        let id = nestra.create(&env.current_contract_address(), &tiers, &5, &2, &(env.ledger().timestamp() + open), &delivery);
        nestra.set_workshop(&id, &s.person(WORKSHOP));
        // 60, 24 and 16 % of the sheet. Work: that part of the preparation (18)
        // plus each one's own cutting (9, 7 and 5).
        let seat = |weight: u32, cents: i128| SeatPlan { reserved: None, weight, work: cents * CENT };
        let seats = vec![&env, seat(60, 19_80), seat(24, 11_32), seat(16, 7_88)];
        s.act(&env, WORKSHOP, Symbol::new(&env, "open_shared"), (id, seats).into_val(&env), 0);
        s.take(&env, id, SARAH, 0, SARAH_DEPOSIT);
        s.take(&env, id, MIKE, 1, MIKE_DEPOSIT);
        s.join(&env, id, SIGN_SHOP);
        s.join(&env, id, MAKER);

        if scene == Scene::NoDelivery {
            env.invoke_contract::<()>(&s.nestra, &symbol_short!("take"), (id, 0u32, 2u32, visitor.clone(), EMILY_DEPOSIT).into_val(&env));
            nestra.settle(&id);
        }
        Prepared { visitor, id, scene }.publish(&env);
        id
    }

    /// The shop says a purchase of the demo is ready. Anyone may ask for it.
    pub fn ready(env: Env, id: u32) {
        NestraClient::new(&env, &stage(&env).nestra).deliver(&id);
    }

    /// The other four take their change back and confirm they got their goods.
    pub fn finish(env: Env, id: u32) {
        let s = stage(&env);
        for who in SARAH..CAST {
            // Anyone can send them their change earlier; then there is none left.
            let _ = NestraClient::new(&env, &s.nestra).try_claim(&id, &s.person(who));
            s.act(&env, who, symbol_short!("confirm"), (id, s.person(who)).into_val(&env), 0);
        }
    }

    /// What the automatic people have left returns here, for the next visits.
    /// Apart from `finish`, because together they do not fit in one transaction.
    pub fn tidy(env: Env) {
        let s = stage(&env);
        for person in s.cast.iter() {
            let left = TokenClient::new(&env, &s.token).balance(&person);
            if left > 0 {
                let args = (person.clone(), env.current_contract_address(), left).into_val(&env);
                PersonClient::new(&env, &person).act(&s.token, &symbol_short!("transfer"), &args, &None);
            }
        }
    }

    pub fn get_stage(env: Env) -> Stage {
        stage(&env)
    }
}

#[cfg(test)]
mod test;
