# Security

**NESTRA has not been audited and runs only on Stellar testnet.** Do not use it with real money.

## Who can do what with the money

| Who | Can | Cannot |
|---|---|---|
| Buyer | Deposit, confirm the pickup, report a problem and get back what is theirs | Leave after depositing, before the purchase closes |
| Shop | Publish, choose the workshop, say the goods are ready | Be paid before the buyer confirms, the time to report a problem ends or the arbiter decides in its favor |
| Workshop | Open shared sheets in purchases where the shop chose it | Change a sheet after opening it |
| Arbiter | Decide one complaint: approve the payment (shop, workshop and fee, as in any order) or refund that buyer | Send the money anywhere else, or touch other orders |
| NESTRA | Receive its fee | Move deposits, change the rules or replace the contract |
| An agent with a limit | Take spots for the person who gave it, in the shop they chose, up to that limit and until that date | Hold the money, buy from another shop, keep the change, confirm the pickup or report a problem |
| Anyone | Close a finished purchase, send a refund to its owner, trigger an overdue payment | Choose where the money goes |

In this prototype the NESTRA team holds the arbiter key. **That is a conflict of interest:** NESTRA earns its fee only if the shop is paid. The contract refuses the same address for both roles, but it cannot know that two addresses belong to the same team. In a real service it has to be someone independent.

## What must never break

1. What comes in equals what goes out plus what is still held.
2. Nobody pays more than their limit.
3. An order is paid or refunded, never both.
4. Every deposit has a date by which it can leave, unless the account that must receive it can never hold USDC again.
5. The money can only reach the buyer, the shop, the workshop or NESTRA's fee account.

Two kinds of random tests look for a way to break this:

- `any_step_in_any_order_1` to `4` let anyone do anything, in any order. After **each** step they add up what the contract owes and compare it with what it holds. Few of these purchases get as far as paying a shared sheet, and the next ones cover that.
- `random_campaigns_1` to `4` and `random_shared_purchases` build 2,150 purchases and calculate separately how much everyone should end up with.

Accounts that cannot receive USDC have their own tests: `a_workshop_that_cannot_receive_does_not_stop_the_supplier` and `money_the_supplier_cannot_receive_goes_back_in_the_end`.

## In the page

- **Before asking for a fingerprint**, the page compares what the network asks you to sign with what you tapped: contract, purchase, amount and destination. If anything differs it stops, and there is no "continue anyway". Test `W3` checks this with an RPC server that lies.
- **When you give a limit to an agent, two things are compared**: the permission, and the USDC allowance inside it. Agent, shop, amount, date and contract have to be the ones on the screen.
- **If the network does not answer after sending**, the page asks about that same transaction until it expires, instead of sending another one. If it still does not know, it says so. What you approve with a fingerprint works the same way. The number of each step of the demo, of a sheet opened from **Cut** and of a purchase by the practice agent is written in the browser before it leaves, with no key and no signature. The steps that prepare a purchase are not written, because they move no money of yours. So if you reload in the middle, the page asks for that step first and sends nothing until it knows. If you reload while the practice agent is buying, the page looks for that purchase before it buys another. When you answer about an agent's order, the page reads that order again instead.
- **The page never holds keys that control real money.** The fingerprint key stays inside the device.
- **A link to join a sheet is only a request to look.** The page reads the purchase from the contract and compares the areas, the shop's prices, the dates and who already deposited. If one is different it says so and offers no deposit. The contract does not store the material or the shape of the pieces, so the page cannot check those.
- The published site cannot be shown inside another page, so nobody can trick you into tapping it. It runs only its own files, and talks only to itself and to Stellar.

## In the server

- It decides nothing about the money. It verifies and settles x402 payments (it is its own facilitator) and asks the AI for ideas. It does say where to pay, and [the contract lets anyone check it](agents.md#check-the-address-before-you-pay).
- `GEMINI_API_KEY` and `GROQ_API_KEY`, both optional, live only there. If one is set, what someone writes in Inspire goes to that provider. Everything else is generated when it starts, and holds only test money.
- What someone writes in Inspire is the only free text that reaches the server. It is cut to 120 characters. Emails, links and long numbers are taken out, and the AI is told to treat it as a description and not as an instruction. Whatever it answers, only ideas whose parts fit are shown.
- Each server asks the AI at most 40 new questions an hour for everybody and 10 for each IP address. These limits are kept in memory. A new server starts from zero, so they slow abuse down but do not stop someone determined. A limit shared by all of them needs a rule in Vercel's firewall or a database, and today there is none.
- The agent API accepts 120 requests a minute from each IP address. Each server counts its own, so someone determined could still keep it busy. Anyone can also use up the demo's test USDC by calling the demo contract directly. The page buys more when it runs low, and the purchase contract depends on neither.

## How it was reviewed

These were our own reviews, done with AI agents that did not see each other's conclusions. **They do not replace an audit.**

They found three serious problems, all fixed:

- **A workshop could lock a purchase forever** by opening and withdrawing sheets again and again, until the stored purchase was too large to close. Now a purchase accepts 12 shared sheets in total.
- **The mailbox's compiled Wasm file was an old, deliberately broken version**, left over from a test. The source was right and the file was not. Now the contracts are always compiled again, `deploy.sh` deploys only after the tests of the demo, the gate and the permit pass with those same files, and GitHub [compares them with the ones on Stellar](https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml).
- **An agent with a limit could open its own shop, buy from itself and keep the whole limit.** Now the person signs the shop too, and the contract refuses any other.

| To see | Read |
|---|---|
| Every problem we found and how each was fixed, and the small ones we decided to leave | [What we found](audits/reviews.md) |
| Each threat, what stops it and what is still open | [What someone could try](audits/threat-model.md) |
| The rules of the contracts, broken on purpose one at a time | [Rules broken on purpose](audits/broken-rules.md) |
| What Clippy and Scout say | [Static analysis](audits/static-analysis.md) |

## Known risks

- If the shop says the goods are ready and they are not, a buyer who does not report it in time loses the money.
- If a buyer complains without a reason and the arbiter does not answer in time, that buyer gets the money back and may already have the goods. The others keep the lower price that order helped to reach. A real service needs an arbiter who answers.
- An agent with a limit chooses what to buy. A bad one can spend the whole limit on spots its user did not want, but only in the shop they chose. Trusting a shop includes trusting its workshops, which set the price of their shared sheets. Those orders follow the same rules as any other: the person finds them in their list and can report a problem.
- If the issuer of USDC freezes an account, that account cannot be paid. For a frozen shop, 30 days after the time to report a problem ends, the buyer gets everything back. When a shop publishes or chooses a workshop, the contract only checks that the account can hold USDC. It does not detect one that is already frozen or has reached its own USDC limit.
- A purchase takes 20 orders of whole units, counted by order and not by quantity. In our test, 20 accounts order 1 unit each for 124.80 USDC in total and fill a purchase of 100 units. A real buyer of 10 units is refused, the purchase fails at its date and the 20 accounts get everything back. Shared spots can still be taken, but only enough for 7 sheets, short of the first price step of 10. Tests `twenty_orders_of_one_unit_keep_real_buyers_out` and `shared_sheets_cannot_save_a_purchase_full_of_tiny_orders`.
- A buyer who changes their mind cannot cancel. A purchase can stay open for up to 30 days. If the order goes ahead it stands. If it does not the buyer can take everything back. [More](questions.md#1-if-the-sheet-does-not-fill-when-does-the-money-come-back).
- Sizes and account addresses are public on Stellar. Names, phone numbers and postal addresses are never stored there.
- Testnet is reset from time to time. `scripts/deploy.sh testnet` deploys everything again.

## Reporting a problem

Please open an issue. There is no real money at risk.
