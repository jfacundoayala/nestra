# Testing

How to run the tests, how many there are, and where each public claim is proved.

The counts on this page are for the current code. [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) repeats them on every pull request and every push to main.

## Counts

| Suite | Count | Where it ran |
|---|---:|---|
| `contracts/nestra` | 81 passed, 1 ignored | CI job **Contracts (Rust tests and Clippy)** |
| `contracts/demo` | 8 passed | CI job **Whole demo on a Stellar network of its own**, inside `scripts/deploy.sh local` |
| `contracts/gate` | 9 passed | Same deploy step |
| `contracts/permit` | 16 passed | Same deploy step |
| **Contract tests** | **114 passing, plus 1 ignored** | 81 + 8 + 9 + 16 |
| Web unit tests (`npm test`) | 1,181 passed | CI job **Web (types, tests, build and simulated demo)** |
| Simulated browser demo, Chromium | 108 passed | Same web job, `VITE_NETWORK=none` |
| Simulated browser demo, WebKit | 103 passed | Same web job, Safari's engine |
| Chain and agent browser tests | 28 passed | CI job **Whole demo on a Stellar network of its own** |
| Lost answers, slow network and long waits | 14 passed | By hand on testnet, because they cut the network on purpose. `trouble.spec.ts` and four tests of `waits.spec.ts` |

`mailbox` and `person` have no unit tests of their own. Clippy still checks them. The tests of `gate` and `permit` run the compiled `mailbox` and the tests of `demo` run the compiled `person`. The published-site workflow is separate: [Published site](https://github.com/jfacundoayala/nestra/actions/workflows/published-site.yml). It makes real purchases on testnet against the published site every Monday and when we publish. On 25 December 2026 it had 25 tests and [all of them passed](https://github.com/jfacundoayala/nestra/actions/runs/51844157707).

## Commands

```sh
sh contracts/build.sh                             # Rust 1.99.1, wasm32v1-none and Stellar CLI 30.0.1
(cd contracts/nestra && cargo test --locked)      # 81 pass
(cd contracts/demo && cargo test --locked)        # 8 pass
(cd contracts/gate && cargo test --locked)        # 9 pass
(cd contracts/permit && cargo test --locked)      # 16 pass
(cd web && npm test)                              # 1181 pass
(cd web && npx playwright install chromium)       # the first time
(cd web && CI=1 VITE_NETWORK=none npm run e2e)    # 108 pass, the simulated demo in a browser
```

Published site, real purchases on testnet:

```sh
cd web && CI=1 SITE=https://nestramarket.vercel.app VITE_NETWORK=testnet npx playwright test chain agent
```

## Your own contracts on a local network

You need Docker, Rust 1.99.1 with the `wasm32v1-none` target and the Stellar CLI 30.0.1.

```sh
docker run -d --name nestra-local -p 8000:8000 -e NETWORK_PASSPHRASE='Test SDF Network ; September 2015' stellar/quickstart@sha256:ba6e77efbf5fff3496a3498d27ac0008a0bba62b8d6de49c7d9a2b0cc7a669e5 --local --enable core,rpc,lab,horizon,friendbot
sh scripts/deploy.sh local
cd web && npm ci && VITE_NETWORK=local npm run dev
```

Wait about a minute until the network answers. On Windows use Git Bash. If the build says "os error 3", run `export CARGO_TARGET_DIR=C:/t/nestra`.

## The same code as on testnet

`contracts/build.sh` produces the same files that are on testnet. You can [compare the hashes](transactions.md#the-code-here-is-the-code-on-stellar). GitHub does that comparison in the [verification run 51842942854](https://github.com/jfacundoayala/nestra/actions/runs/51842942854).

On every pull request and every push to main [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) starts a Stellar network of its own, deploys the contracts and runs the whole demo in a browser with real transactions. It repeats the simulated demo in Safari's engine. With only Node 24 you can run `cd web && npm ci && npm test`.

## Claims and the tests that prove them

| We say | You can check |
|---|---|
| The last spot can lower the price for everyone. In the demo it does, 43.68 → 40.56 per sheet | [`the_last_place_completes_the_sheet_and_lowers_everyones_price`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/contracts/nestra/src/test.rs#L768) |
| One more buyer never raises the price | [`one_more_buyer_never_raises_the_price`](../contracts/nestra/src/test.rs#L1295) makes 150 random purchases and checks the price per sheet after every step. |
| No money is lost or left over | [`any_step_in_any_order_1` to `4`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/contracts/nestra/src/test/any_order.rs#L135) try random steps by anyone in any order and check the money after each one |
| Someone else's fingerprint cannot move your money and what you sign is what you tapped | Tests [`A16`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/e2e/chain.spec.ts#L125) and [`W3`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/e2e/chain.spec.ts#L337) in `web/e2e/chain.spec.ts`. They also try a Stellar RPC server that lies |
| Two tabs, a lost answer or a network that is down does not confuse the page | Tests [`W8`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/e2e/chain.spec.ts#L258) and [`W9`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/e2e/chain.spec.ts#L107) in `web/e2e/chain.spec.ts` |

[All the claims and the proof of each one](claims.md). We also broke 151 rules on purpose and one at a time in the four contracts a purchase uses. The tests caught 149 and another check covers the other two. [Each change and the test that caught it](audits/broken-rules.md). [Our reviews](audits/README.md) say what we found wrong, how we fixed it and what we decided to leave.

## Prices

`python scripts/prices.py` repeats the savings and fee figures published in the README and in [the business model](business-model.md). CI runs it too. Its last print is a labelled extra. It repeats the three board cases with a cut at ARS 2,500, which one seller quoted by chat. No headline figure uses it.
