<p align="center"><img src="docs/images/logo.png" width="104" alt="NESTRA"></p>
<h1 align="center">NESTRA</h1>
<p align="center"><b>Buy just what you need, at a better price, without wasting material.</b></p>
<p align="center">
  <a href="https://nestramarket.vercel.app"><img alt="Try the demo" src="https://img.shields.io/badge/Try_the_demo-B33A24?style=for-the-badge"></a>&nbsp;
  <a href="https://nestramarket.vercel.app/video/nestra-demo-en.mp4"><img alt="Watch the video" src="https://img.shields.io/badge/Watch_the_video-3B211D?style=for-the-badge"></a>&nbsp;
  <a href="docs/project.md"><img alt="The whole project" src="https://img.shields.io/badge/The_whole_project-8A6A3F?style=for-the-badge"></a>
</p>
<p align="center">
  <a href="https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml"><img alt="The contracts on Stellar are built from this code" src="https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-8A6A3F"></a>
  <img alt="Stellar testnet" src="https://img.shields.io/badge/network-Stellar_testnet-3B211D">
</p>

[![The demo: Emily pays in, the shared sheet is completed and the price drops for everyone](docs/video/nestra-demo.gif)](https://nestramarket.vercel.app/video/nestra-demo-en.mp4)

> Emily needs a piece of board, 460 × 304 mm. Cut on its own it costs 22.00 USDC. On NESTRA there is one open spot left on a sheet that Sarah and Mike share. She takes it, the sheet is complete, and **the price drops for everyone in the group**. She pays 14.68 and the rest of her deposit goes back to her. The shop and the workshop get paid when she picks up her piece. She signs in with her fingerprint, and never has to learn what a blockchain is.

*Example figures. The demo uses Circle's USDC on the Stellar test network, which is not real money. Real shop prices are [below](#does-sharing-a-sheet-really-save).*

## Test it in two minutes

No wallet, no install. Every visitor gets their own purchase, with real operations on the test network.

| | Do this | You see |
|---|---|---|
| 1 | Open **[the last spot](https://nestramarket.vercel.app/#/last-spot)** and tap **Try it without an account** (on a phone, a little further down), or enter with your fingerprint | One open spot on a sheet three people share |
| 2 | **Pay in 20.00** | The sheet fills up and the price drops from 43.68 to 40.56 per sheet, for everyone |
| 3 | **See my purchase**, **Close the purchase**, **Take back 5.32** | What you did not spend is back with you |
| 4 | **Simulate the shop's notice**, then **I picked it up** | What the shop, the workshop and NESTRA received, a public link for each step, and what the network charged |
| 5 | **[Make it fail](https://nestramarket.vercel.app/#/what-if)** | The shop does not deliver, or the group does not fill up, and the money comes back in seconds |

**Then check it.**

| | |
|---|---|
| **The contract** that holds the money | [`CDPDANCH…TM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) on Stellar testnet |
| **Is it this code?** | GitHub builds the contracts from this source and [compares them with the ones on Stellar](https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml). [The hashes](docs/transactions.md#the-code-here-is-the-code-on-stellar) |
| **Finished purchases** | [One that went well, refunds, complaints and two orders made by agents](docs/transactions.md), with a link for each operation |
| **Every claim here** | [The test or the operation that proves it](docs/claims.md) |
| **Video**, under 3 minutes | [English](https://nestramarket.vercel.app/video/nestra-demo-en.mp4) · [Spanish](https://nestramarket.vercel.app/video/nestra-demo-es.mp4) |
| **If the test network is down** | [The same visit as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot). The page offers it on its own |

![Three steps of the demo: one open spot on a shared sheet, the sheet complete with the price lower for everyone, and where the money went](docs/images/last-spot.png)

**Built in Resistencia, Chaco, Argentina,** for Stellar Hacks: Full Orbit. Test network only, test money, not audited.

**Contents** · [The problem](#the-problem) · [How it works](#how-it-works) · [What is new](#what-is-new) · [Why Stellar](#why-stellar) · [Who it is for](#who-it-is-for) · [Business model](#business-model) · [Inspire](#inspire-what-to-make-with-it) · [An extra: your agent](#an-extra-buy-with-your-own-ai-agent) · [Architecture](#architecture) · [How to run it](#how-to-run-it) · [Tests](#tests) · [Real and simulated](#what-is-real-and-what-is-not) · [Known limits](#known-limits)

## The problem

You need a piece and the shop sells the sheet. So you overpay for a loose cut, or you buy the whole sheet and the rest ends up behind a door, or you organise a group chat where one person fronts the money and chases everybody else.

It happened to Lucía. She planned the cuts of her first Industrial Design project by hand, and two large offcuts are still at her house. It happens elsewhere too: in a makers' forum in Austin, a member needs [half a sheet of acrylic, and another one takes the other half](https://yo.asmbly.org/t/local-acrylic-supplier/9038); in Vancouver, somebody [organises a group order of plywood](https://talk.vanhack.ca/t/baltic-birch-plywood-group-buy/15471) to share the delivery.

| You save | How |
|---|---|
| **Money** | You pay for your part only, at the price of someone who buys a lot |
| **Time** | You share one link. You do not collect the money, chase anyone or pay the shop |
| **Space** | No leftover board waiting at home. You take your piece and nothing else |
| **Material** | One sheet is shared by several people, and an offcut can become the next project |

### Does sharing a sheet really save?

We compared prices published by Argentine shops on 23 December 2026. In each row the loose piece and the full sheet come from the same shop. Cutting and our fee are included, delivery is not. `python scripts/prices.py` repeats the sums, and CI runs it.

| Material | Shared by | Loose piece | With NESTRA | You save |
|---|---|---:|---:|---:|
| **Melamine 18 mm, 180 × 90 cm** | 3 people, one piece each | ARS 48,015 | **ARS 37,926** | **21%** |
| **The same piece, when that sheet joins a group of 10** | The same 3 people, and 9 more sheets | ARS 48,015 | **ARS 34,569** | **28%** |
| MDF 5.5 mm, 100 × 90 cm | 6 people, pieces of different sizes. They save 6% to 32%, and this is the largest | ARS 17,450 | **ARS 11,827** | **32%** |
| MDF 18 mm, 180 × 90 cm | 3 people, one piece each | ARS 44,062 | **ARS 35,164** | **20%** |
| Acrylic 3 mm, 59 × 59 cm | 6 people. Four take this size and save 35%, two take 119 × 59 cm and save 5% | ARS 49,500 | **ARS 32,026** | **35%**, to be confirmed |

**For acrylic, the price of the cutting is still to be confirmed.** San Francisco, the shop our cutting price comes from, has a dearer rate for delicate boards. With it, the four small pieces save 27% and the two large ones cost 1% more, so we would not list that sheet. And two people who buy one piece of 120 × 60 cm from the acrylic shop and halve it pay about the same as with us.

The prices are published. The people, the cutting plans and the group of 10 sheets are made up. These shops sell both pieces and whole sheets, which is why we can compare. A shop that already sells pieces would earn less with us, so we would start with [shops that sell only whole sheets](docs/business-model.md#why-would-a-shop-say-yes).

It does not always pay off. For small pieces of cheap board, cutting costs more than what you save, and a sheet that is not nearly full saves much less. That is why we list a purchase only if every buyer saves at least 4%, fee included. [Every price, its source and what would change the result](docs/business-model.md#what-people-really-save).

## How it works

1. **A shop publishes** a material with its price for each quantity (`create`).
2. **People join** with whole units (`join`) or with one spot on a shared sheet (`take`). Each one deposits up to a limit they choose.
3. **The sheet counts only when all its spots are paid.** Then the group grows, and a bigger group means a lower price for everyone.
4. **The purchase closes** (`settle`) and everyone takes back what was not spent (`claim`).
5. **The shop says the goods are ready** (`deliver`). Each buyer checks their part and confirms (`confirm`). That single step pays the shop and the workshop.

```mermaid
flowchart LR
    A[Deposit up to your limit] --> B[The group grows, the price drops]
    B --> C{Enough people?}
    C -- No --> R[Everything goes back]
    C -- Yes --> D[Take back what was not spent]
    D --> E{Ready on time?}
    E -- No --> R
    E -- Yes --> F[Pick up and confirm]
    F --> G[Shop and workshop get paid]
```

**If something goes wrong**

| What happens | What the contract does |
|---|---|
| The group does not fill up | Everyone gets everything back |
| The shop does not have the goods ready in time | Everyone gets everything back |
| The cut is wrong, or something else is | The buyer reports it before confirming, and only that order is frozen. An arbiter, known beforehand, chooses between refunding and paying. If they do not answer in time, [the buyer takes the money back](docs/transactions.md#nobody-answers-a-complaint) |
| A buyer disappears after the goods are ready | Once the time to complain is over, anyone can trigger the payment to the shop |

In this prototype the arbiter is our own team. Who pays for the material of a bad cut is something the shop and the workshop have to agree on before a real pilot.

## What is new

Group buying on Stellar already exists. This is what we found in the README of each project on 23 December 2026:

| | Holds the money until delivery | The price drops for everyone as the group grows | Several people own parts of one item | That item counts as one unit of a bigger order |
|---|---|---|---|---|
| [SorobanPool](https://github.com/SorobanPool/sorobanpool-contracts) | Yes | Yes | No, whole units | No |
| [Kajora Pools](https://github.com/gsmart2k/kajora-pools) | Yes | No, each share has a fixed price | Yes, in equal shares | No |
| [SplitOrbit](https://github.com/3371403449/splitorbit) | No, buyers pay the organiser | Yes | The total price is split in equal parts | No |
| A group chat | One person holds it | If the organiser passes it on | By hand | By hand |
| **NESTRA** | Yes | Yes | Yes, **each part with its own size, weight in the price and cutting cost** | **Yes** |

The new part is the last column. Half a sheet cannot be bought, so the shared sheet joins the group order only when all of its spots are paid. **The person who takes the last spot lowers the price for people they never met,** and one pickup pays the shop, the workshop and our fee. [With published prices](#does-sharing-a-sheet-really-save), sharing a sheet of melamine saves 21%, and joining a group of 10 with it takes that to 28%.

We also read [Stellar Bazaar](https://github.com/Stellar-Bazaar/stellar-bazaar-core), [Kontena](https://github.com/Idolomart/Kontena), [PasabuySafe](https://github.com/Vallywi/PasabuySafe) and [Colectiva](https://github.com/EdwinSotto123/colectiva-stellar). They group whole units or slots with a fixed price. In their READMEs we found none where one unit is shared in parts of different sizes.

If you know another project that does this, please open an issue.

## Why Stellar

| Question | Answer |
|---|---|
| Who does not trust whom? | Buyers do not know each other, and nobody wants to send money to a stranger or to be the one holding it |
| Who holds the money? | The contract. NESTRA has no admin key to move it, and nobody can change the prices, dates or fee once a purchase is published. The workshop is fixed when its first shared sheet opens. If a buyer complains, an arbiter chooses between two exits only: refund that buyer or pay the shop. In this prototype the NESTRA team holds the arbiter key |
| What releases it? | The buyer's own confirmation, or the end of the time to complain |
| What if someone lies? | A shop that never marks the goods ready is not paid. If it marks them ready and they are not, the buyer has to report it in time |
| Why not a payment app? | It could work, if everybody trusted that company with the money and the maths while the price is still changing. Here the rules are fixed before the first deposit, and the money comes back even without our site. [We tried it](docs/transactions.md#taking-money-back-without-our-site) |
| What does it cost? | The five steps of [the purchase we published](docs/transactions.md) cost 0.035 XLM together, on the test network. The page shows what yours cost |

**Who NESTRA could bring to Stellar:** students, artists, craftspeople and small workshops, who do not need to know what a wallet is. Their fingerprint or face opens their account, and they see prices, not blockchain words.

| Piece of Stellar | What it does here |
|---|---|
| Soroban contract | Group, price steps, shared sheet, refunds and payments |
| Smart account with fingerprint or face | It is the person's NESTRA account. In our test, a whole purchase takes two touches, another finger moves nothing, and a new phone finds the account and its purchase |
| USDC | What people pay with. We have no token of our own |
| x402 and allowances | An AI agent takes a spot, with its own money or within a limit its person signed. The money stays protected until the pickup |
| The network's own market | It turns test XLM into USDC, so the demo can refill itself |
| Events | Every step can be followed from outside |

## Who it is for

Anyone who needs less material than what is sold: Architecture, Industrial and Graphic Design students, technical schools, art, crafts, small businesses and small workshops. The shop sells a full sheet with the money already deposited. The workshop does all the cuts in one job.

We would start with one school, one material, one pickup point and one closing day a week, so that people who do not know each other end up on the same sheet. [How we would find out if it works](docs/business-model.md#who-brings-the-buyers).

## Business model

4% from the buyer and 4% from the seller, only when a purchase goes through. Buyers always see one final price. With the published prices above, NESTRA would earn ARS 4,738 on a sheet of MDF 5.5 mm, before taxes. Why a shop would say yes, who brings the buyers, what it costs to run and where it does **not** work are in the [business model](docs/business-model.md).

## Inspire: what to make with it

Material is also wasted when nobody knows what to do with it. [Inspire](https://nestramarket.vercel.app/#/inspire) starts from a material in the market, a size you need or an offcut you have. Say what it is for, or ask in your own words. It shows the finished thing, its cutting plan and the steps, and only ideas whose parts really fit. If the material is wrong for that, it says so and why.

The published site uses the 21 ideas we wrote. With a key in the server, an AI adds its own, and the same code checks that they fit.

![Inspire: what you could make with a piece of MDF, with the finished object, the cutting plan and the steps](docs/images/inspire.png)

## An extra: buy with your own AI agent

What NESTRA does is save material, money and time. An agent is one more way of saving time: it watches for the last spot so that you do not have to. We have no agent of our own. We open the door to the one you already use, in [two ways](docs/agents.md):

| | You give it a limit | It has its own money |
|---|---|---|
| Who pays | You. **The agent never holds your money** | The agent, with [x402](https://x402.org) |
| What you do | One touch: this agent, this shop, up to this much, until this date | Give it a request that already names you as the owner |
| Who keeps the limit | Stellar. Neither the agent nor NESTRA can go over it | The agent's own wallet |

In both, the money waits in a contract until the pickup, and only you can confirm it. x402 was made for paying a seller at once; here the shop is paid when you have your piece. If the spot was taken, the money goes back.

**[Try it with the practice agent](https://nestramarket.vercel.app/#/agent)**, without having one. Yours can start at [`/api/agents`](https://nestramarket.vercel.app/api/agents), and can [check with the contract](docs/agents.md#check-the-address-before-you-pay) the address we tell it to pay.

## Architecture

```mermaid
flowchart LR
    P[Person, with a fingerprint] --> W[Web page]
    W -->|signs and sends| N[(NESTRA contract)]
    A[AI agent] -->|x402 payment| S[Server functions]
    A -->|within a person's limit| L[Permit]
    S --> G[Gate and one mailbox per order]
    L --> G
    G --> N
    N -->|pickup confirmed, or time to complain over| T[Shop, workshop, fee]
    N -->|if something fails| B[Back to the buyer]
```

The page talks straight to Stellar. The server code is only the door for agents, which never decides about the money, and Inspire.

| Folder | What is inside |
|---|---|
| [`contracts/nestra`](contracts/nestra) | The purchase. It holds the deposits until the pickup |
| [`contracts/gate`](contracts/gate), [`mailbox`](contracts/mailbox), [`permit`](contracts/permit) | Orders paid by AI agents, and a person's limit for theirs |
| [`contracts/demo`](contracts/demo), [`person`](contracts/person) | Prepare a purchase for each visitor and play the other people |
| [`web`](web) | The page, and in `web/server` the functions for agents and Inspire |
| [`scripts`](scripts) | Publish everything with one command, and repeat our prices and fees |

The decisions behind this are in [Architecture](docs/architecture.md) and [The contract](docs/contract.md).

## How to run it

You need Node 24 and an internet connection. No keys and no settings.

```sh
cd web && npm ci && npm run dev
```

Open the address it prints. It uses the contracts already published on Stellar testnet, so every purchase you make is real, with test money.

| I want… | Command, inside `web` |
|---|---|
| A simulation that needs no network | `npm run dev`, and add `?simulation` to the address |
| Everything on a Stellar network inside my computer | See below |

<details>
<summary><b>With your own contracts, on a local network</b></summary>

You also need Docker, Rust 1.99.1 with the `wasm32v1-none` target and the Stellar CLI 30.0.1. With another version of Rust the contracts work, but they are not byte for byte the published ones.

```sh
docker run -d --name nestra-local -p 8000:8000 -e NETWORK_PASSPHRASE='Test SDF Network ; September 2015' stellar/quickstart@sha256:ba6e77efbf5fff3496a3498d27ac0008a0bba62b8d6de49c7d9a2b0cc7a669e5 --local --enable core,rpc,lab,horizon,friendbot
sh scripts/deploy.sh local
cd web && npm ci && VITE_NETWORK=local npm run dev
```

Wait about a minute after the first command, until the network answers. On Windows, use Git Bash. If the build says "os error 3", the path is too long: `export CARGO_TARGET_DIR=C:/t/nestra`.

</details>

**Inspire with AI is optional.** It uses Google's Gemini and needs a key, only in the server: `GEMINI_API_KEY` in the environment or in `web/.env.local`, which git ignores. Without it, Inspire shows the ideas we wrote. A key without billing is enough. Concept pictures are paid, so they are off unless the server has `INSPIRE_PICTURES=on`.

To publish your own copy, see [Publishing](docs/publishing.md).

## Tests

```sh
sh contracts/build.sh                             # Rust 1.99.1, wasm32v1-none and Stellar CLI 30.0.1
(cd contracts/nestra && cargo test --locked)      # 68 pass
(cd contracts/demo && cargo test --locked)        # 8 pass
(cd contracts/gate && cargo test --locked)        # 9 pass
(cd contracts/permit && cargo test --locked)      # 16 pass
(cd web && npm test)                              # 204 pass
(cd web && npx playwright install chromium)       # the first time
(cd web && CI=1 VITE_NETWORK=none npm run e2e)    # 25 pass, the simulated demo in a browser
```

And against the published site, making real purchases on testnet: **19 of 19 pass** (23 December 2026). GitHub runs them [every Monday, and when we publish](https://github.com/jfacundoayala/nestra/actions/workflows/published-site.yml).

```sh
cd web && CI=1 SITE=https://nestramarket.vercel.app VITE_NETWORK=testnet npx playwright test chain agent
```

`contracts/build.sh` produces the same files that are on testnet. You can [compare the hashes](docs/transactions.md#the-code-here-is-the-code-on-stellar).

| We say | You can check |
|---|---|
| The last spot lowers the price for everyone | `the_last_place_completes_the_sheet_and_lowers_everyones_price` |
| No money is lost or left over | `any_step_in_any_order_1` to `4`: random steps by anyone, in any order, and the money is checked after each one |
| Another finger cannot move your money, and what you sign is what you tapped | Tests `A16` and `W3` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts), with a lying network node |
| Two tabs, a lost answer or a network that is down do not confuse the page | Tests `W8` and `W9` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts) |

[All the claims, each with its proof](docs/claims.md). We also broke 151 rules on purpose, one at a time, in the four contracts a purchase uses. The tests noticed 149, and the other two repeat another check. [Each change and the test that caught it](docs/audits/broken-rules.md). What we found wrong, how we fixed it and what we decided to leave is in [our reviews](docs/audits/README.md).

## What is real and what is not

| Real | Simulated |
|---|---|
| The contract, every deposit, refund and payment, on Stellar's public test network | People, shops, workshops and the prices in the demo |
| The account opened with a fingerprint or face | The shop's notice that the goods are ready: you tap it |
| The check that parts fit, done by the web page | Offers in Explore and Bulk, and selling or giving away offcuts |
| The limit you give an agent, kept by Stellar | The practice agent: this page plays it, with a key of its own |
| The sizes, parts and steps of each idea in Inspire | The pictures of the finished objects: 3D examples we made, not photos |

## Known limits

- **Not audited.** No real money until an external audit.
- The web page checks that the parts fit on the sheet. The workshop approves the plan by signing it. The contract can check a plan (`check_layout`) but does not demand it to open a purchase.
- The fingerprint account opens on another device only if the phone copies its passkeys there, as Google and Apple do. There is no second key yet: lose every copy and you lose the account. Opening it there needs Stellar's public history to be up.
- We have tested the fingerprint with a simulated one, not yet on a real phone, and we have not confirmed that a published audit covers the exact version of the account we use.
- If a shop says the goods are ready and they are not, a buyer who does not report it in time loses.
- A complaint waits for the arbiter, who has no screen yet. In the demo nobody answers, and the deadline is about a month away, so the way out is to tap **It is solved**. We tried [both decisions](docs/transactions.md#a-buyer-complains-and-the-arbiter-decides) and [an arbiter who never answers](docs/transactions.md#nobody-answers-a-complaint) in other purchases, from the command line.
- NESTRA does not exchange pesos for USDC.
- Inspire's AI has only been tested with made-up answers, not with a real one yet. The published site shows the 21 ideas we wrote, and understands a question by its words: if it has no idea for something, it says so.
- The limit for an agent controls how much it spends and in which shop, not which spot it takes. [What it does not do](docs/agents.md#with-a-limit).
- The owner of an order bought by an agent can confirm or complain on our page only with a NESTRA account. With another wallet, they sign on the order contract.
- The published demo depends on the public test network, which can be slow or get reset. Then the page offers [the same visit as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot).
- We have no users, interviews or real purchases yet. What we know and what we only assume is [written down](docs/project.md#11-what-we-know-and-what-we-assume).
- The 4% minimum saving is our listing rule. CI checks it for everything the page lists, and for acrylic it uses the cutting rate for ordinary board. The contract cannot, because it does not know the price of the loose piece.

## AI and prior work

- All the code in this repository was written during the hackathon, from 21 December 2026. We worked in a folder on our own computer first, and the public history starts on 23 December.
- It follows a web prototype that Lucía made to explain the idea. Its look and its texts were our reference. Its code is not here.
- We used Claude Code to write and review code and documents. The decisions are ours.
- Third-party code is listed in [THIRD_PARTY.md](THIRD_PARTY.md). Our code is under the [MIT licence](LICENSE).

## Team

**Lucía Paz**, design and product. **Facundo Ayala**, engineering and business. Resistencia, Chaco, Argentina.
