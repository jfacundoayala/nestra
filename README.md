<p align="center"><img src="docs/images/logo.png" width="104" alt="NESTRA"></p>
<h1 align="center">NESTRA</h1>
<p align="center"><b>Buy what you need. Better prices. Less waste.</b></p>
<p align="center">
  <a href="https://nestramarket.vercel.app"><img alt="Try the demo" src="https://img.shields.io/badge/Try_the_demo-193A86?style=for-the-badge"></a>&nbsp;
  <a href="https://nestramarket.vercel.app/video/nestra-demo-en.mp4"><img alt="Watch the video" src="https://img.shields.io/badge/Watch_the_video-14473C?style=for-the-badge"></a>&nbsp;
  <a href="docs/technical-overview.md"><img alt="Technical overview" src="https://img.shields.io/badge/Technical_overview-14473C?style=for-the-badge"></a>
</p>
<p align="center">
  <a href="https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml"><img alt="The contracts on Stellar are built from this code" src="https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-14473C"></a>
  <a href="https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ"><img alt="The contract on Stellar testnet" src="https://img.shields.io/badge/contract-on_Stellar_testnet-193A86"></a>
</p>

**You need one piece. The shop sells the whole sheet.** NESTRA lets people who never met share that sheet. Each one pays only for their piece and **the person who takes the last spot can lower the price for everyone**.

## At a glance

| | What it is | Proof |
|---|---|---|
| **Live demo** | A real purchase on Stellar testnet, with no wallet and no install | [nestramarket.vercel.app](https://nestramarket.vercel.app) |
| **Contract** | Soroban contract that holds the test USDC. No admin key and no upgrade | [`CDPDANCH…TM5RMQ` on Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) |
| **Five-step purchase** | Deposit, close, refund, shop ready, pickup | [The five transactions](docs/transactions.md#a-whole-purchase) |
| **CI** | Contract tests, web tests, simulated demo, and the whole demo on a Stellar network of its own | [Passing run 51551355336](https://github.com/jfacundoayala/nestra/actions/runs/51551355336) |
| **Same code on chain** | GitHub builds the six contracts and compares them with testnet | [Verification run 51503398629](https://github.com/jfacundoayala/nestra/actions/runs/51503398629) |

| | |
|---|---|
| **It is new** | Strangers share one sheet piece by piece, and that sheet then counts as one unit of a bigger group order. We looked at public group-buying designs on Stellar and did not find this combination. That is a reading of public material, not a census. [What is new](#what-is-new) |
| **It works today** | Make a real purchase on Stellar testnet in two minutes. [Try it](https://nestramarket.vercel.app) · [One we finished](docs/transactions.md#a-whole-purchase) |
| **It would be cheaper** | Sharing a sheet would save 18% to 41% on three boards at prices shops publish today. The buyers are examples. [The math](scripts/prices.py) · [Savings](docs/business-model.md#what-people-really-save) |
| **It earns on every paid order** | 4% from the buyer and 4% from the seller. At published prices: [ARS 4,068](docs/business-model.md#what-nestra-keeps) on one shared sheet of MDF, [ARS 9,087](docs/business-model.md#what-nestra-keeps) on one shared sheet of melamine, and [ARS 69,724](docs/business-model.md#what-nestra-keeps) on one order of 10 sheets. No income yet. |
| **People already do it by hand** | Makers in Austin and Vancouver split sheets on forums. Students in our city pooled money to buy fabric. [The cases](docs/business-model.md#who-does-this-by-hand-today) |
| **We cannot take your money** | A contract holds it until you confirm pickup or the time to report a problem ends. [Why Stellar](#why-stellar) |

[![In the demo Emily deposits, the shared sheet fills up and the price drops for everyone](docs/video/nestra-demo.gif)](https://nestramarket.vercel.app/video/nestra-demo-en.mp4)

> Emily needs a 460 × 304 mm piece of board. Cut on its own it costs 22.00 USDC. She takes the last open spot on a sheet that Sarah and Mike share. The sheet fills up and **the price drops for everyone**. She pays 14.68 and gets the rest of her deposit back. The shop and the workshop are paid when she picks up her piece.

*Example figures with Circle's test USDC on Stellar testnet. Shop prices are in [the savings table](#does-sharing-a-sheet-really-save).*

## Test it in two minutes

No wallet and no install. Every visitor gets their own group order. Each step is a real testnet transaction. The [judge's guide](docs/test-guide.md) lists the expected result of each step, including a failed order. If the test network is down the page offers [the same demo as a simulation](https://nestramarket.vercel.app/?simulation&lang=en#/last-spot).

| | Do this | You see |
|---|---|---|
| 1 | Open **[the last spot](https://nestramarket.vercel.app/?lang=en#/last-spot)** and tap **Try it without an account**, or **Use your fingerprint or face** | One open spot on a sheet three people share |
| 2 | **Deposit 20.00 USDC** | The sheet fills up and the price per sheet drops from 43.68 to 40.56 for everyone |
| 3 | **See my order**, **Close the group order**, **Get 5.32 USDC back** | You get back what you did not spend |
| 4 | **Play the shop and say it’s ready**, then **I picked it up** | Who received what, and a public link for each step |
| 5 | **[Make it fail](https://nestramarket.vercel.app/?lang=en#/what-if)** | The shop misses the deadline, or the group does not fill up. The money comes back |

**Then check it.** One finished purchase: [deposit](https://stellar.expert/explorer/testnet/tx/b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed) → [close](https://stellar.expert/explorer/testnet/tx/ff8cf1d488b94062d847e31b523f622fbeed15de0fe009513201da5e899ae2c6) → [5.32 back](https://stellar.expert/explorer/testnet/tx/ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c) → [shop ready](https://stellar.expert/explorer/testnet/tx/1210d8a9654f432db5bbc48e54ade7722c80db62541ad61094fd54efeb602820) → [pickup](https://stellar.expert/explorer/testnet/tx/2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc). Those five steps cost 0.035 XLM. Other cases are in [transactions](docs/transactions.md).

Six contracts, checked by the [verification run](https://github.com/jfacundoayala/nestra/actions/runs/51503398629): NESTRA `CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ`, demo `CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ`, gate `CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ`, permit `CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX`, mailbox Wasm `e3a1fe4883f067176af60f0a04ab98e28a432a196ef8adb3cec400fec44f25a9`, person Wasm `c7c1d5e36e806f19e0e3cff1a1d8b2b55f84fdbfe12c441233fdb9caae69165a`. Video: [English](https://nestramarket.vercel.app/video/nestra-demo-en.mp4) · [Spanish](https://nestramarket.vercel.app/video/nestra-demo-es.mp4).

![Three steps of the demo. One open spot on a shared sheet, the full sheet with a lower price for everyone and where the money went](docs/images/last-spot.png)

**Built in Resistencia, Chaco, Argentina** for Stellar Hacks: Full Orbit. Test network and test money only. Not audited.

**Contents** · [The problem](#the-problem) · [How it works](#how-it-works) · [What is new](#what-is-new) · [Why Stellar](#why-stellar) · [Who it is for](#who-it-is-for) · [Business model](#business-model) · [Deep dives](#deep-dives) · [How to run it](#how-to-run-it) · [Tests](#tests) · [Team](#team)

## The problem

You need one piece but the shop sells the whole sheet. You overpay for a single cut, store the leftover, or chase friends in a group chat after one person paid first.

It happened to Lucía in her first year of Industrial Design. Leftover pieces were too small, so she bought a whole eucalyptus plank about three meters long, and a can of paint for one drawer front. A lot of both was left over.

<img src="docs/images/vertice.jpg" width="300" alt="VÉRTICE is a small wooden work table with a green drawer and green legs. Behind it, a board with samples of the wood and the paint">

Makers already split sheets by hand: [Austin](https://yo.asmbly.org/t/14462), [Vancouver](https://talk.vanhack.ca/t/acrylic-sheet-group-buy/11538). Some attempts find nobody, as on [this forum](https://community.glowforge.com/t/split-cost-of-gold-mirror-cast-acrylic-1-8/90736). In 2025, UNNE Industrial Design students [pooled money for denim](https://medios.unne.edu.ar/2025/09/19/con-insumos-locales-estudiantes-de-diseno-industrial-confeccionaron-sus-delantales-de-trabajo-y-suenan-con-una-cooperativa). A Buenos Aires lumberyard [sells the sheet whole](https://ventremaderas.com/producto/servicio-de-corte-hasta-20-piezas) even when it cuts your pieces. [What these cases show](docs/business-model.md#who-does-this-by-hand-today).

### Does sharing a sheet really save?

Prices published by Argentine shops on 23 December 2026. Cutting and our fee are included. Delivery is not. [`python scripts/prices.py`](scripts/prices.py) repeats the math, and CI runs it.

| Material | Shared by | Bought alone | With NESTRA | You save |
|---|---|---:|---:|---:|
| **136 × 90 cm of 18 mm melamine** | 4 people | ARS 36,278 | **ARS 29,534** | **19%** |
| **The same piece in a group order of 10 sheets** | Those 4 people and 9 more sheets | ARS 36,278 | **ARS 27,016** | **26%** |
| 128.5 × 90 cm of 5.5 mm MDF | 4 people | ARS 22,423 | **ARS 13,221** | **41%** |
| 136 × 90 cm of 18 mm MDF | 4 people | ARS 33,292 | **ARS 27,462** | **18%** |

Sharing a sheet **would save 18% to 41%** in these three board cases. These are not savings from real users. Acrylic is omitted here because its cutting price is still to be confirmed. The people, cutting plans and group of 10 sheets are made up. We list a group order only if every buyer would save at least 4%, fee included. [Sources, acrylic, and when sharing does not pay](docs/business-model.md#what-people-really-save).

## How it works

1. A shop publishes a material with a price for each quantity (`create`).
2. People join with whole units (`join`) or one spot on a shared sheet (`take`).
3. The sheet counts only when every spot is paid. A bigger group lowers the price for everyone.
4. The group order closes (`settle`). Everyone gets back what was not spent (`claim`).
5. The shop marks the goods ready (`deliver`). Pickup confirmation (`confirm`) pays the shop and the workshop.

If the group fails or the shop is late, everyone is refunded. A complaint freezes only that order. If the arbiter does not answer in time, [the buyer is refunded](docs/transactions.md#nobody-answers-a-complaint). In this prototype the arbiter is our team. [Full failure rules](docs/technical-overview.md#when-something-goes-wrong).

## What is new

**One unit of a group order can belong to several people.** Each spot has its own size, share of the price and cutting cost. Circuit board makers already [pool orders on one panel](https://www.eurocircuits.com/blog/the-history-of-order-pooling/), with one company holding the money. We bring a shared unit to sheets of wood and acrylic, and a contract holds the money.

Group buying on Stellar exists. On 23 December 2026 we read public descriptions of group-buying designs. Some group whole units. Some sell equal shares of one item. We did not find a design that starts from a buyer who wants only a piece, where a shared sheet counts as one unit of a larger order whose price is still falling. We say we did not find it, not that it does not exist. If you know one, please open an issue.

The last spot lowers the price for people the buyer never met. In the melamine example, four people would pay 19% less on a shared sheet, and 26% less when that sheet is one of 10. [The longer comparison](docs/technical-overview.md#what-is-new).

## Why Stellar

Buyers do not know each other, so nobody should hold the others' money. The contract does. NESTRA has no admin key. Prices, dates and the fee cannot change after a group order is published. Payment is released by the buyer's confirmation, or when the time to report a problem ends. The five published steps cost 0.035 XLM on testnet, not counting account opening. [Refund without our site](docs/transactions.md#taking-money-back-without-our-site).

| Stellar feature | What it does here |
|---|---|
| Soroban contracts in Rust | Group, price steps, shared sheet, refunds and payments. Six contracts, checked against this source |
| Smart account with a passkey | OpenZeppelin account opened with [Smart Account Kit](https://github.com/stellar/smart-account-kit) by fingerprint or face |
| Circle's USDC | What people pay with. We have no token of our own |
| x402 and allowances | An agent can take a spot with its own money or within a signed limit |
| Code nobody can replace | No admin key and no upgrade |

**Why x402 is here.** The last spot can open while the buyer is not looking, and whoever takes it lowers the price for everyone. With x402 a buyer's AI agent can take that spot in the testnet demo and pay the deposit in test USDC. It is not a generic paid-API paywall. The payment goes to a contract made for that order, not to the shop. If the agent names its user as the owner, only that person can confirm the pickup or report a problem. The shop is paid then, or when the time to report a problem ends. A signed spending limit is a second way in that does not use x402. Stellar enforces the amount and the date. NESTRA works fully without any AI. [Agents](docs/agents.md).

## Who it is for

Anyone who needs less material than shops sell at a time. First goal: **10** Industrial Design students at UNNE, out of [364](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf). Then one full sheet a week in a school of [5,453](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf). Then one order of 10 sheets from workshops and small businesses. There were 93 registered furniture companies in Chaco ([2020](http://biblioteca.cfi.org.ar/wp-content/uploads/sites/2/2025/01/informe-final-obra-oferta-y-demanda-de-habilidades-digitales-ex-2022-00136476-cfi-gesdc-1.pdf)). We have no customers yet. [What each group brings](docs/business-model.md#who-it-is-for-and-what-each-group-brings).

## Business model

NESTRA takes 4% from the buyer and 4% from the seller, only when an order is paid. At published prices that is [ARS 4,068](docs/business-model.md#what-nestra-keeps), [ARS 9,087](docs/business-model.md#what-nestra-keeps) and [ARS 69,724](docs/business-model.md#what-nestra-keeps) for the three purchases above. Those figures come from [`scripts/prices.py`](scripts/prices.py). They are sums, not sales. No shop has confirmed the fee yet. [Business model](docs/business-model.md).

## Deep dives

| I want… | Read |
|---|---|
| Problem, economics, architecture, contract rules, security, real vs simulated | [Technical overview](docs/technical-overview.md) |
| The project from start to finish | [Project](docs/project.md) |
| Shops with open sheets | [Shops](docs/shops.md) |
| Inspire | [Inspire](docs/inspire.md) |
| AI agent, x402, and a signed limit | [Agents](docs/agents.md) |
| Architecture | [Architecture](docs/architecture.md) |
| Tests and how to run them | [Testing](docs/testing.md) |
| Five minutes as a judge, including a failed order | [Judge's guide](docs/test-guide.md) |
| What comes next | [Roadmap](docs/roadmap.md) |
| What a word means | [Glossary](docs/glossary.md) and [on the page](https://nestramarket.vercel.app/?lang=en#/glossary) |
| The contract, security and our reviews | [Contract](docs/contract.md) · [Security](docs/security.md) · [Reviews](docs/audits/README.md) |
| Every document | [Docs index](docs/README.md) |

## How to run it

You need Node 24 and an internet connection. No keys and no settings.

```sh
cd web && npm ci && npm run dev
```

Open the address it prints. It uses the contracts already on Stellar testnet. Add `?simulation` for a demo that needs no network.

<details>
<summary><b>With your own contracts on a local network</b></summary>

You also need Docker, Rust 1.99.1 with the `wasm32v1-none` target and the Stellar CLI 30.0.1.

```sh
docker run -d --name nestra-local -p 8000:8000 -e NETWORK_PASSPHRASE='Test SDF Network ; September 2015' stellar/quickstart@sha256:ba6e77efbf5fff3496a3498d27ac0008a0bba62b8d6de49c7d9a2b0cc7a669e5 --local --enable core,rpc,lab,horizon,friendbot
sh scripts/deploy.sh local
cd web && npm ci && VITE_NETWORK=local npm run dev
```

Wait about a minute until the network answers. On Windows use Git Bash. If the build says "os error 3", run `export CARGO_TARGET_DIR=C:/t/nestra`.

</details>

Inspire needs no key. It shows the 25 ideas we wrote. For AI ideas set `GEMINI_API_KEY`. [Publishing](docs/publishing.md).

## Tests

[101 contract tests and 237 web tests](https://github.com/jfacundoayala/nestra/actions/runs/51551355336) pass on the latest `main` CI run: 68 in `nestra`, 8 in `demo`, 9 in `gate`, 16 in `permit`. CI also deploys the contracts on a Stellar network of its own and runs the demo with real transactions, then repeats the simulated demo in Safari's engine. [Commands and expected counts](docs/testing.md). We also test the published site by making real purchases on testnet. **19 of 19 pass** (24 December 2026). GitHub runs these tests [every Monday and when we publish](https://github.com/jfacundoayala/nestra/actions/workflows/published-site.yml).

Eight claims a judge can open at the source: [last spot lowers the price](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/contracts/nestra/src/test.rs#L602), [failed group refund](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/contracts/nestra/src/test.rs#L124), [late shop refund](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/contracts/nestra/src/test.rs#L161), [complaint freezes one order](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/contracts/nestra/src/test.rs#L191), [forgotten payment still pays the shop](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/contracts/nestra/src/test.rs#L362), [no money lost](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/contracts/nestra/src/test/any_order.rs#L135), [fingerprint check `A16`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/chain.spec.ts#L107) and [`W3`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/chain.spec.ts#L319), [failed order refund `W5`](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/chain.spec.ts#L356).

We broke 151 rules on purpose. The tests caught 149. Another check covers the other two. [Each change](docs/audits/broken-rules.md). [All claims](docs/claims.md).

## What is real and what is not

| Real | Simulated |
|---|---|
| Contract deposits, refunds and payments on Stellar testnet | Demo people, shops, workshops and prices |
| Fingerprint or face account | The shop saying the goods are ready |
| Page check that pieces fit | Explore shops, Bulk, leftover pieces |
| Agent limit enforced by Stellar | The practice agent |
| Inspire sizes, parts and steps | 3D pictures of finished objects |

[Full breakdown](docs/technical-overview.md#what-is-real-and-what-is-not). Not audited. No users, interviews or real purchases yet. [Known limits](docs/technical-overview.md#known-limits).

## AI and prior work

All the code in this repository was written during the hackathon. We started on 21 December 2026 in a folder on our own computer. Public history starts on 23 December with [commit `4e8ac20`](https://github.com/jfacundoayala/nestra/commit/4e8ac200951416666ab59fedb2218f57ae2f0a0b). It follows a web prototype Lucía made. That prototype's code is not here. Lucía designed the logo, colors, type and screens. She prepared the latest version with Codex, another AI coding tool, and we adopted it on 24 December. The logo files are in [docs/brand](docs/brand). We used Claude Code to write and review code and documents. The decisions are ours. [THIRD_PARTY.md](THIRD_PARTY.md) · [LICENSE](LICENSE).

## Team

**Lucía Paz and Juan Facundo Ayala have built NESTRA together since day one.** Lucía brought the idea from her own purchase and her creativity from the start. She leads design, product and the visual identity. Juan Facundo leads engineering, product and business. Resistencia, Chaco, Argentina.
