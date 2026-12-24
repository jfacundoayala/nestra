# Testing

How to run the tests, what the latest passing CI run counted, and where each public claim is proved.

The latest `main` CI run that this page cites is [51551355336](https://github.com/jfacundoayala/nestra/actions/runs/51551355336), on commit `ca1a7b2`. That run passed.

## Counts from that run

| Suite | Count | Where it ran |
|---|---:|---|
| `contracts/nestra` | 68 passed, 1 ignored | CI job **Contracts (Rust tests and Clippy)** |
| `contracts/demo` | 8 passed | CI job **Whole demo on a Stellar network of its own**, inside `scripts/deploy.sh local` |
| `contracts/gate` | 9 passed | Same deploy step |
| `contracts/permit` | 16 passed | Same deploy step |
| **Contract tests** | **101** | 68 + 8 + 9 + 16 |
| Web unit tests (`npm test`) | 237 passed | CI job **Web (types, tests, build and simulated demo)** |
| Simulated browser demo, Chromium | 37 passed | Same web job, `VITE_NETWORK=none` |
| Simulated browser demo, WebKit | 36 passed | Same web job, Safari's engine |
| Chain and agent browser tests | 19 passed | CI job **Whole demo on a Stellar network of its own** |

`mailbox` and `person` have no unit tests of their own. Clippy still checks them. The published-site workflow is separate: [Published site](https://github.com/jfacundoayala/nestra/actions/workflows/published-site.yml). The README used to say 19 of 19 published-site tests on 24 December 2026. The CI chain job above is the count we can point at on the cited run.

## Commands

```sh
sh contracts/build.sh                             # Rust 1.99.1, wasm32v1-none and Stellar CLI 30.0.1
(cd contracts/nestra && cargo test --locked)      # 68 pass
(cd contracts/demo && cargo test --locked)        # 8 pass
(cd contracts/gate && cargo test --locked)        # 9 pass
(cd contracts/permit && cargo test --locked)      # 16 pass
(cd web && npm test)                              # 237 pass
(cd web && npx playwright install chromium)       # the first time
(cd web && CI=1 VITE_NETWORK=none npm run e2e)    # 37 pass, the simulated demo in a browser
```

Published site, real purchases on testnet:

```sh
cd web && CI=1 SITE=https://nestramarket.vercel.app VITE_NETWORK=testnet npx playwright test chain agent
```

`contracts/build.sh` produces the same files that are on testnet. You can [compare the hashes](transactions.md#the-code-here-is-the-code-on-stellar). GitHub does that comparison in the [verification run 51503398629](https://github.com/jfacundoayala/nestra/actions/runs/51503398629).

On every push [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) starts a Stellar network of its own, deploys the contracts and runs the whole demo in a browser with real transactions. It repeats the simulated demo in Safari's engine. With only Node 24 you can run `cd web && npm ci && npm test`.

## Claims and the tests that prove them

| We say | You can check |
|---|---|
| The last spot lowers the price for everyone | [`the_last_place_completes_the_sheet_and_lowers_everyones_price`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/contracts/nestra/src/test.rs#L602) |
| No money is lost or left over | [`any_step_in_any_order_1` to `4`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/contracts/nestra/src/test/any_order.rs#L135) try random steps by anyone in any order and check the money after each one |
| Someone else's fingerprint cannot move your money and what you sign is what you tapped | Tests [`A16`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/chain.spec.ts#L107) and [`W3`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/chain.spec.ts#L319) in `web/e2e/chain.spec.ts`. They also try a Stellar RPC server that lies |
| Two tabs, a lost answer or a network that is down does not confuse the page | Tests [`W8`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/chain.spec.ts#L240) and [`W9`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/chain.spec.ts#L89) in `web/e2e/chain.spec.ts` |

[All the claims and the proof of each one](claims.md). We also broke 151 rules on purpose and one at a time in the four contracts a purchase uses. The tests caught 149 and another check covers the other two. [Each change and the test that caught it](audits/broken-rules.md). [Our reviews](audits/README.md) say what we found wrong, how we fixed it and what we decided to leave.

## Prices

`python scripts/prices.py` repeats the savings and fee figures published in the README and in [the business model](business-model.md). CI runs it on every change.
