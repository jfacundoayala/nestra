# Technical overview

One place for a judge who wants the full depth behind the short README: the problem, the economics, the architecture, the contract rules, the security model, and an honest split between what is real and what is simulated.

Shorter pages go deeper into each part: [project](project.md), [architecture](architecture.md), [the contract](contract.md), [security](security.md), [business model](business-model.md), [agents](agents.md), [shops](shops.md), [Inspire](inspire.md), [testing](testing.md), [claims](claims.md).

## The problem

You need one piece, but the shop sells the whole sheet. A sheet is the large flat board of MDF, wood or acrylic that shops sell whole, up to 1.83 × 2.75 m, bigger than a door. It does not fit in a car and you cannot cut it at home, so a workshop cuts it on a big saw. You have three options, and each one costs you something.

| What people do | What they lose |
|---|---|
| Buy a single cut piece | They pay more per centimeter |
| Buy the whole sheet | The rest ends up stored behind a door |
| Organize a group chat | One person pays first and then chases the others for the money |

It happened to Lucía in her first year of Industrial Design. Her team built VÉRTICE, a workstation you can carry with one hand. The leftover pieces she found were too small, so she bought a whole 0.90 × 2.40 m board of 15 mm eucalyptus. She also bought a can of paint for the front of one drawer. A lot of both was left over.

As Lucía recalls it, with no receipts, the wood cost about ARS 70,000 and transport about ARS 20,000. The shop made the 12 cuts at no charge. Close to half of the board was left over. [Field notes](field-notes.md).

The hard part is not the discount. It is finding people who need the same material, fitting their pieces on one sheet, collecting the money and deciding who holds it. That is the work NESTRA does.

Public cases of people who already share a sheet by hand, and what those cases do not prove, are in [the business model](business-model.md#who-does-this-by-hand-today).

## The solution

1. **It gathers** orders until the price goes down.
2. **It divides** one unit among several people.
3. **It protects the money.** Nobody in the group holds it, and neither do we.

| Who | Today | With NESTRA |
|---|---|---|
| Buyer | Overpays or is left with waste | Pays only for their piece, and knows from the start the most it can cost |
| Shop | Several promises by message | One sale, with the money already deposited |
| Workshop | Three separate small jobs | One full sheet with one cutting plan |

## One purchase, step by step

This is the example in the demo. People, shops and prices are made up. The transactions are real, on the Stellar test network.

Each sheet costs 42 USDC if the group buys 3 or more, and 39 if it buys 5 or more.

1. A sign shop and a small business order 2 sheets each. That makes 4.
2. Sarah and Mike share another sheet. One spot is still open.
3. Emily finds it. Her piece, 460 × 304 mm, fits exactly. She deposits her limit: 20.00.
4. The sheet is full, so it counts. **Now there are 5 sheets, and the price drops for the five people in the group order**, from 43.68 to 40.56 per sheet with our fee.
5. The group order closes. Emily's piece costs 14.68 and she gets 5.32 back. Cut on its own it would have cost 22.00.
6. The shop says the goods are ready.
7. Emily picks up her piece and confirms, and the shop and the workshop get paid for it. If she forgets, they can be paid when the time to report a problem ends.

**Where Emily's 14.68 goes.** When she confirms the pickup 13.56 leave the contract, 5.99 to the shop and 7.56 to the workshop. NESTRA's 1.13 is recorded as a fee and stays in the contract until anyone calls `collect_fees`. To the last decimal 13.5552 of the 14.6848 leave and 1.1296 stay, which is why the rounded parts look one cent apart. In the demo the shop is our own Demo contract.

**Why the shared sheet waits for everyone.** Half a sheet cannot be bought. The contract counts it only when all of its spots are paid, so nobody can be left paying for an empty one. That is also why the last spot can lower the price for everyone. Here it does, because the full sheet is sheet number 5 and the shop's price step starts at 5. If the group were still at 3 sheets the price would stay the same.

The five published transactions are in [transactions](transactions.md#a-whole-purchase). The test that locks these demo numbers is [`the_last_place_completes_the_sheet_and_lowers_everyones_price`](https://github.com/jfacundoayala/nestra/blob/f753403354ea4d4ff278f12bba402d2c6dc030ae/contracts/nestra/src/test.rs#L660).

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

## When something goes wrong

| What happens | What the contract does |
|---|---|
| The group does not reach the minimum | Everyone gets all their money back |
| The shared sheet does not fill up | The people sharing it get all their money back |
| The shop does not have the goods ready in time | Everyone gets all their money back |
| The cut is wrong, or there is another problem | The buyer reports it before confirming. Only that buyer's money is frozen. An arbiter, named before anyone pays, decides whether to refund the buyer or pay the shop |
| The arbiter does not answer | The buyer gets the money back. [We tried it](transactions.md#nobody-answers-a-complaint) |
| A buyer does not confirm or report a problem | When the time to report a problem ends, anyone can trigger the payment to the shop |
| The workshop's account cannot receive money | The shop is still paid, and the workshop's money is held for it |

You can cause several of these yourself in the demo, and report a problem from **My order**. The arbiter has no screen yet. See the [judge's guide](test-guide.md). In this prototype the arbiter is our own team. Who pays for the material when a cut is wrong is something the shop and the workshop have to agree on before a real pilot.

## What is new

**In NESTRA one unit of a group order can belong to several people.** Each one has a spot with its own size, its own share of the price and its own cutting cost.

The idea is proven in another industry. Circuit board makers [put orders from several customers on one panel](https://www.eurocircuits.com/blog/the-history-of-order-pooling/). There one company sets the price and handles the money. We bring it to sheets of wood and acrylic shared by people who do not know each other and a contract holds the money.

We do not claim that nobody else does this. We did not make a list of other designs that a judge could check, so we show the rule in our own code.

| What | Where |
|---|---|
| A shared sheet counts only when all its spots are paid | [`complete_count` and `demand_at`](https://github.com/jfacundoayala/nestra/blob/4c7ee03a801a5a29156a03cb1aae54a85b3f5298/contracts/nestra/src/lib.rs#L324-L341) in `contracts/nestra/src/lib.rs`, lines 324 to 336 |
| The group gets the cheapest price step it reaches | [`clearing_price`](https://github.com/jfacundoayala/nestra/blob/4c7ee03a801a5a29156a03cb1aae54a85b3f5298/contracts/nestra/src/lib.rs#L324-L341), lines 339 to 341 |
| The last spot can lower the price. In the demo it does, 43.68 → 40.56 per sheet | [`the_last_place_completes_the_sheet_and_lowers_everyones_price`](https://github.com/jfacundoayala/nestra/blob/4c7ee03a801a5a29156a03cb1aae54a85b3f5298/contracts/nestra/src/test.rs#L602) |
| One more buyer never raises the price | [`one_more_buyer_never_raises_the_price`](../contracts/nestra/src/test.rs#L1187) runs 150 random group orders. After every order and every spot taken the price per sheet is the same or lower. Rounding can make the spot listed last in a cutting plan cost up to 0.0000005 USDC more |

The new part is that the shared sheet counts as one unit of a bigger order. Half a sheet cannot be bought, so the shared sheet joins the group order only when all of its spots are paid. **The person who takes the last spot can lower the price for people they never met.** It happens when the full sheet takes the group past one of the shop's price steps. One pickup pays the shop and the workshop and sets our fee aside. In our calculation with published prices, four people who each take a quarter of a full sheet of melamine would pay 18.6% less than for the same piece cut alone. They would pay 25.5% less when that sheet is one of 10 in a group order. Those 7 extra points exist only because the shared sheet counts as one unit. The group of 10 is made up.

## Economics

A quarter of a shared sheet **would cost 17.5% to 41% less** than the same piece cut alone in the three board cases we calculated, with the sheet 97% full. With the cut at ARS 2,500, which one seller quoted by chat, the range is 15% to 37%. This is a calculation and not a saving measured with real users. A thick board that is only 75% full saves nothing. [`python scripts/prices.py`](../scripts/prices.py) repeats the math. Sources, acrylic, and cases where sharing does not pay are in [the business model](business-model.md#what-people-really-save).

NESTRA takes 4% from the buyer and 4% from the seller, only when an order is paid. At published prices:

| One purchase | NESTRA's fee |
|---|---:|
| One sheet of 5.5 mm MDF shared by 4 people | ARS 4,068 |
| One sheet of melamine shared by 4 people | ARS 9,087 |
| One order of 10 sheets of melamine | ARS 69,724 |

Those fee figures are also printed by `scripts/prices.py` and listed in [what NESTRA keeps](business-model.md#what-nestra-keeps). They are sums, not sales. No shop has confirmed the fee yet.

Who it is for, in three steps, is in [the business model](business-model.md#who-it-is-for-and-what-each-group-brings). First goal: 10 Industrial Design students at UNNE.

## Architecture

The page talks straight to Stellar. The server code has three functions. One lists the open spot for agents and takes their x402 payments. It verifies and settles each payment itself and pays its network fee, but the contract decides where the money goes. The other two run Inspire and its optional pictures.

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

| Folder | What is inside |
|---|---|
| [`contracts/nestra`](../contracts/nestra) | The group order. It holds the deposits until the pickup |
| [`contracts/gate`](../contracts/gate), [`mailbox`](../contracts/mailbox), [`permit`](../contracts/permit) | Orders paid by AI agents and a person's limit for theirs |
| [`contracts/demo`](../contracts/demo) and [`person`](../contracts/person) | Prepare a group order for each visitor and play the other people |
| [`web`](../web) | The page. The functions for agents and Inspire are in `web/server` |
| [`scripts`](../scripts) | Publish everything with one command and check our savings and fees again |

**The money and the rules live on Stellar. The page shows and helps, but does not decide.** If the page is down, the contract still gives everyone what is theirs. There is no database. Open purchases, open spots and balances are read from the contract. The longer architecture notes, including accounts and server functions, are in [Architecture](architecture.md).

### The six contracts on testnet

| Piece | Identifier | Holds money |
|---|---|---|
| NESTRA | [`CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ`](https://stellar.expert/explorer/testnet/contract/CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ) | Yes, until the pickup |
| Demo | [`CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ`](https://stellar.expert/explorer/testnet/contract/CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ) | Test USDC for visitors |
| Gate | [`CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ`](https://stellar.expert/explorer/testnet/contract/CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ) | No |
| Permit | [`CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX`](https://stellar.expert/explorer/testnet/contract/CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX) | No |
| Mailbox | Wasm `e3a1fe4883f067176af60f0a04ab98e28a432a196ef8adb3cec400fec44f25a9` | Only on the way, one instance per agent order |
| Person | Wasm `c7c1d5e36e806f19e0e3cff1a1d8b2b55f84fdbfe12c441233fdb9caae69165a` | Test USDC for demo people |

[Verification run 51732581974](https://github.com/jfacundoayala/nestra/actions/runs/51732581974) built all six from this source and compared them with testnet. None of them can be replaced or upgraded after they are deployed.

## Contract rules

[`contracts/nestra`](../contracts/nestra) holds the deposits of a group order and decides who receives them. It has no administrator and cannot be upgraded.

Life of a purchase: `create` opens it. Buyers `join` or `take`. Anyone can `settle`. The shop `deliver`s. The buyer `confirm`s or `dispute`s. Anyone can `claim` a refund, or `release` payment after the time to report a problem. Full function table, price formula, limits and deadlines: [The contract](contract.md).

All amounts are integers in the smallest unit of USDC, which has 7 decimal places. NESTRA's part is a subtraction, so the parts always add up to exactly what the buyer paid. A full shared unit counts as one. The cheapest price step applies only among buyers whose limit covers it.

The contract does not know whether the goods really exist. It trusts the shop's "ready" message, and gives buyers time to report a problem. It does not require a cutting plan. `check_layout` checks one when asked. It does not check that a purchase saves the buyer money.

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

What must never break: what comes in equals what goes out plus what is still held. Nobody pays more than their limit. An order is paid or refunded, never both. Every deposit has a date by which it can leave. The money can only reach the buyer, the shop, the workshop or NESTRA's fee account.

In this prototype the NESTRA team holds the arbiter key. That is a conflict of interest: NESTRA earns its fee only if the shop is paid. The full threat notes are in [Security](security.md). Reviews found three serious problems, all fixed before or at publish time. They do not replace an external audit. [What we found](audits/reviews.md).

## Why Stellar

The question is who holds the money of people who do not know each other, while the price is still changing. With a normal transfer somebody has to, and everybody else has to trust them. Here a contract does, with rules that nobody can change, us included.

- **USDC**, so every amount stays in dollars while the group fills up.
- **Low network fees**, so the payment for a 14-dollar piece can be split among three recipients. The five published steps cost 0.035 XLM, not counting account opening. `node scripts/fees.mjs` reads that figure from Stellar. That order used a fingerprint account and its deposit alone cost 0.027. The page adds up the fees of your own five steps, so it shows another figure. One run without an account showed about 0.015 during our review.
- **Accounts opened with a fingerprint or face**, so nobody installs a wallet or writes down secret words. Built and tested in desktop browsers with a simulated fingerprint. Not yet tested on a real phone.
- **Allowances and x402**, so an AI agent can take a spot, within a limit its user signed or with its own money.
- **Public transactions**, so every payment and refund can be checked.

A payment app could work if everybody trusted that company with the money and the math while the price is still changing. Here the rules are fixed before the first deposit and the money comes back even without our site. [We tried it](transactions.md#taking-money-back-without-our-site).

## Shops, Inspire, and agents

[Shops with open sheets](shops.md) are a simulation, except the last spot at Taller Norte. [Inspire](inspire.md) suggests only ideas whose parts fit.

**Why x402 is here.** The last spot can open while the buyer is not looking, and whoever takes it can lower the price for everyone. With x402 a buyer's AI agent can take that spot in the testnet demo and pay the deposit in test USDC. It is not a generic paid-API paywall. The payment goes to a contract made for that order, not to the shop. If the agent names its user as the owner, only that person can confirm the pickup or report a problem. The shop is paid then, or when anyone asks for it after the time to report a problem ends. Our server is its own x402 facilitator, on testnet only, and it offers one fixed demo spot. A signed spending limit is a second way in that does not use x402. The USDC token's own allowance enforces the amount and the date, and our permit contract checks the shop. NESTRA works fully without any AI. There are [two ways to buy](agents.md).

## What is real and what is not

| Real | Simulated |
|---|---|
| The contract and every deposit, refund and payment on Stellar's public test network | People, shops, workshops and the prices in the demo |
| The account opened with a fingerprint or face. Tested in desktop browsers with a simulated fingerprint and not yet on a real phone | The shop saying the goods are ready. You tap a button for it |
| Your own plan in Cut, opened as a shared sheet on testnet with your deposit | The example shop that opens it. Nobody else joins |
| The web page's check that the pieces fit | The shops with open sheets in Explore, the offers in Explore and Bulk and the selling or passing on of leftover pieces |
| The limit that you give an agent. The USDC token's allowance enforces the amount and the date | The practice agent. The web page runs it and it signs with its own key |
| The sizes, parts and steps of each idea in Inspire | The pictures of the finished objects. They are 3D examples we made and not photos |

| We know | How |
|---|---|
| A quarter of a full shared sheet would cost 17.5% to 41% less than the same piece cut alone in the three cases we calculated. It is a calculation | [Published shop prices](business-model.md#what-people-really-save), read on 23 December 2026 |
| One fixed order works from deposit to pickup on Stellar testnet | [Transactions](transactions.md) and [CI run 51732581963](https://github.com/jfacundoayala/nestra/actions/runs/51732581963) |
| We have no users, no study and no real purchases yet. On 24 December 2026 Lucía asked three first-year Industrial Design classmates by chat. Those are three short exploratory conversations in one class. The three also told her they would use NESTRA, which is a stated intention and not a purchase | [Field notes](field-notes.md) and [what we know and what we assume](project.md#11-what-we-know-and-what-we-assume) |

## Known limits

- **Not audited.** No real money until an external audit.
- The web page checks that the pieces fit on the sheet. The workshop approves the plan by signing it. The contract can check a plan (`check_layout`) but does not require this check to open a group order.
- The fingerprint account opens on another device only if the phone copies its passkeys there the way Google and Apple do. There is no second key yet. If you lose every copy, you lose the account. Opening it on another device works only if Stellar's public history service is up.
- We have tested everything that uses a fingerprint with a simulated one and not yet on a real phone. We have not confirmed that a published audit covers the exact version of the account we use.
- If a shop says the goods are ready and they are not, a buyer who does not report it in time loses their money.
- A complaint waits for the arbiter, who has no screen yet. In the demo nobody answers and the deadline is about a month away, so the way out is to tap **Problem solved and I picked it up**. We tried [both decisions](transactions.md#a-buyer-complains-and-the-arbiter-decides) and [an arbiter who never answers](transactions.md#nobody-answers-a-complaint) in other purchases from the command line.
- A shop or a workshop cannot publish an order from our page yet. The contract already lets them but the screens do not exist. Today an order is opened by the demo, by the Cut screen with a throwaway account as an example shop, or from the command line.
- If a buyer picks up and never says so, the shop's payment waits until someone asks the contract for it. Anyone can do it once the time to report a problem is over. Nothing does it automatically yet and our page has no button for it.
- You can only pay in USDC for now. Opening the account needs no wallet app, but getting the USDC is still up to you. Paying in pesos is on the [roadmap](roadmap.md).
- Inspire's AI has only been tested with made-up answers and not with a real one yet. The published site shows the 25 ideas we wrote and matches your question by keywords. If it has no idea to suggest, it says so.
- The limit for an agent controls how much it spends and in which shop. It does not control which spot it takes. [What it does not do](agents.md#with-a-limit).
- The owner of an order bought by an agent can confirm the pickup or report a problem on our page only with a NESTRA account. With another wallet they have to call the order's contract directly.
- The published demo depends on the public test network, which can be slow or get reset. Then the page offers [the same demo as a simulation](https://nestramarket.vercel.app/?simulation&lang=en#/last-spot).
- We have no users, no study and no real purchases yet. We have three short exploratory conversations in one class, asked by chat on 24 December 2026, and a stated intention to use NESTRA that those three classmates told Lucía in conversation. No written record of that sentence is in this repository yet. [Field notes](field-notes.md).
- No shop has agreed to anything. For now we decided to start only with shops that sell and cut in the same place, or with a workshop very near. [Where we start](business-model.md#where-we-start).
- The minimum saving of 4% is our listing rule. CI checks it for everything the page lists. For acrylic it uses the cutting rate for ordinary board. The contract cannot check it because it does not know the price of a single piece.

## Tests

71 tests pass in `nestra`. That makes 104 contract tests. The web has 388 unit tests. [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) repeats them on every push. Commands, Safari counts, and the claim map are in [Testing](testing.md). Every public claim and its proof is in [claims](claims.md).
