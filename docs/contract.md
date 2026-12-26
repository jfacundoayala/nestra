# The contract

[`contracts/nestra`](../contracts/nestra) holds the deposits of a group order and decides who receives them. It has no administrator and cannot be upgraded.

## The life of a purchase

```mermaid
stateDiagram-v2
    [*] --> Open: create
    Open --> Open: join, open_shared, take
    Open --> Failed: settle, minimum not reached
    Open --> Bought: settle, minimum reached
    Bought --> Ready: deliver
    Bought --> Undone: delivery time runs out
    Ready --> Paid: confirm, or release after the time to report a problem
    Ready --> Paid: claim, 30 days after the time to report a problem
    Ready --> Undone: the same claim, if the shop cannot receive
    Ready --> Disputed: dispute
    Disputed --> Paid: resolve, or confirm
    Disputed --> Undone: resolve, or the arbiter does not answer
    Failed --> [*]: claim
    Undone --> [*]: claim
    Paid --> [*]: claim
```

From *Ready* on, each order is separate: a complaint freezes that order and no other.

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
| `resolve` | Arbiter | Pays the shop and the workshop for that part, or refunds the buyer. Once the arbiter's time is over it answers `TooLate` |
| `release` | Anyone | After the time to report a problem, pays the shop and the workshop for the orders of buyers who said nothing |
| `collect_fees`, `collect_owed` | Anyone | Sends NESTRA its fee, or a workshop the money it could not receive |
| `quote`, `get`, `get_config`, `check_layout` | Nobody | Read-only calls. They change nothing |

Functions that anyone can call are safe to leave open because the caller cannot choose where the money goes.

## How the price is worked out

All amounts are integers in the smallest unit of USDC, which has 7 decimal places.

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

**Which price applies.** The cheapest step whose minimum is reached *counting only the buyers whose limit covers it*. A full shared unit counts as one.

## Limits

| What | Limit | Why |
|---|---|---|
| Orders of whole units per purchase | 20 | Keeps every step small |
| Orders + 2 × spots | 50 | Keeps the stored purchase and the work of `release` small. A spot counts twice because it pays the shop and the workshop |
| Unfinished shared units at once | 3 | |
| Shared units ever opened in a purchase | 12 | So a workshop cannot make the purchase too large to close |
| Time open, and time to deliver | 30 days each | |
| Fee per side | 20% at most, 4% here | Fixed when the contract is deployed |
| Time to report a problem | From 5 minutes to 14 days, 5 minutes here | The same |
| Time for the arbiter to answer | From 5 minutes to 30 days, 5 minutes here | The same |

We measured the two fullest shapes the limits allow: 20 orders with 15 spots, and 14 orders with 18 spots, both with 5 price steps and 12 shared units. The stored purchase takes about 9 KB of the 64 KB the network allows. The heaviest step, `release`, uses 11 million of the 400 million CPU instructions allowed. To repeat it, after `sh contracts/build.sh`:

```sh
(cd contracts/nestra && NESTRA_WASM=../wasm/nestra.wasm cargo test --locked measure_wasm -- --ignored --nocapture)
```

## Deadlines

Every buyer's deposit has a way out, even if everybody else disappears. The exception is an account that can never receive USDC again. What is owed to that buyer or workshop stays in the contract.

| If nobody… | Then |
|---|---|
| closes the purchase | Anyone can, after its date |
| delivers | Each buyer takes everything back |
| confirms or complains | Anyone can trigger the payment to the shop |
| answers a complaint | The buyer takes everything back |
| requests the payment within 30 more days | The next `claim` tries to pay the shop. If it cannot receive, the buyer takes everything back |

A buyer can report a problem from the moment the shop says the goods are ready. The time is counted from that moment or from the closing date the purchase was published with, whichever is later, even if it sold out and closed earlier. In the demo that date is 29 days away.

On testnet the time to report a problem and the arbiter's time to answer are 5 minutes each. Real purchases would use days. The arbiter's time starts when the time to report a problem ends, not when the buyer complains.

## Events and errors

Each step publishes an event: `Created`, `WorkshopSet`, `Joined`, `SharedOpened`, `SharedDropped`, `SeatTaken`, `Closed`, `Ready`, `Paid`, `Owed`, `Disputed`, `Undone`, `Returned` and `Collected`.

Errors are numbered from 101 so they are never mistaken for those of the USDC contract. The full list is in [`lib.rs`](../contracts/nestra/src/lib.rs).

## What it does not do

- It does not know whether the goods really exist. It trusts the shop's "ready" message, and gives buyers time to report a problem.
- It does not require a cutting plan. `check_layout` checks one when asked.
- It does not check that a purchase saves the buyer money.
