# AGENTS.md

Instructions for coding agents, and for judges who want the short version.

## Run it

```sh
cd web && npm ci && npm run dev
```

Open the address it prints. It uses the contracts already deployed on Stellar testnet, and needs Node 24 and an internet connection. No environment variables and no keys. Add `?simulation` to the address, or start it with `VITE_NETWORK=none`, for a simulation that needs no network.

## Test it

```sh
sh contracts/build.sh                                  # needs Rust 1.99.1, wasm32v1-none and Stellar CLI 30.0.1
(cd contracts/nestra && cargo test --locked)
(cd contracts/demo && cargo test --locked)
(cd contracts/gate && cargo test --locked)
(cd contracts/permit && cargo test --locked)
python scripts/prices.py                               # the savings we publish
(cd web && npm test && npx playwright install chromium && CI=1 VITE_NETWORK=none npm run e2e)
```

`CI=1` uses Playwright's own Chromium. Without it, the tests use the Edge installed on the computer.

On Windows, use Git Bash and a short `CARGO_TARGET_DIR`, such as `C:/t/nestra`.

## Where things are

`contracts/nestra` holds the money. `web/src/stellar` is the only folder of the page that talks to Stellar. `web/server` has the functions for agents and Inspire. The rules behind test names such as `W3` are in [`docs/rules.md`](docs/rules.md).

## When changing it

- Money is an integer in the smallest unit of USDC (7 decimal places): `i128` in the contract, `bigint` in the page. What a buyer pays rounds up. The fee is a subtraction, so the parts always add up.
- Save the state before transferring.
- Every deposit needs a deadline and a way out. New code that holds money comes with a test of its way out.
- To trust a test, break the rule on purpose and see it fail.
- Build contracts with `stellar contract build`. A plain `cargo build` for Wasm fails.
- Every visible text exists in Spanish and English, in `web/src/i18n/texts.ts`, without blockchain words.
- Testnet only. No keys in the repository, not even test ones.
