# The contract

[`contracts/nestra`](../contracts/nestra) holds the deposits of a purchase and decides who receives them. It has no administrator and cannot be upgraded.

## The life of a purchase

```mermaid
stateDiagram-v2
    [*] --> Open: create
    Open --> Open: join, open_shared, take
    Open --> Failed: settle, minimum not reached
    Open --> Bought: settle, minimum reached
    Bought --> Ready: deliver
    Bought --> Undone: delivery time runs out
    Ready --> Paid: confirm, or release after the time to complain
    Ready --> Disputed: dispute
    Disputed --> Paid: resolve, or confirm
    Disputed --> Undone: resolve, or the arbiter does not answer
    Failed --> [*]: claim
    Undone --> [*]: claim
    Paid --> [*]: claim
```

From *Ready* on, each buyer moves alone: a complaint freezes that order and no other.

## Functions

| Function | Who signs | What it does |
|---|---|---|
| `create` | Shop | Publishes the purchase, with 1 to 5 price steps |
| `set_workshop` | Shop | Chooses who cuts. Fixed once the first shared unit is open |
| `open_shared` | Workshop | Opens a shared unit with 2 to 6 spots. Each has a weight in the price and an amount for the workshop. Signing it approves the plan |
| `drop_shared` | Workshop | Withdraws a shared unit in which nobody has deposited |
| `join` | Buyer | Orders whole units and deposits a limit |
| `take` | Buyer | Takes a spot and deposits a limit |
| `settle` | Anyone | Closes the purchase after its date, or earlier if everything was sold |
| `claim` | Anyone | Sends one buyer everything that is theirs |
| `deliver` | Shop | Says the goods are ready |
| `confirm` | Buyer | "I picked it up": pays the shop and the workshop for that part |
| `dispute` | Buyer | Reports a problem and freezes that part |
| `resolve` | Arbiter | Pays or refunds one complaint |
| `release` | Anyone | After the time to complain, pays for whoever said nothing |
| `collect_fees`, `collect_owed` | Anyone | Sends NESTRA its fee, or a workshop the money it could not receive |
| `quote`, `get`, `get_config`, `check_layout` | Nobody | Questions. They change nothing |

Functions that anyone can call are safe to leave open because they do not choose where the money goes.

## How the price is worked out

All in whole numbers with the 7 decimals of USDC.

```text
sheet_i     = price × weight_i / total weight      rounded down
              the last spot of the plan takes what is left
work_i      = preparation and cutting of this spot, fixed when it was opened
pays_i      = (sheet_i + work_i) × 1.04            rounded up
shop_i      = sheet_i − 4%
workshop_i  = work_i − 4%
NESTRA_i    = pays_i − shop_i − workshop_i
```

NESTRA's part is a subtraction, so the parts always add up to exactly what the buyer paid.

**For Emily:** the sheet costs 39.00 and her weight is 16 of 100, so 6.24. Her work is 7.88. Together, 14.12; with 4%, 14.6848. She deposited 20 and gets 5.3152 back.

**Which price applies.** The cheapest step whose minimum is reached *counting only the buyers whose limit covers it*. A complete shared unit counts as one.

## Limits

| What | Limit | Why |
|---|---|---|
| Orders of whole units per purchase | 20 | Keeps every step small |
| Orders + 2 × spots | 50 | One order makes one payment, and one spot makes two |
| Unfinished shared units at once | 3 | |
| Shared units ever opened in a purchase | 12 | So a workshop cannot make the purchase too large to close |
| Time open, and time to deliver | 30 days each | |
| Fee per side | 20% at most, 4% here | Fixed when the contract is published |

The largest purchase it accepts takes 9.1 KB of the 64 KB the network allows. Its heaviest step uses 12 of 400 million instructions. These are our own measurements.

## Deadlines

Every deposit has a way out, even if everybody disappears.

| If nobody… | Then |
|---|---|
| closes the purchase | Anyone can, after its date |
| delivers | Each buyer takes everything back |
| confirms or complains | Anyone can trigger the payment to the shop |
| answers a complaint | The buyer takes everything back |
| asks for the payment for 30 more days | The next `claim` tries to pay the shop. If it cannot receive, the buyer takes everything back |

A buyer can complain from the moment the shop says the goods are ready. The time is counted from that moment or from the closing date the purchase was published with, whichever is later, even if it sold out and closed earlier. In the demo that date is 29 days away.

On testnet the time to complain and the time of the arbiter are 5 minutes each. Real purchases would use days.

## Events and errors

Each step publishes an event: `Created`, `WorkshopSet`, `Joined`, `SharedOpened`, `SharedDropped`, `SeatTaken`, `Closed`, `Ready`, `Paid`, `Owed`, `Disputed`, `Undone`, `Returned` and `Collected`.

Errors are numbered from 101 so they are never mistaken for those of the USDC contract. The full list is in [`lib.rs`](../contracts/nestra/src/lib.rs).

## What it does not do

- It does not know whether the goods really exist. It trusts the shop's notice, and gives buyers time to complain.
- It does not demand a cutting plan. `check_layout` checks one when asked.
- It does not check that a purchase saves the buyer money.
