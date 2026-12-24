<p align="center"><img src="docs/images/logo.png" width="104" alt="NESTRA"></p>
<h1 align="center">NESTRA</h1>
<p align="center"><b>Buy what you need. Better prices. Less waste.</b></p>
<p align="center">
  <a href="https://nestramarket.vercel.app"><img alt="Try the demo" src="https://img.shields.io/badge/Try_the_demo-193A86?style=for-the-badge"></a>&nbsp;
  <a href="https://nestramarket.vercel.app/video/nestra-demo-en.mp4"><img alt="Watch the video" src="https://img.shields.io/badge/Watch_the_video-14473C?style=for-the-badge"></a>&nbsp;
  <a href="docs/project.md"><img alt="Project overview" src="https://img.shields.io/badge/Project_overview-14473C?style=for-the-badge"></a>
</p>
<p align="center">
  <a href="https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml"><img alt="The contracts on Stellar are built from this code" src="https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-14473C"></a>
  <a href="https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ"><img alt="The contract on Stellar testnet" src="https://img.shields.io/badge/contract-on_Stellar_testnet-193A86"></a>
</p>

**You need one piece. The shop sells the whole sheet.** NESTRA lets people who never met share that sheet. Each one pays only for their piece and **the person who takes the last spot can lower the price for everyone**.

| | |
|---|---|
| **It is new** | Strangers share one sheet piece by piece and that sheet then counts as one unit of a bigger group order. So the last person to join can lower the price for people they never met. We read seven group-buying projects on Stellar and found none that does it. [What is new](#what-is-new) |
| **It works today** | Make a real purchase on Stellar testnet in two minutes with no wallet and no install. A Soroban contract holds the test USDC and you can sign in with a passkey. [Try it](https://nestramarket.vercel.app) · [One we finished](docs/transactions.md#a-whole-purchase) |
| **It is cheaper** | 18% to 41% less on three shared boards at prices that shops publish today. The buyers are examples and CI repeats the math. [The math](#does-sharing-a-sheet-really-save) |
| **It earns on every order** | The contract takes 4% from the buyer and 4% from the seller. At published prices that is ARS 4,068 on one shared sheet of MDF and ARS 69,724 on one order of 10 sheets. No income yet because it runs on test money. [Business model](#business-model) |
| **People already do it by hand** | Makers in Austin and Vancouver split sheets on forums. Students in our city pooled money to buy fabric. [The cases](docs/business-model.md#who-does-this-by-hand-today) |
| **We cannot take your money** | A contract holds it until you confirm your pickup or the time to report a problem ends. It has no admin key and its code cannot be replaced. [Why Stellar](#why-stellar) |

[![In the demo Emily deposits, the shared sheet fills up and the price drops for everyone](docs/video/nestra-demo.gif)](https://nestramarket.vercel.app/video/nestra-demo-en.mp4)

> Emily needs a 460 × 304 mm piece of board. Cut on its own it costs 22.00 USDC. On NESTRA there is one open spot left on a sheet that Sarah and Mike share. She takes it, the sheet fills up and **the price drops for everyone in the group**. She pays 14.68 and the rest of her deposit goes back to her. The shop that sells the sheet and the workshop that cuts it get paid when she picks up her piece. In the demo she signs in with her fingerprint and never needs a wallet.

*Example figures with Circle's test USDC on Stellar's test network. Prices from real shops are [below](#does-sharing-a-sheet-really-save).*

## Test it in two minutes

No wallet and no install. Every visitor gets their own group order. Each step is a real transaction on Stellar testnet and the page shows its public link.

| | Do this | You see |
|---|---|---|
| 1 | Open **[the last spot](https://nestramarket.vercel.app/#/last-spot)** and tap **Try it without an account**. On a phone it is a little further down. Or tap **Use your fingerprint or face** to sign in with a passkey | One open spot on a sheet three people share |
| 2 | **Deposit 20.00** | The sheet fills up and the price per sheet drops from 43.68 to 40.56 for everyone |
| 3 | **See my order**, **Close the group order**, **Get 5.32 USDC back** | You get back what you did not spend |
| 4 | **Play the shop and say it’s ready** and then **I picked it up** | What the shop, the workshop and NESTRA received. Also a public link for each step and what the network charged |
| 5 | **[Make it fail](https://nestramarket.vercel.app/#/what-if)** | The shop does not have the order ready in time or the group does not fill up. The money comes back in seconds |

**Then check it.**

| | |
|---|---|
| **One finished purchase** | [Deposit 20.00](https://stellar.expert/explorer/testnet/tx/b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed) → [the group closes](https://stellar.expert/explorer/testnet/tx/ff8cf1d488b94062d847e31b523f622fbeed15de0fe009513201da5e899ae2c6) → [5.32 comes back](https://stellar.expert/explorer/testnet/tx/ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c) → [the shop says ready](https://stellar.expert/explorer/testnet/tx/1210d8a9654f432db5bbc48e54ade7722c80db62541ad61094fd54efeb602820) → [one pickup pays the shop 5.99, the workshop 7.56 and NESTRA 1.13](https://stellar.expert/explorer/testnet/tx/2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc). The five steps cost 0.035 XLM |
| **Every other case** | [The shop does not deliver](docs/transactions.md#the-shop-does-not-deliver) · [the group does not fill up](docs/transactions.md#the-group-does-not-fill-up) · [a buyer complains](docs/transactions.md#a-buyer-complains-and-the-arbiter-decides) · [a refund without our site](docs/transactions.md#taking-money-back-without-our-site) · [two orders made by agents](docs/transactions.md#an-ai-agent-buys-with-x402) · [all of them](docs/transactions.md) |
| **The contract** that holds the money | [`CDPDANCH…TM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) on Stellar testnet. No admin key and no upgrade |
| **Is it this code?** | GitHub builds the six contracts from this source and [compares them with the ones on Stellar](https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml). [The hashes](docs/transactions.md#the-code-here-is-the-code-on-stellar) |
| **What a word means** | [The glossary](docs/glossary.md) here and [on the page](https://nestramarket.vercel.app/#/glossary) |
| **Do the tests catch bugs?** | We broke 151 rules on purpose in the four contracts a purchase uses and the tests caught 149. Another check covers the other two. [Each one](docs/audits/broken-rules.md) |
| **What the product does** | [The test or the transaction that proves each claim](docs/claims.md) |
| **Video** under 3 minutes | [English](https://nestramarket.vercel.app/video/nestra-demo-en.mp4) · [Spanish](https://nestramarket.vercel.app/video/nestra-demo-es.mp4) |
| **If the test network is down** | [The same demo as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot). The page offers it automatically |

![Three steps of the demo. One open spot on a shared sheet, the full sheet with a lower price for everyone and where the money went](docs/images/last-spot.png)

**Built in Resistencia, Chaco, Argentina** for Stellar Hacks: Full Orbit. It runs only on the test network with test money. It is not audited.

**Contents** · [The problem](#the-problem) · [How it works](#how-it-works) · [What is new](#what-is-new) · [Why Stellar](#why-stellar) · [Who it is for](#who-it-is-for) · [Business model](#business-model) · [Shops](#shops-with-open-sheets) · [Inspire](#inspire-what-to-make-with-it) · [An extra for your agent](#an-extra-buy-with-your-own-ai-agent) · [Architecture](#architecture) · [How to run it](#how-to-run-it) · [Tests](#tests) · [Real and simulated](#what-is-real-and-what-is-not) · [Known limits](#known-limits)

## The problem

You need one piece but the shop sells the whole sheet. So you overpay for a single cut. Or you buy the whole sheet and the rest ends up stored behind a door. Or you organize a group chat where one person pays first and then chases everybody else for the money.

It happened to Lucía in her first year of Industrial Design. Her team built VÉRTICE, a workstation you can carry with one hand. The leftover pieces she found were too small, so she bought a whole eucalyptus plank about three meters long. She also bought a can of paint for the front of one drawer. A lot of both was left over.

<img src="docs/images/vertice.jpg" width="300" alt="VÉRTICE is a small wooden work table with a green drawer and green legs. Behind it, a board with samples of the wood and the paint">

It happens elsewhere too. On a makers' forum in Austin someone is about to buy a sheet of acrylic, does not need all of it and [asks who wants the other half](https://yo.asmbly.org/t/14462). Another member says yes within the hour. In Vancouver a member used 60% of a sheet and [sold the other 40%](https://talk.vanhack.ca/t/acrylic-sheet-group-buy/11538) to a second one. It does not always work. [On another forum](https://community.glowforge.com/t/split-cost-of-gold-mirror-cast-acrylic-1-8/90736) nobody joined. [What these cases show and what they do not](docs/business-model.md#who-does-this-by-hand-today).

It happens in Resistencia too. In 2025 first-year Industrial Design students at UNNE [pooled their money to buy denim](https://medios.unne.edu.ar/2025/09/19/con-insumos-locales-estudiantes-de-diseno-industrial-confeccionaron-sus-delantales-de-trabajo-y-suenan-con-una-cooperativa) for their work aprons and began to talk about a cooperative for materials. It was fabric and not board. In Buenos Aires [a lumberyard states it as a condition of sale](https://ventremaderas.com/producto/servicio-de-corte-hasta-20-piezas). It cuts what you ask for but the sheet is sold whole.

| You save | How |
|---|---|
| **Money** | You pay only for your piece at the price of someone who buys a lot |
| **Time** | You share one link. You do not collect the money, chase anyone or pay the shop |
| **Space** | No leftover pieces stored at home. You take your piece and nothing else |
| **Material** | One sheet is shared by several people and a leftover piece can become the next project |

### Does sharing a sheet really save?

We compared prices published by Argentine shops on 23 December 2026. In each row the piece bought alone and the full sheet come from the same shop. Cutting and our fee are included but delivery is not. `python scripts/prices.py` repeats the calculations and CI runs it.

| Material | Shared by | Bought alone | With NESTRA | You save |
|---|---|---:|---:|---:|
| **136 × 90 cm of 18 mm melamine** | 4 people with one piece each | ARS 36,278 | **ARS 29,534** | **19%** |
| **The same piece when that sheet joins a group order of 10 sheets** | The same 4 people and 9 more sheets | ARS 36,278 | **ARS 27,016** | **26%** |
| 128.5 × 90 cm of 5.5 mm MDF | 4 people with one piece each | ARS 22,423 | **ARS 13,221** | **41%** |
| 136 × 90 cm of 18 mm MDF | 4 people with one piece each | ARS 33,292 | **ARS 27,462** | **18%** |

**Acrylic is not in the table because its cutting price is still to be confirmed.** At the rate for ordinary board four people would save 35% on a 59 × 59 cm piece. At the rate the same shop charges for delicate boards they would save 27% and the two larger pieces would cost 1% more so we would not list that sheet. [The detail](docs/business-model.md#what-people-really-save).

The prices are published. The people, the cutting plans and the group of 10 sheets are made up. These shops sell both pieces and whole sheets and that is why we can compare. A shop that already sells pieces would earn less with us, so we would start with [shops that sell only whole sheets](docs/business-model.md#why-would-a-shop-say-yes).

It does not always pay off. For small pieces of cheap board the cutting costs more than what you save. A sheet with a lot of empty space saves much less. That is why we list a group order only if every buyer saves at least 4% with the fee included. [Every price, its source and what would change the result](docs/business-model.md#what-people-really-save).

## How it works

1. **A shop publishes** a material with its price for each quantity (`create`).
2. **People join** with whole units (`join`) or with one spot on a shared sheet (`take`). Each one deposits up to a limit they choose.
3. **The sheet counts only when all its spots are paid.** Then the group grows and a bigger group means a lower price for everyone.
4. **The group order closes** (`settle`) and everyone gets back what was not spent (`claim`).
5. **The shop says the goods are ready** (`deliver`). Each buyer picks up and checks their order and then confirms (`confirm`). That single step pays the shop and the workshop.

```mermaid
flowchart LR
    A[Deposit up to your limit] --> B[The group grows, the price drops]
    B --> C{Enough people?}
    C -- No --> R[Everyone gets their money back]
    C -- Yes --> D[Get back what was not spent]
    D --> E{Ready on time?}
    E -- No --> R
    E -- Yes --> F[Pick up and confirm]
    F --> G[Shop and workshop get paid]
```

**If something goes wrong**

| What happens | What the contract does |
|---|---|
| The group does not fill up | Everyone gets all their money back |
| The shop does not have the goods ready in time | Everyone gets all their money back |
| The cut is wrong or there is another problem | The buyer reports it before confirming and only that order is frozen. An arbiter is named before anyone pays and decides whether to refund the buyer or pay the shop. If the arbiter does not answer in time, [the buyer gets the money back](docs/transactions.md#nobody-answers-a-complaint) |
| A buyer disappears after the goods are ready | Anyone can trigger the payment to the shop once the time to report a problem is over |

In this prototype the arbiter is our own team. Who pays for the material when a cut is wrong is something the shop and the workshop have to agree on before a real pilot.

## What is new

**In NESTRA one unit of a group order can belong to several people.** Each one has a spot with its own size, its own share of the price and its own cutting cost.

The idea is proven in another industry. Circuit board makers [put orders from several customers on one panel](https://www.eurocircuits.com/blog/the-history-of-order-pooling/). There one company sets the price and handles the money. We bring it to sheets of wood and acrylic shared by people who do not know each other and a contract holds the money.

Group buying on Stellar exists too. We read the public README of seven projects on 23 December 2026. Some group orders for whole units and some let several people buy equal shares of one item. None starts from a buyer who wants only a piece. That is all we read so we say we did not find it and not that it does not exist.

| | What we found | What NESTRA does |
|---|---|---|
| **What each person buys** | Whole units or an equal share of one item | Whole units or a part of a sheet **with its own size, share of the price and cutting cost** |
| **The price** | Fixed in most of them. In some it drops as the group grows | It drops for everyone as the group grows |
| **The money** | Usually a contract holds it. In one case buyers pay the organizer | A contract holds it until each person picks up their piece |
| **The shared item** | It is an order of its own | **It counts as one unit of a bigger order** |

The new part is the last row. Half a sheet cannot be bought, so the shared sheet joins the group order only when all of its spots are paid. **The person who takes the last spot lowers the price for people they never met** and one pickup pays the shop, the workshop and our fee. In our example with [published prices](#does-sharing-a-sheet-really-save) four people who share a full sheet of melamine pay 19% less. They pay 26% less when that sheet is one of 10 in a group order. Those 7 extra points exist only because the shared sheet counts as one unit.

If you know another project that does this, please open an issue.

## Why Stellar

| Question | Answer |
|---|---|
| Who does not trust whom? | Buyers do not know each other. Nobody wants to send money to a stranger or to be the one holding it |
| Who holds the money? | The contract. NESTRA has no admin key to move it and nobody can change the prices, dates or fee once a group order is published. The workshop is fixed when its first shared sheet opens. If a buyer reports a problem, an arbiter has only two options. They can refund that buyer or pay the shop. In this prototype the NESTRA team holds the arbiter key |
| What releases it? | The buyer's own confirmation or the end of the time to report a problem |
| What if someone lies? | A shop that never marks the goods ready is not paid. If it marks them ready and they are not, the buyer has to report it in time |
| Why not a payment app? | It could work if everybody trusted that company with the money and the math while the price is still changing. Here the rules are fixed before the first deposit and the money comes back even without our site. [We tried it](docs/transactions.md#taking-money-back-without-our-site) |
| What does it cost? | The five steps of [the purchase we published](docs/transactions.md) cost 0.035 XLM in total on the test network. That does not count the opening of the account. The page shows what yours cost |

**Who could NESTRA bring to Stellar?** Students, artists, craftspeople and small workshops. They do not need to know what a wallet is. Their fingerprint or face opens their account and they see prices instead of blockchain words.

| Stellar feature | What it does here |
|---|---|
| Soroban contracts in Rust | Group, price steps, shared sheet, refunds and payments. Six contracts and all of them are checked against this source |
| Smart account with a passkey | An OpenZeppelin smart account opened with [Smart Account Kit](https://github.com/stellar/smart-account-kit) by fingerprint or face. It is the person's NESTRA account. In our test a whole purchase takes two touches, someone else's fingerprint cannot move the money and a new phone finds the account and its purchase |
| Circle's USDC | What people pay with. We have no token of our own |
| x402 and allowances | An AI agent takes a spot with its own money or within a limit its user signed. The money stays protected until the pickup |
| Code that nobody can replace | No admin key and no upgrade. Not even NESTRA can change the rules while your money is inside |

## Who it is for

**Anyone who needs less material than shops sell at a time.** It is a wide audience, so we would reach it in three steps. Each one has its own part in the business.

| Step | Who | Our first goal | What they bring |
|---|---|---|---|
| **1. Try it** | Industrial Design students at UNNE, the public university in Resistencia | **10 people** out of [364 students](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf). That fills two sheets of 4 and starts a third | The proof. We expect them to have the same problem Lucía had. Everyone in a class has the same deadline |
| **2. Fill the sheets** | The whole Architecture, Industrial and Graphic Design school. Then technical schools, artists and makers | **One full sheet a week** in a school of [5,453 students](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf) | Many small orders that fill the sheets. Little money for each one |
| **3. Keep it going** | Furniture workshops, sign shops and small businesses | **One order of 10 sheets.** There were 93 registered furniture companies in Chaco ([2020 data](http://biblioteca.cfi.org.ar/wp-content/uploads/sites/2/2025/01/informe-final-obra-oferta-y-demanda-de-habilidades-digitales-ex-2022-00136476-cfi-gesdc-1.pdf)) | They buy whole sheets and we expect them to buy all year. One order of 10 sheets of melamine leaves about as much as 17 shared sheets of 5.5 mm MDF |

**Everyone in the deal gains something.** The buyer pays only for a piece. The shop sells a full sheet with the money already deposited. The workshop does all the cuts in one job.

We have no customers yet so the first goal is small and easy to measure. Ten students fill two sheets and start a third. The totals above say how many people exist and not how many would buy.

It is not for someone who needs the piece today or who can get a whole sheet cut for free and share it with friends. [What each group is worth and how we would find out if it works](docs/business-model.md#who-it-is-for-and-what-each-group-brings).

## Business model

**NESTRA takes 4% from the buyer and 4% from the seller and only when an order is paid.** Buyers always see one final price. The share is the same for any material. That is about ARS 8,000 of every ARS 100,000 of material at the shop's price before taxes.

| One purchase at published prices | NESTRA's fee |
|---|---:|
| One sheet of 5.5 mm MDF shared by 4 people | ARS 4,068 |
| One sheet of melamine shared by 4 people | ARS 9,087 |
| One order of 10 sheets of melamine | ARS 69,724 |

These are sums and not sales. **The shared sheet brings the people and the big orders bring the income.**

**Why a shop would say yes.** A shop that sells only whole sheets turns away the person who needs one piece. With NESTRA it sells a full sheet it was not selling and the money is already deposited. No shop has confirmed this yet and it is the first thing a pilot has to find out. The [business model](docs/business-model.md) explains who brings the buyers, what it costs to run and where it does **not** work.

## Shops with open sheets

[Explore](https://nestramarket.vercel.app/#/explore) shows how a neighborhood of shops could look. Each one has a sheet, a box or a bucket that 2, 3 or 4 people are filling. There is wood, ceramic tile, marble, acrylic, cardboard and paint from a shared bucket. The sheets for 4 people come first. You see who is waiting, how many people are missing and what you would pay for your part. Take a spot and watch the sheet fill up.

The shops, the people and the prices are made up and nothing is sent to Stellar. The sums are the same ones the contract does. Only the last spot at Taller Norte uses the real contract.

![Three made-up shops with open sheets. Each one shows who is waiting, how many people are missing and what you can make with that material](docs/images/shops.png)

## Inspire: what to make with it

Material is also wasted when nobody knows what to do with it. [Inspire](https://nestramarket.vercel.app/#/inspire) starts from a posted material, a size you need or a leftover piece you have. It works like a chat. Tap what it is for or ask in your own words. It shows the finished object, its cutting plan and the steps. It only suggests ideas whose parts really fit. If the material is not right for that, it says so and explains why.

The published site uses the 25 ideas we wrote. If the server has an API key, an AI adds its own ideas and the same code checks that they fit.

![Inspire shows what you could make with a piece of MDF, with the finished object, the cutting plan and the steps](docs/images/inspire.png)

## An extra: buy with your own AI agent

**NESTRA works fully without any AI.** This is an extra for people who already use an agent. It watches for the last spot so that you do not have to. We have no agent of our own and NESTRA works with the one you already use. There are [two ways](docs/agents.md) to do it.

| | You give it a limit | It has its own money |
|---|---|---|
| Who pays | You. **The agent never holds your money** | The agent pays with [x402](https://x402.org) |
| What you do | One touch to approve this agent, this shop, the most it can spend and the last date | Give it a request that already names you as the owner |
| Who enforces the limit | Stellar. Neither the agent nor NESTRA can go over it | The agent's own wallet |

Either way a contract holds the money until the pickup and only you can confirm it. x402 was made for paying a seller right away. Here the shop is paid when you have your piece. If the spot was taken, the money goes back.

**[Try it with the practice agent](https://nestramarket.vercel.app/#/agent)** if you do not have one. Yours can start at [`/api/agents`](https://nestramarket.vercel.app/api/agents) and can [use the contract to check](docs/agents.md#check-the-address-before-you-pay) the address we tell it to pay.

## Architecture

```mermaid
flowchart LR
    P[Person, with a fingerprint] --> W[Web page]
    W -->|signs and sends| N[(NESTRA contract)]
    A[AI agent] -->|x402 payment| S[Server functions]
    A -->|within its user's limit| L[Permit]
    S --> G[Gate and one mailbox per order]
    L --> G
    G --> N
    N -->|pickup confirmed, or no problem reported in time| T[Shop, workshop, fee]
    N -->|if something fails| B[Back to the buyer]
```

The page talks straight to Stellar. The server code does only two things. It receives orders from agents without ever deciding about the money. It also runs Inspire.

| Folder | What is inside |
|---|---|
| [`contracts/nestra`](contracts/nestra) | The group order. It holds the deposits until the pickup |
| [`contracts/gate`](contracts/gate), [`mailbox`](contracts/mailbox), [`permit`](contracts/permit) | Orders paid by AI agents and a person's limit for theirs |
| [`contracts/demo`](contracts/demo) and [`person`](contracts/person) | Prepare a group order for each visitor and play the other people |
| [`web`](web) | The page. The functions for agents and Inspire are in `web/server` |
| [`scripts`](scripts) | Publish everything with one command and check our savings and fees again |

The decisions behind this are in [Architecture](docs/architecture.md) and [The contract](docs/contract.md).

## How to run it

You need Node 24 and an internet connection. No keys and no settings.

```sh
cd web && npm ci && npm run dev
```

Open the address it prints. It uses the contracts already deployed on Stellar testnet, so every purchase you make is real but uses test money.

| I want… | Command inside `web` |
|---|---|
| A simulation that needs no network | `npm run dev` and then add `?simulation` to the address |
| Everything on a Stellar network running on my computer | See below |

<details>
<summary><b>With your own contracts on a local network</b></summary>

You also need Docker, Rust 1.99.1 with the `wasm32v1-none` target and the Stellar CLI 30.0.1. With another version of Rust the contracts work but they are not byte-for-byte identical to the published ones.

```sh
docker run -d --name nestra-local -p 8000:8000 -e NETWORK_PASSPHRASE='Test SDF Network ; September 2015' stellar/quickstart@sha256:ba6e77efbf5fff3496a3498d27ac0008a0bba62b8d6de49c7d9a2b0cc7a669e5 --local --enable core,rpc,lab,horizon,friendbot
sh scripts/deploy.sh local
cd web && npm ci && VITE_NETWORK=local npm run dev
```

Wait about a minute after the first command until the network answers. On Windows use Git Bash. If the build says "os error 3", the path is too long. Run `export CARGO_TARGET_DIR=C:/t/nestra`.

</details>

**Inspire needs no key.** It shows the 25 ideas we wrote. For ideas made by AI set `GEMINI_API_KEY` in the environment or in `web/.env.local`, which git ignores. [Publishing](docs/publishing.md) has the other settings and how to publish your own copy.

## Tests

101 contract tests and 237 web tests pass. On every push [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) also starts a Stellar network of its own, deploys the contracts and runs the whole demo in a browser with real transactions. It repeats the simulated demo in Safari's engine. With only Node 24 you can run `cd web && npm ci && npm test`.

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

We also test the published site by making real purchases on testnet. **19 of 19 pass** (24 December 2026). GitHub runs these tests [every Monday and when we publish](https://github.com/jfacundoayala/nestra/actions/workflows/published-site.yml).

```sh
cd web && CI=1 SITE=https://nestramarket.vercel.app VITE_NETWORK=testnet npx playwright test chain agent
```

`contracts/build.sh` produces the same files that are on testnet. You can [compare the hashes](docs/transactions.md#the-code-here-is-the-code-on-stellar).

| We say | You can check |
|---|---|
| The last spot lowers the price for everyone | `the_last_place_completes_the_sheet_and_lowers_everyones_price` |
| No money is lost or left over | `any_step_in_any_order_1` to `4` try random steps by anyone in any order and check the money after each one |
| Someone else's fingerprint cannot move your money and what you sign is what you tapped | Tests `A16` and `W3` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts). They also try a Stellar RPC server that lies |
| Two tabs, a lost answer or a network that is down does not confuse the page | Tests `W8` and `W9` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts) |

[All the claims and the proof of each one](docs/claims.md). We also broke 151 rules on purpose and one at a time in the four contracts a purchase uses. The tests caught 149 and another check covers the other two. [Each change and the test that caught it](docs/audits/broken-rules.md). [Our reviews](docs/audits/README.md) say what we found wrong, how we fixed it and what we decided to leave.

## What is real and what is not

| Real | Simulated |
|---|---|
| The contract and every deposit, refund and payment on Stellar's public test network | People, shops, workshops and the prices in the demo |
| The account opened with a fingerprint or face | The shop saying the goods are ready. You tap a button for it |
| The web page's check that the pieces fit | The shops with open sheets in Explore, the offers in Explore and Bulk and the selling or passing on of leftover pieces |
| The limit that you give an agent and that Stellar enforces | The practice agent. The web page runs it and it signs with its own key |
| The sizes, parts and steps of each idea in Inspire | The pictures of the finished objects. They are 3D examples we made and not photos |

## Known limits

- **Not audited.** No real money until an external audit.
- The web page checks that the pieces fit on the sheet. The workshop approves the plan by signing it. The contract can check a plan (`check_layout`) but does not require this check to open a group order.
- The fingerprint account opens on another device only if the phone copies its passkeys there the way Google and Apple do. There is no second key yet. If you lose every copy, you lose the account. Opening it on another device works only if Stellar's public history service is up.
- We have tested everything that uses a fingerprint with a simulated one and not yet on a real phone. We have not confirmed that a published audit covers the exact version of the account we use.
- If a shop says the goods are ready and they are not, a buyer who does not report it in time loses their money.
- A complaint waits for the arbiter, who has no screen yet. In the demo nobody answers and the deadline is about a month away, so the way out is to tap **Problem solved**. We tried [both decisions](docs/transactions.md#a-buyer-complains-and-the-arbiter-decides) and [an arbiter who never answers](docs/transactions.md#nobody-answers-a-complaint) in other purchases from the command line.
- A shop or a workshop cannot publish an order from our page yet. The contract already lets them but the screens do not exist. Today an order is opened by the demo or from the command line.
- If a buyer picks up and never says so, the shop's payment waits until someone asks the contract for it. Anyone can do it once the time to report a problem is over. Nothing does it automatically yet and our page has no button for it.
- You can only pay in USDC for now. Opening the account needs no wallet app, but getting the USDC is still up to you. Paying in pesos is on the [roadmap](docs/roadmap.md#stages).
- Inspire's AI has only been tested with made-up answers and not with a real one yet. The published site shows the 25 ideas we wrote and matches your question by keywords. If it has no idea to suggest, it says so.
- The limit for an agent controls how much it spends and in which shop. It does not control which spot it takes. [What it does not do](docs/agents.md#with-a-limit).
- The owner of an order bought by an agent can confirm the pickup or report a problem on our page only with a NESTRA account. With another wallet they have to call the order's contract directly.
- The published demo depends on the public test network, which can be slow or get reset. Then the page offers [the same demo as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot).
- We have no users, interviews or real purchases yet. What we know and what we only assume is [written down](docs/project.md#11-what-we-know-and-what-we-assume).
- The minimum saving of 4% is our listing rule. CI checks it for everything the page lists. For acrylic it uses the cutting rate for ordinary board. The contract cannot check it because it does not know the price of a single piece.

## AI and prior work

- All the code in this repository was written during the hackathon. We started on 21 December 2026 in a folder on our own computer and the public history starts on 23 December.
- It follows a web prototype that Lucía made to explain the idea. Its look and its texts were our reference. Its code is not here.
- The logo, the colors, the type and the look of every screen are Lucía's design. She prepared the latest version with Codex, another AI coding tool, and we adopted it on 24 December. The logo files are in [docs/brand](docs/brand).
- We used Claude Code to write and review code and documents. The decisions are ours.
- Third-party code is listed in [THIRD_PARTY.md](THIRD_PARTY.md). Our code is under the [MIT license](LICENSE).

## Team

**Lucía Paz** and **Juan Facundo Ayala** have built NESTRA together since the first day. Lucía brought the idea from her own purchase and her creativity from the start. She leads design, product and the visual identity. Juan Facundo leads engineering, product and business. Resistencia, Chaco, Argentina.
