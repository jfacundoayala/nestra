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

**You need one piece. The shop sells the whole sheet.** NESTRA lets people who never met share that sheet and each one pays only for their piece. In the demo Emily pays **14.68 test USDC** for hers. That is **29.00 less (66% less) than a whole sheet** at 43.68 and **7.32 less (33% less) than the same piece cut on its own** at 22.00.

*The 14.68 includes her share of the sheet, its cutting and our 4% fee. The 43.68 is one uncut sheet with our fee at the group order's price before her sheet fills. The demo has no single-sheet price outside a group. Her piece is about 15% of the sheet.*

**What is a sheet?** The large flat board of MDF, wood or acrylic that shops sell whole, up to 1.83 × 2.75 m, bigger than a door. It does not fit in a car and you cannot cut it at home, so a workshop cuts it on a big saw. A **spot** is one piece of a shared sheet, reserved and paid by one person.

**Why the last spot matters.** A group order is what several buyers order from one shop together. The shop charges less per sheet when the group reaches 5 sheets. A shared sheet counts only when all its spots are paid, so **the person who takes the last spot can lower the price for everyone**. In the demo it does. Emily's 460 × 304 mm piece of MDF takes the last spot on a 1200 × 800 mm sheet that Sarah and Mike share. That sheet becomes number 5 of the group order. The price per sheet goes from 43.68 to 40.56 test USDC for all five people and her piece goes from 15.18 to 14.68. She gets 5.32 of her 20.00 deposit back.

![One open spot, the full sheet with a lower price and where the money went](docs/images/last-spot.png)

*People and amounts are made up to show the mechanism. Each step is a real transaction with Circle's test USDC on Stellar testnet. [Calculations with published shop prices](#does-sharing-a-sheet-really-save).*

## At a glance

| | What it is | Proof |
|---|---|---|
| **Live demo** | One order on Stellar testnet and your own cutting plan, with no wallet and no install | [nestramarket.vercel.app](https://nestramarket.vercel.app) |
| **Contract** | Soroban contract that holds the test USDC. No admin key and no upgrade | [`CDPDANCH…TM5RMQ` on Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) |
| **CI** | Contract and web tests, and the whole demo on a Stellar network of its own | [Passing run 51732581963](https://github.com/jfacundoayala/nestra/actions/runs/51732581963) |
| **Same code on chain** | GitHub builds the six contracts and compares them with testnet | [Verification run 51732581974](https://github.com/jfacundoayala/nestra/actions/runs/51732581974) |

Test network and test money only. Not audited. No users, no purchases and no shop agreements yet. **Built in Resistencia, Chaco, Argentina** for Stellar Hacks: Full Orbit.

## Test it in two minutes

Every visitor gets their own group order. The [judge's guide](docs/test-guide.md) has the expected result of each step. If the test network is down the page offers [a simulation](https://nestramarket.vercel.app/?simulation&lang=en#/last-spot).

| Do this | You see |
|---|---|
| Open **[the last spot](https://nestramarket.vercel.app/?lang=en#/last-spot)** and tap **Try it without an account**, or **Use your fingerprint or face** | One open spot on a sheet three people share |
| **Deposit 20.00 USDC** | The sheet fills up and the price per sheet drops from 43.68 to 40.56 for everyone |
| **See my order**, **Close the group order**, **Get 5.32 USDC back** | You get back what you did not spend |
| **Play the shop and say it’s ready**, then **I picked it up** | Who received what, and a public link for each step |
| **[Make it fail](https://nestramarket.vercel.app/?lang=en#/what-if)** | The shop is late or the group does not fill up. The money comes back |
| **[Read a finished order](https://nestramarket.vercel.app/?lang=en#/happened/reference)** | Its story read from the contract's events on Stellar, with a link for each step |
| **[See the real 402](https://nestramarket.vercel.app/?lang=en#/agent)** | The price and the address our server asks an AI agent to pay with x402. Tap **See what the server answers** first. It charges nothing |

This order, its failure cases and the practice agent reach the contract. So does your own plan in **Cut**, which opens a shared sheet where you take one spot. Nobody else joins it. After 10 minutes you close it there and the contract returns the whole deposit. One of ours: [deposit](https://stellar.expert/explorer/testnet/tx/c9a1ad621a5ecbdfdfc7e79a3b129713d337fd5d8bee445fc818c2ea63377e6f) → [refund](https://stellar.expert/explorer/testnet/tx/5f6dc47336b1fae93d629d95dbe2710b45a80e77f72ebf16526097ab868941e0). Explore and Bulk are previews in the browser. The fingerprint account is tested in desktop browsers with a simulated fingerprint and not yet on a real phone. If it fails tap **Try it without an account**.

**Then check it** in one finished order. [deposit](https://stellar.expert/explorer/testnet/tx/b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed) → [close](https://stellar.expert/explorer/testnet/tx/ff8cf1d488b94062d847e31b523f622fbeed15de0fe009513201da5e899ae2c6) → [5.32 back](https://stellar.expert/explorer/testnet/tx/ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c) → [shop ready](https://stellar.expert/explorer/testnet/tx/1210d8a9654f432db5bbc48e54ade7722c80db62541ad61094fd54efeb602820) → [pickup](https://stellar.expert/explorer/testnet/tx/2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc). The pickup pays the shop and the workshop. The demo's shop is our own Demo contract. [Other cases and the six contracts](docs/transactions.md).

The [GIF](docs/video/nestra-demo.gif) and the [English](https://nestramarket.vercel.app/video/nestra-demo-en.mp4) and [Spanish](https://nestramarket.vercel.app/video/nestra-demo-es.mp4) videos predate the current visual identity.

## The problem

You overpay for a single cut, store the leftover, or chase friends in a group chat after one person paid first.

It happened to Lucía in her first year of Industrial Design. Leftover pieces were too small, so she bought a whole 0.90 × 2.40 m board of 15 mm eucalyptus. Lucía recalls the amounts and has no receipts. The wood cost about ARS 70,000 and transport about ARS 20,000, which is about 29% more. The 12 cuts were at no charge. Close to half the board was left over.

<img src="docs/images/vertice.jpg" width="300" alt="VÉRTICE, a small wooden work table with a green drawer and green legs">

Makers already split sheets by hand in [Austin](https://yo.asmbly.org/t/14462) and [Vancouver](https://talk.vanhack.ca/t/acrylic-sheet-group-buy/11538). Some attempts [find nobody](https://community.glowforge.com/t/split-cost-of-gold-mirror-cast-acrylic-1-8/90736). In 2025 students of our school [pooled money for denim](https://medios.unne.edu.ar/2025/09/19/con-insumos-locales-estudiantes-de-diseno-industrial-confeccionaron-sus-delantales-de-trabajo-y-suenan-con-una-cooperativa). [What these cases show](docs/business-model.md#who-does-this-by-hand-today).

### What you gain is more than the discount

Buying a whole sheet for one piece costs in six ways and sharing removes each one. Three are sums from the demo. Three are what the design avoids and nobody has saved them through NESTRA yet.

- **Money** (calculated). 14.68 and not 43.68.
- **Money tied up** (calculated). The extra 29.00 would pay for material you may never use. That is its opportunity cost.
- **Space** (calculated). No 85% of a sheet stored at home.
- **Transport** (not measured). A full-size sheet does not fit in a car. A cut piece is carried by hand. Delivery could come with a shop agreement and there is none today.
- **Time** (not measured). No hunt for someone who cuts. One pickup at one place.
- **Waste** (not measured). A leftover can be thrown away or ruined by humidity, rain and heat. Money that ends in the bin.

**The real case behind it.** On 24 December 2026 Lucía asked three classmates by chat. One wrote, in our translation, "I had to buy the whole board" and "the material is at my home, with no use". Another ran short of material, so leftover is not everyone's problem. The three also told Lucía in conversation that they would use NESTRA and that it would be useful to them. That is a stated intention from three classmates of one class. It is not a purchase, not a study and not a price they agreed to pay. This repository holds no written record of that sentence yet. [Field notes](docs/field-notes.md) · [The economics in full](docs/business-model.md#what-you-gain-is-more-than-the-discount).

### Does sharing a sheet really save?

This is a calculation and not a measured saving, with prices that Argentine shops published on 23 December 2026. In every row the buyer takes a quarter of a sheet that is 97% full. Cutting and our fee are included and delivery is not. [`python scripts/prices.py`](scripts/prices.py) repeats the math, and CI runs it.

| A sheet shared by 4 people | Bought alone | With NESTRA | You would save |
|---|---:|---:|---:|
| 136 × 90 cm of 18 mm melamine | ARS 36,278 | **ARS 29,534** | **18.6%** |
| The same piece on one of 10 sheets in a group order | ARS 36,278 | **ARS 27,016** | **25.5%** |
| 128.5 × 90 cm of 5.5 mm MDF | ARS 22,423 | **ARS 13,221** | **41.0%** |
| 136 × 90 cm of 18 mm MDF | ARS 33,292 | **ARS 27,462** | **17.5%** |

A quarter of a full shared sheet would cost 17.5% to 41% less than the same piece cut on its own, or 15% to 37% with the ARS 2,500 cut one seller quoted by chat. Thick board only 75% full saves nothing and a small 50 × 60 cm piece of MDF costs more with us. The people, cutting plans and group of 10 are made up and no shop has agreed to these prices or to our fee. [Sources, acrylic and when sharing does not pay](docs/business-model.md#what-people-really-save).

**Against the whole sheet.** In a shop that sells only whole sheets 5.5 mm MDF costs ARS 34,099 alone and ARS 13,221 for your quarter, 61% less. Per m² your part costs more (ARS 11,432 against 7,167) but you skip the 3.60 m² you did not need.

## How it works

1. A shop publishes a material with a price for each quantity (`create`).
2. People join with whole sheets (`join`) or one spot on a shared sheet (`take`).
3. The price drops when whole sheets and full shared sheets together reach one of the shop's price steps.
4. The group order closes (`settle`). Everyone gets back what was not spent (`claim`).
5. The shop marks the goods ready (`deliver`). Pickup confirmation (`confirm`) pays the shop and the workshop. NESTRA's fee stays in the contract until anyone calls `collect_fees`.

If the group fails or the shop is late, everyone is refunded. A reported problem freezes only that order and an arbiter can only approve the payment or refund the buyer. Today the arbiter is our team, a conflict of interest because NESTRA earns its fee only if the shop is paid. If the arbiter does not answer in time, [the buyer is refunded](docs/transactions.md#nobody-answers-a-complaint). [Full failure rules](docs/technical-overview.md#when-something-goes-wrong).

## What is new

**One sheet of a group order can belong to several people.** Each spot has its own size, share of the price and cutting cost. When all its spots are paid the sheet counts as one sheet of a larger order whose price is still falling, so the last spot can lower the price for people the buyer never met.

We do not claim that nobody else does this. We show that our contract does it.

- **The rule.** [`complete_count`, `demand_at` and `clearing_price`](contracts/nestra/src/lib.rs#L324-L341) count a shared sheet only when it is full and pick the cheapest price step the group reaches.
- **The demo numbers.** [`the_last_place_completes_the_sheet_and_lowers_everyones_price`](contracts/nestra/src/test.rs#L660) takes the last spot and checks 43.68 → 40.56 to the last decimal.
- **Never the other way.** [`one_more_buyer_never_raises_the_price`](contracts/nestra/src/test.rs#L1187) runs 150 random group orders. After every order and every spot taken the price per sheet is the same or lower.

[The longer explanation](docs/technical-overview.md#what-is-new).

## Why Stellar

Buyers do not know each other, so nobody should hold the others' money. The contract does. It has no admin key. Prices, dates and the fee cannot change after a group order is published. The shop is paid when the buyer confirms. If the buyer says nothing, anyone can trigger the payment once the time to report a problem ends. [Refund without our site](docs/transactions.md#taking-money-back-without-our-site).

The five published steps cost 0.035 XLM in network fees, not counting account opening. [What it costs to run](docs/business-model.md#what-it-costs-to-run).

On Stellar we use six Soroban contracts in Rust and Circle's USDC. Accounts are OpenZeppelin smart accounts opened with [Smart Account Kit](https://github.com/stellar/smart-account-kit) by fingerprint or face.

The last spot can open while the buyer is not looking, so a buyer's AI agent can take it and pay the deposit with x402 into a contract made for that order, or spend a signed limit. Our server is its own facilitator and offers one fixed demo spot. NESTRA works fully without any AI. [Agents and a buyer recipe](docs/agents.md).

## Who it is for

Anyone who needs less material than shops sell at a time. The first goal is **10** Industrial Design students at UNNE out of [364](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf). Then one full sheet a week in a school of [5,453](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf). Then one order of 10 sheets from workshops and small businesses. [What each group brings](docs/business-model.md#who-it-is-for-and-what-each-group-brings).

## Business model

NESTRA takes 4% from the buyer and 4% from the seller, only when an order is paid. At published prices that is ARS 4,068 on one shared sheet of MDF and ARS 69,724 on one order of 10 melamine sheets. [The sums](docs/business-model.md#what-nestra-keeps). These are sums and not sales.

## Deep dives

[Technical overview](docs/technical-overview.md) · [Project](docs/project.md) · [Judge's guide](docs/test-guide.md) · [Agents](docs/agents.md) · [Contract](docs/contract.md) · [Security](docs/security.md) · [Field notes](docs/field-notes.md) · [Roadmap](docs/roadmap.md)

What a word means is in the [glossary](docs/glossary.md) and [on the page](https://nestramarket.vercel.app/?lang=en#/glossary). Every document is in the [docs index](docs/README.md).

## How to run it

You need Node 24 and internet. No keys and no settings.

```sh
cd web && npm ci && npm run dev
```

It uses the contracts already on Stellar testnet. For your own contracts on a local network see [Testing](docs/testing.md#your-own-contracts-on-a-local-network).

## Tests

`contracts/nestra` has 71 tests and the four tested contracts have 104. The web has 388 unit tests and 65 simulated browser tests. [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) repeats them on every push. The browser tests ran against the published site on 25 December 2026 and [**20 of 20 passed**](https://github.com/jfacundoayala/nestra/actions/runs/51732735605). GitHub repeats them [every Monday](https://github.com/jfacundoayala/nestra/actions/workflows/published-site.yml).

We broke 151 rules on purpose. The tests caught 149 and another check covers the other two. [Each change](docs/audits/broken-rules.md) · [Commands and counts](docs/testing.md) · [Every claim with its test](docs/claims.md).

## What is real and what is not

| Real | Simulated |
|---|---|
| Contract deposits, refunds and payments on Stellar testnet | Demo people, shops, workshops and prices |
| Your own plan in Cut, opened as a shared sheet with your deposit | The example shop that opens it. Nobody else joins |
| Fingerprint or face account, tested in desktop browsers and not yet on a real phone | The shop saying the goods are ready |
| Page check that pieces fit | Explore shops, Bulk, leftover pieces (Sobrantes) |
| Agent limit enforced by the USDC token's allowance | The practice agent |

Nothing here is audited or used by real buyers yet. From people we have three exploratory conversations and a stated intention. [Full breakdown](docs/technical-overview.md#what-is-real-and-what-is-not) · [Known limits](docs/technical-overview.md#known-limits).

## AI and prior work

All the code in this repository was written during the hackathon. We started on 21 December 2026 in a folder on our own computer, which we cannot show with a link. Public history starts on 23 December 2026 with [commit `4e8ac20`](https://github.com/jfacundoayala/nestra/commit/4e8ac200951416666ab59fedb2218f57ae2f0a0b). It follows a web prototype Lucía made. That prototype's code is not here.

We used AI coding tools, mainly Claude Code and Codex, to write and review code and documents. Lucía designed the logo, colors, type and screens. She prepared the latest version with Codex and we adopted it on 24 December 2026. Inspire can call Google Gemini or Groq if a key is set. The decisions are ours. The logo files are in [docs/brand](docs/brand). [THIRD_PARTY.md](THIRD_PARTY.md) · [LICENSE](LICENSE) · [CONTRIBUTING.md](CONTRIBUTING.md).

## Team

**Lucía Paz and Juan Facundo Ayala have built NESTRA together since day one.** Lucía brought the idea from her own purchase and her creativity from the start. She leads design, product and the visual identity. Juan Facundo leads engineering, product and business. Resistencia, Chaco, Argentina.
