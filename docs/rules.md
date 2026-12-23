# Rules and acceptance tests

Tests and comments in the code mention rules such as `W3` or `A18`. These are the main ones, with what they mean and where each one is checked.

## Purchase

| Rule | What it says |
|---|---|
| C5 | The price is the best step reached counting only the buyers who accept it |
| C7 | Nobody pays more than their limit |
| C8 | After its date, anyone can close a purchase |
| C9 | One buyer cannot take so much that the others cannot reach the minimum |
| C12 | If everything was sold, it can close before its date |

## Shared unit

| Rule | What it says |
|---|---|
| P4 | The workshop opens it. Its signature approves the plan |
| P7 | The parts of the price add up to exactly the total |
| P8 | It counts as one unit only when every spot has its deposit |
| P10 | If it is not completed, everyone in it gets their money back |
| P12 | A deposit has to cover the spot in every price step |
| P13 | A reservation cannot keep its own holder out |
| P15 | At most 12 shared units per purchase, withdrawn ones included |

## Delivery

| Rule | What it says |
|---|---|
| E1 | Nobody is paid when the purchase closes |
| E3 | If the goods are not ready in time, everyone can take everything back |
| E5 | A complaint freezes only the order of the person who complains |
| E6 | If the arbiter does not answer in time, the buyer wins |
| E7 | If a buyer says nothing in time, the shop can be paid |
| E8 | A forgotten payment goes to the shop first, and to the buyer only if the shop cannot receive it |
| E9 | If the workshop cannot receive, the shop is paid anyway |

These rules are tested in [`contracts/nestra/src/test.rs`](../contracts/nestra/src/test.rs).

## Agents

| Rule | What it says |
|---|---|
| G4 | The contract checks the payment. If it was short or late, or the spot was taken, the money goes back |
| G5 | If an agent pays twice, the second payment goes back |
| G8 | Paying does not pay the shop. The pickup does |
| G10 | Only the owner confirms or complains, and a made-up link is not shown |

Tested in [`contracts/gate/src/test.rs`](../contracts/gate/src/test.rs), [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts) and [`web/src/stellar/order.test.ts`](../web/src/stellar/order.test.ts).

## Page

| Rule | What it says |
|---|---|
| W1 | Savings are shown with published prices and their date, everything included |
| W2 | At every moment the page says who has the money and who can move it |
| W3 | Before the fingerprint, what will be signed is compared with what was tapped |
| W4 | A sheet can be shared by link, WhatsApp and QR code |
| W5 | A visitor can make a purchase fail and see the money come back |
| W6 | It opens in the language of the browser |
| I1 | An idea is shown only if its parts really fit in the material |
| I3 | If the AI does not answer, the ideas we wrote are shown |
| I4 | The AI gets the material and the size, and nothing about the person |
| I5 | The picture of an idea is made only when asked, and says it is a concept |

## Acceptance tests

They are done from the page, not from a console.

| Test | What has to happen | Where |
|---|---|---|
| A1 | Caro completes the sheet, and the sign shop's price goes from 87.36 to 81.12 | `caro.spec.ts`, `chain.spec.ts` |
| A2 | What each one receives adds up to what the buyers pay | `prices.test.ts` |
| A12 | Everything can be read on a phone 360 pixels wide | `caro.spec.ts` |
| A14 | An agent finds the spot, pays with x402 and is in | `agent.spec.ts` |
| A16 | Someone without a wallet enters with a fingerprint, buys and picks up | `chain.spec.ts` |
| A17 | Inspire gives ideas for a posted material, a needed one and an offcut, and they all fit | `caro.spec.ts`, `inspire.test.ts` |
| A18 | A visitor makes three things fail: overlapping parts, a shop that does not deliver and a spot nobody takes | `caro.spec.ts`, `chain.spec.ts` |

`caro.spec.ts` runs as a simulation. `chain.spec.ts` and `agent.spec.ts` make real operations.
