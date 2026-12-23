<p align="center"><img src="docs/images/logo.png" width="104" alt="NESTRA"></p>
<h1 align="center">NESTRA</h1>
<p align="center"><b>Buy just what you need, at a better price, without wasting material.</b></p>
<p align="center">
  <a href="https://nestramarket.vercel.app"><img alt="Try the demo" src="https://img.shields.io/badge/Try_the_demo-B33A24?style=for-the-badge"></a>&nbsp;
  <a href="docs/video/nestra-demo-en.mp4"><img alt="Watch the video" src="https://img.shields.io/badge/Watch_the_video-3B211D?style=for-the-badge"></a>&nbsp;
  <a href="docs/project.md"><img alt="The whole project" src="https://img.shields.io/badge/The_whole_project-8A6A3F?style=for-the-badge"></a>
</p>
<p align="center">
  <a href="docs/transactions.md">Every transaction</a> ·
  <a href="docs/test-guide.md">Test guide</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="docs/security.md">Security</a> ·
  <a href="AGENTS.md">For coding agents</a>
</p>

[![The demo: Emily pays in, the shared sheet is completed and the price drops for everyone](docs/video/nestra-demo.gif)](docs/video/nestra-demo-en.mp4)

> Emily needs a piece of board, 460 × 304 mm. Cut on its own it costs 22.00 USDC. On NESTRA there is one open spot left on a sheet that Sarah and Mike share. She takes it, the sheet is complete, and **the price drops for all five buyers**. She pays 14.68 and the rest of her deposit goes back to her. The shop and the workshop get paid when she picks up her piece. She signs in with her fingerprint, and never has to learn what a blockchain is.

*Example figures. The demo uses Circle's USDC on the Stellar test network, which is not real money.*

| You save | How |
|---|---|
| **Money** | You pay for your part only, at the price of someone who buys a lot |
| **Time** | You do not have to find people, collect the money or pay everyone |
| **Space** | No leftover board waiting at home. You take your piece and nothing else |
| **Material** | One sheet is shared by several people, and an offcut can become the next project |

## See it working

| | |
|---|---|
| **Try it**, no wallet needed | **[nestramarket.vercel.app](https://nestramarket.vercel.app)** |
| **Go straight to** | [The last spot](https://nestramarket.vercel.app/#/last-spot) · [Make it fail](https://nestramarket.vercel.app/#/what-if) · [Inspire](https://nestramarket.vercel.app/#/inspire) · [An extra: buy with your agent](https://nestramarket.vercel.app/#/agent) |
| **Video**, under 3 minutes | [English](docs/video/nestra-demo-en.mp4) · [Spanish](docs/video/nestra-demo-es.mp4). GitHub plays it on the file's page |
| **The contract** that holds the money | [`CDPDANCH…TM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) on Stellar testnet |
| **Is it the same code?** | GitHub builds the contracts from this source and [compares them with the ones on Stellar](https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml). [The six hashes](docs/transactions.md#the-code-here-is-the-code-on-stellar) |
| **Full purchases**, step by step | [A purchase, three refunds, a complaint decided by the arbiter and two orders made by agents](docs/transactions.md), with a link for each operation |
| **Everything explained** | [The project, from start to finish](docs/project.md) |

![Three steps of the demo: one open spot on a shared sheet, the sheet complete with the price lower for everyone, and where the money went](docs/images/last-spot.png)

**Built in Resistencia, Chaco, Argentina,** for Stellar Hacks: Full Orbit. Test network only, test money, not audited.

**Contents** · [The problem](#the-problem) · [Try it](#try-it-in-one-minute) · [How it works](#how-it-works) · [What is new](#what-is-new) · [Why Stellar](#why-stellar) · [Who it is for](#who-it-is-for) · [Business model](#business-model) · [An extra: your agent](#an-extra-buy-with-your-own-ai-agent) · [Architecture](#architecture) · [How to run it](#how-to-run-it) · [Tests](#tests) · [Check our claims](#check-our-claims) · [Real and simulated](#what-is-real-and-what-is-not) · [Known limits](#known-limits)

## The problem

You need a piece and the shop sells the sheet. So you overpay for a loose cut, or you buy the whole sheet and the rest ends up behind a door, or you organise a group chat where one person fronts the money and chases everybody else.

It happened to Lucía. She planned the cuts of her first Industrial Design project by hand, and two large offcuts are still at her house.

**Does sharing a sheet really save?** We compared prices published by Argentine shops on 23 December 2026. In each row the loose piece and the full sheet come from the same shop. Cutting and our fee are included, delivery is not. `python scripts/prices.py` repeats the sums.

| Material | Shared by | Loose piece | With NESTRA | You save |
|---|---|---:|---:|---:|
| Acrylic 3 mm, 59 × 59 cm | 6 people, 8 pieces: two of them take two | ARS 49,500 | **ARS 32,143** | **35%** |
| MDF 5.5 mm, 100 × 90 cm | 6 people, pieces of different sizes. They save 6% to 32%, and this is the largest | ARS 17,450 | **ARS 11,827** | **32%** |
| MDF 18 mm, 180 × 90 cm | 3 pieces | ARS 44,062 | **ARS 35,164** | **20%** |

The shop with the cutting price we use charges almost double for delicate boards. If that applied to acrylic, it would save 27% and not 35%. [Every price and its source](docs/business-model.md#where-each-price-comes-from).

It does not always pay off. For small pieces of cheap board, cutting costs more than what you save. That is why our rule is to list a purchase only if it saves buyers at least 4%, fee included.

## Try it in one minute

1. Open [nestramarket.vercel.app](https://nestramarket.vercel.app) and tap **Enter as Emily**. The page opens in the language of your browser; the **ES / EN** button switches it.
2. Tap **Enter with your fingerprint or face**, or **Try it without an account**.
3. Tap **Pay in 20.00**. Watch the sheet fill up and the price drop from 43.68 to 40.56 per sheet, for everyone.
4. Tap **See my purchase**, **Close the purchase** and **Take back 5.32**.
5. Tap **Simulate the shop's notice**, which a real shop would send, and then **I picked it up**. See what the shop, the workshop and NESTRA received.

Every visitor gets their own purchase.

**Then make it fail.** Open [What if something goes wrong?](https://nestramarket.vercel.app/#/what-if) and make the shop not deliver, or the group not fill up. The deadlines last seconds, and you watch the money come back. You can also drag one part onto another and ask the contract to check the cutting plan.

**And open [Inspire](https://nestramarket.vercel.app/#/inspire),** to know what to do with any material. In small, everything in the market already says what it is for and shows three things to make with it. Here you have the whole tool: start from a posted material, from one you need or from a piece you have left over, and say what it is for or ask in your own words. You see the finished thing, the cutting plan and the steps to make it, and only ideas whose parts really fit. If the material is not right for what you ask, it says so and why.

![Inspire: what you could make with a piece of MDF, with the finished object, the cutting plan and the steps](docs/images/inspire.png)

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
| A buyer reports a problem | Only that order is frozen. A neutral person, known beforehand, decides between paying and refunding. If they do not answer, the buyer gets the money back |
| A buyer disappears after the goods are ready | Once the time to complain is over, anyone can trigger the payment to the shop |

## What is new

Group buying on Stellar exists: [SorobanPool](https://github.com/SorobanPool) pools orders for whole units, and [SplitOrbit](https://github.com/3371403449/splitorbit) unlocks group discounts with each buyer paying the organiser directly. In NESTRA the contract holds the money, and **one unit can belong to several people**. Each spot has its own owner, its own weight in the price and its own cutting cost. The sheet joins the group order only when every spot is paid, so the last person to arrive lowers the price for people they never met.

We have not found another Stellar project that does this. If you know one, please open an issue.

## Why Stellar

| Question | Answer |
|---|---|
| Who does not trust whom? | Buyers do not know each other, and nobody wants to send money to a stranger or to be the one holding it |
| Who holds the money? | The contract. NESTRA has no admin key to move it, and nobody can change the prices, dates or fee once a purchase is published. The workshop is fixed when its first shared sheet opens. If a buyer complains, an arbiter chooses between two exits only: refund that buyer or pay the shop. In this prototype the NESTRA team holds the arbiter key |
| What releases it? | The buyer's own confirmation, or the end of the time to complain |
| What if someone lies? | A shop that never marks the goods ready is not paid. If it marks them ready and they are not, the buyer has to report it in time |
| Why not a payment app? | The price changes until the group closes, and one sheet has several owners. Whoever holds the money has to do that maths, in public |

**What NESTRA brings to Stellar:** students, artists, craftspeople and small workshops who have never opened a wallet. Their fingerprint or face opens their account, and they see prices in USDC, not blockchain words.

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

## Business model

4% from the buyer and 4% from the seller, only when a purchase goes through. Buyers always see one final price. With the published prices above, NESTRA would earn ARS 4,738 on a sheet of MDF 5.5 mm and ARS 19,780 on a sheet of acrylic, before taxes. Why a shop would say yes, who brings the buyers, what it costs to run and where it does **not** work are in the [business model](docs/business-model.md).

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

| Folder | What is inside |
|---|---|
| [`contracts/nestra`](contracts/nestra) | The purchase. It holds the deposits until the pickup |
| [`contracts/demo`](contracts/demo) and [`contracts/person`](contracts/person) | Prepare a purchase for each visitor and play the other people |
| [`contracts/gate`](contracts/gate) and [`contracts/mailbox`](contracts/mailbox) | The door for orders paid with x402. Each order has its own mailbox, which holds a payment only until it is used or sent back |
| [`contracts/permit`](contracts/permit) | A person's limit for their agent: which one, in which shop, how much and until when. It holds no money |
| [`web/server`](web/server) | What AI agents talk to: open spots, price and receipt |
| [`web`](web) | The screens. `layout` plans the cuts, `purchase` does the price maths, `data` has the ideas of Inspire, `stellar` talks to the network |
| [`scripts/idea_pictures.py`](scripts/idea_pictures.py) | Draws the finished objects of Inspire, with Blender |
| [`scripts/deploy.sh`](scripts/deploy.sh) | Publishes everything with one command |

The page talks straight to Stellar. The server code is only the door for agents, which never decides about the money, and Inspire. The decisions behind this are in [Architecture](docs/architecture.md) and [The contract](docs/contract.md).

## How to run it

You need Node 24 and an internet connection. No keys and no settings.

```sh
cd web && npm ci && npm run dev
```

Open the address it prints. It uses the contracts already published on Stellar testnet, so every purchase you make is real, with test money.

| I want… | Command, inside `web` |
|---|---|
| A simulation that needs no network | `VITE_NETWORK=none npm run dev` |
| Everything on a Stellar network inside my computer | See below |

<details>
<summary><b>With your own contracts, on a local network</b></summary>

You also need Docker, Rust with the `wasm32v1-none` target and the Stellar CLI 30.0.1.

```sh
docker run -d --name nestra-local -p 8000:8000 -e NETWORK_PASSPHRASE='Test SDF Network ; September 2015' stellar/quickstart:testing --local --enable core,rpc,lab,horizon,friendbot
sh scripts/deploy.sh local
cd web && npm ci && VITE_NETWORK=local npm run dev
```

Wait about a minute after the first command, until the network answers. On Windows, use Git Bash. If the build says "os error 3", the path is too long: `export CARGO_TARGET_DIR=C:/t/nestra`.

</details>

**Inspire with AI is optional.** It uses Google's Gemini and needs a key, only in the server: `GEMINI_API_KEY` in the environment or in `web/.env.local`, which git ignores. Without it, Inspire shows the ideas we wrote. A key without billing is enough. Concept pictures are paid, so they are off unless the server has `INSPIRE_PICTURES=on`.

To publish your own copy, see [Publishing](docs/publishing.md).

## Tests

```sh
sh contracts/build.sh                             # Rust, wasm32v1-none and Stellar CLI 30.0.1
(cd contracts/nestra && cargo test --locked)      # 68 pass
(cd contracts/demo && cargo test --locked)        # 8 pass
(cd contracts/gate && cargo test --locked)        # 9 pass
(cd contracts/permit && cargo test --locked)      # 16 pass
(cd web && npm test)                              # 163 pass
(cd web && npx playwright install chromium)       # the first time
(cd web && CI=1 VITE_NETWORK=none npm run e2e)    # 14 pass, the simulated demo in a browser
```

And against the published site, making real purchases on testnet: **13 of 13 pass** (23 December 2026).

```sh
cd web && CI=1 SITE=https://nestramarket.vercel.app VITE_NETWORK=testnet npx playwright test chain agent
```

`contracts/build.sh` produces the same files that are on testnet. You can [compare the hashes](docs/transactions.md#the-code-here-is-the-code-on-stellar).

## Check our claims

| Claim | Where |
|---|---|
| The last spot lowers the price for everyone | `the_last_place_completes_the_sheet_and_lowers_everyones_price` |
| If the group fails or the shop is late, everything goes back | `failed_campaign_refunds_everything`, `undelivered_purchase_returns_everything` |
| A complaint freezes one order and no other | `a_complaint_freezes_only_that_order` |
| A forgotten payment still reaches the shop | `forgetting_the_payment_does_not_give_the_goods_away` |
| The money comes back even without our site | [A refund made with Stellar's command line](docs/transactions.md#taking-money-back-without-our-site) |
| No money is lost or left over | `any_step_in_any_order_1` to `4`: random steps by anyone, in any order, and the money is checked after each one. Also `random_campaigns_1` to `4` and `random_shared_purchases` |
| Before the fingerprint, the web checks that the operation is exactly what you tapped | [`web/src/stellar/guard.test.ts`](web/src/stellar/guard.test.ts), and test `W3` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts), where a lying network node is stopped |
| You can make a purchase fail and see the money come back | Test `W5` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts) |
| The contract refuses a cutting plan with overlapping parts | Test `A18` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts) |
| When an agent buys, only its person confirms or complains | Test `G10` in [`web/e2e/agent.spec.ts`](web/e2e/agent.spec.ts) |
| Another finger cannot move your money | Test `A16` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts) |
| A new phone with the same fingerprint opens the account and finds the purchase, without a server of ours | Test `W7` in [`web/e2e/chain.spec.ts`](web/e2e/chain.spec.ts) |
| An agent can buy with the official x402 client | Test `A14` in [`web/e2e/agent.spec.ts`](web/e2e/agent.spec.ts) |
| An agent with a limit buys alone, never holds the money, and Stellar refuses what goes over the limit | Tests `A19` and `G11` in [`web/e2e/agent.spec.ts`](web/e2e/agent.spec.ts), and [`contracts/permit/src/test.rs`](contracts/permit/src/test.rs) |
| That agent cannot buy from itself, and its person finds what it bought | `the_agent_cannot_buy_from_itself`, `the_person_finds_what_was_bought` |
| A lost answer from the network does not make you buy twice | [`web/src/stellar/client.test.ts`](web/src/stellar/client.test.ts) |
| The address an agent pays is the one the contract gives | Test `A14` in [`web/e2e/agent.spec.ts`](web/e2e/agent.spec.ts) |
| If the network fails, an agent that paid is never told "nothing was charged" | [`web/server/agents.test.ts`](web/server/agents.test.ts) |
| A short, late or repeated x402 payment goes back | [`contracts/gate/src/test.rs`](contracts/gate/src/test.rs) |
| A link to a contract that is not ours is not shown as an order | [`web/src/stellar/order.test.ts`](web/src/stellar/order.test.ts) |
| Every idea in Inspire fits its material | [`web/src/data/ideas.test.ts`](web/src/data/ideas.test.ts), [`web/server/inspire.test.ts`](web/server/inspire.test.ts) |
| Every material in the market shows what can be made with it | Tests `I8` in [`web/src/data/ideas.test.ts`](web/src/data/ideas.test.ts) and `A21` in [`web/e2e/emily.spec.ts`](web/e2e/emily.spec.ts) |
| Inspire says no to what is not safe or cannot be made with that material | [`web/src/data/wish.test.ts`](web/src/data/wish.test.ts), and test `A20` in [`web/e2e/emily.spec.ts`](web/e2e/emily.spec.ts) |

We also broke 151 rules of the contracts on purpose, one at a time. The tests noticed 149, and the other two repeat another check. [Each change and the test that caught it](docs/audits/broken-rules.md).

What we found wrong, how we fixed it and what we decided to leave is in [our reviews](docs/audits/README.md).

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
- The fingerprint account opens on another device only if the phone copies its passkeys there, as Google and Apple do. There is no second key yet: lose every copy and you lose the account.
- We have tested the fingerprint with a simulated one, not yet on a real phone, and we have not confirmed that a published audit covers the exact version of the account we use.
- If a shop says the goods are ready and they are not, a buyer who does not report it in time loses.
- A complaint waits for the arbiter, who has no screen yet. In the demo nobody answers, and the deadline is about a month away, so the way out is to tap **It is solved**. We made [both decisions in two other purchases](docs/transactions.md#a-buyer-complains-and-the-arbiter-decides), from the command line.
- NESTRA does not exchange pesos for USDC.
- Inspire's AI has only been tested with made-up answers, not with a real one yet. The published site shows the 21 ideas we wrote, and understands a question by its words: if it has no idea for something, it says so.
- The limit for an agent controls how much it spends and in which shop, not which spot it takes. [What it does not do](docs/agents.md#with-a-limit).
- The owner of an order bought by an agent can confirm or complain on our page only with a NESTRA account. With another wallet, they sign on the order contract.
- The published demo depends on the public test network. If it is busy or gets reset, use the simulation.
- We have no users, interviews or real purchases yet. What we know and what we only assume is [written down](docs/project.md#11-what-we-know-and-what-we-assume).
- The 4% minimum saving is our listing rule. The code does not enforce it yet.

## AI and prior work

- All the code in this repository was written during the hackathon, from 21 December 2026. We worked in a folder on our own computer first, and the public history starts on 23 December.
- It follows a web prototype that Lucía made to explain the idea. Its look and its texts were our reference. Its code is not here.
- We used Claude Code to write and review code and documents. The decisions are ours.
- Third-party code is listed in [THIRD_PARTY.md](THIRD_PARTY.md). Our code is under the [MIT licence](LICENSE).

## Team

**Lucía Paz**, design and product. **Facundo Ayala**, engineering and business. Resistencia, Chaco, Argentina.
