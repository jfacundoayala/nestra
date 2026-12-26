# Technical overview

**Buy what you need. Better prices. Less waste.** With NESTRA people buy materials together. Each one pays only for the part they need and what they do not need goes to somebody else in the group. When the last one joins the price can drop for everyone. A contract on Stellar holds the money until the pickup.

This page is for a judge who wants the depth behind the short README. It has the economics, the architecture, the contract rules, the security model and an honest split between what is real and what is simulated. The story of the project is in [the project, from start to finish](project.md).

## The problem

You need a piece of wood the size of a tray. The board in the shop measures up to 1.83 × 2.75 m, bigger than a door. A piece bought alone usually [costs more per square metre](business-model.md#buying-only-a-part-costs-more-per-square-metre). The whole board leaves you with material you did not need. A group chat makes one person pay first and chase the rest.

It happened to Lucía, our cofounder, [with a project for university](project.md#2-the-problem). Others already [share sheets by hand](business-model.md#who-does-this-by-hand-today).

The hard part is not the discount. It is finding people who need the same material, making their parts fit together, collecting the money and deciding who holds it. That is the work NESTRA does. A shared sheet of wood is the first example, and the contract does not know what the material is.

## The solution

1. **It gathers** orders until the price goes down.
2. **It divides** one unit among several people.
3. **It protects the money.** Nobody in the group holds it, and neither do we.

## One purchase, step by step

In the demo the shop charges 42.00 USDC per sheet from 3 sheets and 39.00 from 5, before the 4% buyer fee. With that fee the buyers pay 43.68 and 40.56, which are the prices the page shows. The people, the shop and the prices are made up. The transactions are real, on the Stellar test network.

| Moment | Sheets that count | Price per sheet with our fee |
|---|---:|---:|
| Two buyers order 2 whole sheets each. Sarah and Mike share another one with a spot still open | 4 | 43.68 |
| Emily deposits 20.00 for the last spot, so the shared sheet is full | 5 | 40.56 |

The price drops for all five buyers. Emily's piece costs 14.68 and she gets 5.32 back. [The seven steps](project.md#4-one-purchase-step-by-step), from the open spot to the pickup.

**Where Emily's 14.68 goes.** When she confirms the pickup 13.56 leave the contract, 5.99 to the shop and 7.56 to the workshop. NESTRA's 1.13 is recorded as a fee and stays in the contract until anyone calls `collect_fees`. To the last decimal 13.5552 of the 14.6848 leave and 1.1296 stay, which is why the rounded parts look one cent apart. In the demo the shop is our own Demo contract.

**Why the shared sheet waits for everyone.** The group order buys whole sheets from the shop. The contract counts it only when all of its spots are paid, so nobody can be left paying for an empty one. Here the full sheet is number 5, where the cheaper price step starts. If the group were still at 3 sheets the price would stay the same.

The five published transactions are in [Transactions](transactions.md#a-whole-purchase). The test that locks these demo numbers is [`the_last_place_completes_the_sheet_and_lowers_everyones_price`](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/contracts/nestra/src/test.rs#L768).

```mermaid
flowchart LR
    A[Deposit up to your limit] --> B[The group grows, the price drops]
    B --> C{Enough people?}
    C -- No --> R[Everyone can take their money back]
    C -- Yes --> D[Get back what was not spent]
    D --> E{Ready on time?}
    E -- No --> R
    E -- Yes --> F[Pick up and confirm]
    F --> G[Shop and workshop get paid]
```

## When something goes wrong

| What happens | What the contract does |
|---|---|
| The group does not reach the minimum | Everyone can take back all their money |
| The shared sheet does not fill up | The people sharing it can take back all their money. The rest of the order can go on |
| The shop does not have the goods ready in time | Everyone can take back all their money |
| The cut is wrong, or there is another problem | The buyer reports it before confirming. Only that buyer's money is frozen. An arbiter, named before anyone pays, decides whether to refund the buyer or pay the shop |
| The arbiter does not answer | The buyer can take the money back. [We tried it](transactions.md#nobody-answers-a-complaint) |
| A buyer does not confirm or report a problem | When the time to report a problem ends, anyone can trigger the payment to the shop |
| The final price is above the limit of someone who ordered whole sheets | That buyer is left out of the order and can take back all their money. [Test](../contracts/nestra/src/test.rs#L111) |
| The workshop's account cannot receive money | The shop is still paid, and the workshop's money is held for it |

Money never moves by itself. Anyone can ask the contract for a refund, and it only goes to its owner.

You can cause several of these yourself in the demo, and report a problem from **My order**. The arbiter has no screen yet. See the [judge's guide](test-guide.md). In this prototype the arbiter is our own team. Who pays for the material when a cut is wrong is something the shop and the workshop have to agree on before a real pilot.

## What is new

**NESTRA is group buying made to pay less and waste less material.** Each one buys the size they need, so one unit can belong to several people. Each spot has its own size, its own share of the price and its own cutting cost. The full unit then counts as one unit of a bigger order.

The idea is proven in another industry. Circuit board makers [put orders from several customers on one panel](https://www.eurocircuits.com/blog/the-history-of-order-pooling/). There one company sets the price and handles the money. We bring it to materials that people who do not know each other buy together, and a contract holds the money.

**How we searched.** On 25 December 2026 we searched the list of this hackathon by keyword. It had 1,067 other entries. A program searched every name and description and the README of 1,045 of them. In at least one of those entries a buyer can take several equal shares of one item. The group purchases we read count whole units or equal shares. In NESTRA one unit belongs to several buyers with pieces of different sizes. [`node scripts/unique.mjs`](../scripts/unique.mjs) repeats the search of names and descriptions on today's list. It does not repeat the search of the READMEs, and an unusual wording can escape both.

**Group buying in this hackathon.** On 26 December 2026 the list had 1,150 other entries. We searched every name and description, and the README of 1,103 of them, for group orders, shared or joint purchases and supplier minimums in English, Spanish and Indonesian. AI tools then read each match. Four are about people or shops buying something together. We left out the ones that split a bill or save money in a group, and the ones that fund a goal. None of the four mentions material that gets cut. Later that day the list had 1,181 different entries. We ran only [`node scripts/unique.mjs`](../scripts/unique.mjs) on that newer list. No other name or description mentions both buying together and material that gets cut.

**On Stellar.** On 25 December we scanned the title, tagline and summary of the 1,007 projects in the Lumenloop directory and searched Stellar Raven's repositories and past hackathon builds. The group-buying projects we found there count whole units. The directory scan was complete. The repository search was ranked and not complete. We did not look at every shop or app in the world. [Two other kinds of group buying next to NESTRA](questions.md#13-group-buying-already-exists-on-stellar-what-is-different).

| What | Where |
|---|---|
| A shared sheet counts only when all its spots are paid | [`complete_count` and `demand_at`](https://github.com/jfacundoayala/nestra/blob/4c7ee03a801a5a29156a03cb1aae54a85b3f5298/contracts/nestra/src/lib.rs#L324-L341) in `contracts/nestra/src/lib.rs`, lines 324 to 336 |
| The group gets the cheapest price step it reaches | [`clearing_price`](https://github.com/jfacundoayala/nestra/blob/4c7ee03a801a5a29156a03cb1aae54a85b3f5298/contracts/nestra/src/lib.rs#L324-L341), lines 339 to 341 |
| The last spot can lower the price. In the demo it does, 43.68 → 40.56 per sheet | [`the_last_place_completes_the_sheet_and_lowers_everyones_price`](https://github.com/jfacundoayala/nestra/blob/4c7ee03a801a5a29156a03cb1aae54a85b3f5298/contracts/nestra/src/test.rs#L602) |
| One more buyer never raises the price | [`one_more_buyer_never_raises_the_price`](../contracts/nestra/src/test.rs#L1295) runs 150 random group orders. After every order and every spot taken the price per sheet is the same or lower. Rounding can make the spot listed last in a cutting plan cost up to 0.0000005 USDC more |

The new part is that the shared sheet counts as one unit of a bigger order. The group buys whole sheets, so the shared sheet joins the group order only when all of its spots are paid. **The person who takes the last spot can lower the price for people they never met.** It happens when the full sheet takes the group past one of the shop's price steps.

What that adds, in our calculation with published prices of melamine. A quarter of a full sheet would cost 18.6% less than the same piece cut alone. It would cost 25.5% less when that sheet is one of 10 in a group order. The 7 extra points exist only because the shared sheet counts as one unit. The group of 10 is made up.

| | Sharing a sheet by hand | A shared sheet in NESTRA |
|---|---|---|
| What each person gets | Any split they agree on | The piece they need |
| What each person pays | Any split they agree on | Their area plus their own cutting |
| Who holds the money | Often one of the buyers | The contract |
| If one person is missing | The others pay more or cancel | The people on that sheet can take their money back and the rest of the order can go on |
| Price for quantity | Stops at that purchase | The sheet joins a larger order |

### How we counted the subjects

Payments, wallets and finance are the most common and typical subjects of this hackathon. That is natural, because they are the base of decentralized finance. The table comes from the public list of the hackathon as it was on 26 December 2026, with 1,150 entries besides ours. It supports [our position](../README.md#blockchain-for-the-real-economy).

| Main subject | Entries |
|---|---:|
| Payments, wallets and spending limits | 674 |
| Escrow for work and services | 137 |
| Lending, yield, trading and other finance | 136 |
| Tools for developers | 109 |
| Public services and other subjects | 66 |
| Trade in physical goods | 24 |
| Not enough text to tell | 4 |

- **Which list.** The 1,150 entries of that moment. More came in later and we did not count their subjects.
- **What we read.** The name, the tagline and the start of the README of each entry. We did not try each product.
- **How.** Each entry got one main subject with written rules. AI tools did the reading twice, separately, and both gave the same subject to 86.6% of the entries. A third reading settled the rest.
- **What to keep in mind.** The border between payments and wallets is soft, so we add them up. An agent that pays counts as payments and an agent with a spending limit counts as wallets. Escrow for work is apart. Payments, wallets and other finance add up to 810 entries (70%). With escrow they are 947 (82%).
- **Physical goods.** 24 entries are mainly about trading them and 36 if every doubtful case counts. Under any main subject 42 entries, or 3.7%, have a physical good, a trade or a place at their centre.

This is a count of subjects. It says nothing about the quality of anybody's work.

## Economics

On Emily's piece the saving is 66% against buying the whole sheet, and 33% against the same piece cut alone. Those are demo prices. [What each figure includes](business-model.md#what-you-gain-is-more-than-the-discount).

With real published prices a quarter of a shared sheet **would cost 17.5% to 41% less** than the same piece cut alone in the three board cases we calculated, with the sheet 97% full. With the cut at ARS 2,500, which one seller quoted by chat, the range is 15% to 37%. This is a calculation from published prices. [`python scripts/prices.py`](../scripts/prices.py) repeats the math. Sources and acrylic are in [the business model](business-model.md#what-people-really-save).

NESTRA takes 4% from the buyer and 4% from the seller, only when an order is paid. At published prices:

| One purchase | NESTRA's fee |
|---|---:|
| One sheet of 5.5 mm MDF shared by 4 people | ARS 4,068 |
| One sheet of melamine shared by 4 people | ARS 9,087 |
| One order of 10 sheets of melamine | ARS 69,724 |

Those fee figures are also printed by `scripts/prices.py` and listed in [what NESTRA keeps](business-model.md#what-nestra-keeps). They are sums from published prices.

Who it is for, in three steps, is in [the business model](business-model.md#who-it-is-for-and-what-each-group-brings). First goal: 12 students of Industrial Design, Graphic Design and Architecture at UNNE, in [a pilot](pilot.md) after the hackathon.

## Architecture

The page talks straight to Stellar. The server has three functions. One is for AI agents and the other two run Inspire. None of them decides where the money goes.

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

**The money and the rules live on Stellar. The page shows and helps, but does not decide.** If the page is down, the contract still gives everyone what is theirs. There is no database. Open purchases, open spots and balances are read from the contract. The folders, the accounts and the server functions are in [Architecture](architecture.md).

### The six contracts on testnet

| Piece | Identifier | Holds money |
|---|---|---|
| NESTRA | [`CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) | Yes, until the pickup |
| Demo | [`CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ`](https://stellar.expert/explorer/testnet/contract/CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ) | Test USDC for visitors |
| Gate | [`CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ`](https://stellar.expert/explorer/testnet/contract/CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ) | No |
| Permit | [`CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX`](https://stellar.expert/explorer/testnet/contract/CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX) | No |
| Mailbox | Wasm `e3a1fe4883f067176af60f0a04ab98e28a432a196ef8adb3cec400fec44f25a9` | Only on the way, one instance per agent order |
| Person | Wasm `c7c1d5e36e806f19e0e3cff1a1d8b2b55f84fdbfe12c441233fdb9caae69165a` | Test USDC for demo people |

[Verification run 51842942854](https://github.com/jfacundoayala/nestra/actions/runs/51842942854) built all six from this source and compared them with testnet. None of them can be replaced or upgraded after they are deployed.

## Contract rules

[`contracts/nestra`](../contracts/nestra) holds the deposits of a group order and decides who receives them. It has no administrator and cannot be upgraded.

Life of a purchase: `create` opens it. Buyers `join` or `take`. Anyone can `settle`. The shop `deliver`s. The buyer `confirm`s or `dispute`s. Anyone can `claim` a refund, or `release` payment after the time to report a problem. Full function table, price formula, limits and deadlines: [The contract](contract.md).

All amounts are integers in the smallest unit of USDC, which has 7 decimal places. NESTRA's part is a subtraction, so the parts always add up to exactly what the buyer paid. A full shared unit counts as one. The cheapest price step applies only among buyers whose limit covers it.

The contract does not know whether the goods really exist. It trusts the shop's "ready" message, and gives buyers time to report a problem. `open_shared` receives the area of each spot and its share of the cutting. It never sees where the pieces go, so by itself it does not prove that they fit. `check_layout` proves it when asked and stores nothing. When you open your own sheet the page sends the plan to `check_layout` first and calls `open_shared` only if it passes. Nothing in the contract ties the two calls together. The contract does not check that a purchase saves the buyer money.

## Security model

**NESTRA has not been audited and runs only on Stellar testnet.** Do not use it with real money.

| Who | Can | Cannot |
|---|---|---|
| Buyer | Deposit, confirm the pickup, report a problem and get back what is theirs | Leave after depositing, before the purchase closes |
| Shop | Publish, choose the workshop, say the goods are ready | Be paid before the buyer confirms, the time to report a problem ends or the arbiter decides in its favor |
| Workshop | Open shared sheets in purchases where the shop chose it | Change a sheet after opening it |
| Arbiter | Decide one reported problem: approve the payment, as in any order, or refund that buyer | Send the money anywhere else, or touch other orders |
| NESTRA | Receive its fee | Move deposits, change the rules or replace the contract |
| Anyone | Close a finished purchase, send a refund to its owner, trigger an overdue payment | Choose where the money goes |

What must never break: what comes in equals what goes out plus what is still held. Nobody pays more than their limit. An order is paid or refunded, never both. Every deposit has a date by which it can leave, unless the account that must receive it can never hold USDC again. The money can only reach the buyer, the shop, the workshop or NESTRA's fee account.

On testnet the NESTRA team holds the arbiter key, so whoever uses the demo trusts us in a dispute. The arbiter can only choose between the buyer and the shop. It cannot take the money. Before mainnet the arbiter has to be someone independent, in a new contract. Neither exists yet. The full threat notes are in [Security](security.md). Reviews found three serious problems, all fixed before or at publish time. They do not replace an external audit. [What we found](audits/reviews.md).

## Why Stellar

Strangers pay before anyone knows if the group will fill up, and somebody has to hold that money. Here a contract does, with rules that nobody can change, us included. **[Why a blockchain, and why Stellar](why-stellar.md)** has the full answer, with the costs, who pays the network and what a database could not give.

- **USDC.** Every amount stays in dollars while the group fills up.
- **Low fees.** The five published steps cost 0.035 XLM, less than half a US cent. That order used a fingerprint account and its deposit alone cost 0.027. The page adds up the fees of your own five steps, so it can show another figure. One run without an account cost 0.015 on 25 December 2026, so this is what one run cost and not a fixed price.
- **Accounts opened with a fingerprint or face.** Nobody installs a wallet or writes down secret words. We tested it in desktop browsers with a simulated fingerprint.
- **Allowances and x402.** An AI agent can take a spot within a limit its user signed, or with its own money.
- **Public transactions.** Every payment and refund can be checked.

The rules are fixed before the first deposit, and people can take their money back even without our site. [We tried it](transactions.md#taking-money-back-without-our-site).

## Shops, Inspire, and agents

[Shops with open sheets](shops.md) are a simulation, except the last spot at Taller Norte. [Inspire](inspire.md) suggests only ideas whose parts fit.

**Why agents.** The last spot can open while the buyer is not looking. An agent can take it [in two ways](agents.md), and both work on testnet with one fixed demo spot.

- **With a limit.** The person signs how much, until when and in which shop. The agent never holds the money.
- **With x402.** The agent pays the deposit from its own test USDC. The payment goes to a contract made for that order and not to the shop. Our server is the x402 facilitator.

If the agent names its user as the owner, only that person can confirm the pickup or report a problem. NESTRA works fully without any AI.

## What is real and what is not

| Real | Simulated |
|---|---|
| The contract and every deposit, refund and payment on Stellar's public test network | People, shops, workshops and the prices in the demo |
| The account opened with a fingerprint or face. Tested in desktop browsers with a simulated fingerprint | The shop saying the goods are ready. You tap a button for it |
| Your own plan in Cut, shared by link on testnet. Two people deposit from their own accounts and each one pays for their part | The example shop of that sheet and the buyer of the other one. Whoever opens the sheet plays the shop |
| The web page's check that the pieces fit | The shops with open sheets in Explore, except the last spot at Taller Norte, the offers in Explore and Bulk and the selling or passing on of leftover pieces |
| The limit that you give an agent. The USDC token's allowance enforces the amount and the date | The practice agent. The web page runs it and it signs with its own key |
| The sizes, parts and steps of each idea in Inspire | The pictures of the finished objects. They are 3D examples we made and not photos. The samples of the materials, also the ones you can turn, are 3D material renders made by [`scripts/material_samples.py`](../scripts/material_samples.py) and not photos either. For twelve surfaces the render uses photographs of real ones that are free to use (CC0). The ideas made of denim and leather use two of them too. The only photo of a real object is VÉRTICE, the table Lucía's team built |

| We know | How |
|---|---|
| A quarter of a full shared sheet would cost 17.5% to 41% less than the same piece cut alone in the three cases we calculated. It is a calculation | [Published shop prices](business-model.md#what-people-really-save), read on 23 December 2026 |
| One fixed order works from deposit to pickup on Stellar testnet | [Transactions](transactions.md) and [CI run 51842942887](https://github.com/jfacundoayala/nestra/actions/runs/51842942887) |
| On 24 December 2026 Lucía talked with her three teammates and one person outside the team. The four told her they would use NESTRA. The pilot starts after the hackathon | [Field notes](field-notes.md) and [what we know and what we assume](project.md#11-what-we-know-and-what-we-assume) |

## Known limits

- **Testnet.** NESTRA runs on Stellar testnet with test USDC. An external security audit comes before real money.
- The web page checks that the pieces fit on the sheet, and the contract checks the same plan with `check_layout` when you open your own sheet. The workshop approves the spots by signing `open_shared`, which has their areas and not the plan. Tying the plan to the purchase needs a new contract. It is on the [roadmap](roadmap.md#finish-what-is-open).
- We have tested everything that uses a fingerprint with a simulated one in desktop browsers. We have not tested a real Android phone or iPhone, nor getting an account back on a new one. An account has one key. The account contract has functions to add and remove keys, `add_signer` and `remove_signer`, but our page offers no way to use them and we have not tried it.
- Stellar archives the data that nobody renews. Every deadline of a purchase ends before its data can be archived, because every step that changes one renews it for 110 days or more and the longest one lasts 104. Those 110 days assume [a ledger about every 5 seconds](https://developers.stellar.org/docs/networks/resource-limits-fees), the network's target today. Validators can vote to change it. The 110 days cover the 104 as long as ledgers take 4.73 seconds or more on average. Money that nobody claims for months after that needs its data restored first and we have not tested it. A new fingerprint account lasts less. On testnet it is archived after about 7 days without use and the record of its key after about 30. Archived is not deleted, and a later transaction can [restore it](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival). We have not tested restoring one of our accounts.
- If the answer to a payment gets lost, the page keeps the public number of that transaction in the browser and asks for it before it sends anything else, also after a reload. A browser that does not keep data forgets it when the page closes. The steps that prepare a demo purchase are not kept, because they move no money of yours.
- `/api/agents` prepares one purchase at a time in each server and writes how long each part took. Two servers that start together can still prepare one each.
- A complaint waits for the arbiter, who on testnet is our own team. In the demo nobody answers and the deadline is about a month away, so the way out is to tap **Problem solved and I picked it up**. We tried [both decisions](transactions.md#a-buyer-complains-and-the-arbiter-decides) and [an arbiter who never answers](transactions.md#nobody-answers-a-complaint) in other purchases from the command line. Once the arbiter's time is over `resolve` answers `TooLate`. The arbiter can no longer decide and the buyer can take the money back.
- Today an order is opened by the demo, by the Cut screen with a throwaway account as an example shop, or from the command line.
- If a buyer picks up and never says so, the shop's payment waits until someone asks the contract for it. Anyone can do it once the time to report a problem is over.
- You pay in USDC. Opening the account needs no wallet app. Paying in pesos is on the [roadmap](roadmap.md).
- Inspire suggests ideas of an AI that fit your piece. If the AI does not answer, it matches your question by keywords against the 42 ideas we wrote. If it has no idea to suggest, it says so.
- The limit for an agent controls how much it spends and in which shop. [Agents](agents.md#with-a-limit).
- The published demo depends on the public test network, which can be slow or get reset. Then the page offers [the same demo as a simulation](https://nestramarket.vercel.app/?simulation&lang=en#/last-spot).
- Lucía's three teammates and one person outside the team told her they would use NESTRA. The pilot starts after the hackathon. [Field notes](field-notes.md).
- The pilot starts with shops that sell and cut in the same place, or with a workshop very near. Bringing shops on board comes after the hackathon. [Where we start](business-model.md#where-we-start).
- The minimum saving of 4% is our listing rule. CI checks it for everything the page lists. For acrylic it uses the cutting rate for ordinary board.

## Tests

81 tests pass in `nestra`. That makes 114 contract tests. The web has 1,185 unit tests. [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) repeats them on every pull request and every push to main. Commands, Safari counts and the claim map are in [Testing](testing.md). Every public claim and its proof is in [claims](claims.md).
