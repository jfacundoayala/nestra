# Rules and acceptance tests

Tests and comments in the code mention rules such as `W3` or `A18`. This page says what each one means. A few are written only here.

## Purchase

| Rule | What it says |
|---|---|
| C1 | A purchase has from 1 to 5 price steps. The more units, the lower the price |
| C4 | The limit of a buyer includes the fee, and cannot be lower than the best price |
| C5 | The price is the best step reached counting only the buyers who accept it |
| C7 | Nobody pays more than their limit |
| C8 | After its date, anyone can close a purchase |
| C9 | One buyer cannot take so much that the others cannot reach the minimum |
| C10 | At most 20 orders of whole units per purchase, and 50 payments in all, counting two for each spot of a shared unit |
| C12 | If everything was sold, it can close before its date |
| C13 | Each account takes part once per purchase: whole units, or one spot |

## Shared unit

| Rule | What it says |
|---|---|
| P4 | The workshop opens it. Its signature approves the plan |
| P5 | Once it is open, its parts, spots and costs do not change |
| P7 | The parts of the price add up to exactly the total |
| P8 | It counts as one unit only when every spot has its deposit |
| P9 | Until it is complete it takes no stock. With no stock left, no unit is opened and no deposit goes into one |
| P10 | If it is not completed, everyone in it can take their money back |
| P11 | A spot is open or reserved for one account. An open one goes to whoever deposits first |
| P12 | A deposit has to cover the spot in every price step |
| P13 | A reservation cannot keep its own holder out |
| P15 | At most 12 shared units per purchase, withdrawn ones included |

## Delivery

| Rule | What it says |
|---|---|
| E1 | Nobody is paid when the purchase closes |
| E3 | If the goods are not ready in time, everyone can take all their money back |
| E5 | A complaint freezes only the order of the person who complains |
| E6 | If the arbiter does not answer in time, the buyer wins |
| E7 | If a buyer says nothing in time, the shop can be paid |
| E8 | A forgotten payment goes to the shop first, and to the buyer only if the shop cannot receive it |
| E9 | If the workshop cannot receive, the shop is still paid |
| E15 | Every step leaves an event, so that a page can tell the story of the purchase |
| E16 | The time to report a problem never starts before the published closing date, even if everything was ready earlier |

These rules are tested in [`contracts/nestra/src/test.rs`](../contracts/nestra/src/test.rs).

## Agents

| Rule | What it says |
|---|---|
| G3 | An agent that can only pay with x402 pays into a mailbox that belongs to that one order |
| G4 | The contract checks the payment. If it was short or late, or the spot was taken, the money goes back |
| G5 | If an agent pays twice, the second payment goes back |
| G6 | The agent gets a receipt: what it bought, the most it can cost, the transaction on Stellar and a link to follow it |
| G8 | The agent's payment does not go to the shop yet. The shop is paid after the pickup |
| G10 | Only the owner can confirm the pickup or report a problem, and a made-up link is not shown |
| G11 | A person gives a limit to an agent with one signature, and only that agent can use it |
| G12 | With a limit, the agent never holds the money. The change goes to the person, and only they confirm |
| G13 | All its orders together cannot go over the limit |
| G14 | After its date, the permission no longer works |
| G15 | The person can remove it whenever they want. What was already bought does not change |
| G16 | If the spot is gone nothing moves, and the same order is not paid twice |
| G17 | An order bought with a limit can be paid or refunded like any other |
| G18 | With a limit, the agent buys only from the shop the person chose |
| G19 | The person finds what their agents bought, even if the agent says nothing |

Tested in [`contracts/gate/src/test.rs`](../contracts/gate/src/test.rs), [`contracts/permit/src/test.rs`](../contracts/permit/src/test.rs), [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts), [`web/src/stellar/order.test.ts`](../web/src/stellar/order.test.ts) and [`web/src/purchase/limit.test.ts`](../web/src/purchase/limit.test.ts).

## Page

| Rule | What it says |
|---|---|
| W1 | Savings are shown with published prices and their date, everything included |
| W2 | At every moment the page says who has the money and who can move it |
| W3 | Before the fingerprint, what will be signed is compared with what was tapped |
| W4 | A sheet can be shared by link, WhatsApp and QR code |
| W5 | A visitor can make a purchase fail and see the money come back |
| W6 | It opens in English, whatever language the browser speaks. A button changes it to Spanish, and it remembers the one somebody chose |
| W7 | On another device, the same fingerprint opens the account and finds the purchase it is in |
| W8 | Two tabs show the same purchase and only one acts at a time, a browser that saves nothing can still run the demo, and a page that breaks or does not load says so |
| W9 | If the network does not answer, the page says so and offers a simulation that does not use the network |
| W10 | A cutting plan travels in its link, and an invalid link is refused |
| W11 | The page explains its own words, in both languages |
| W12 | One tap plays a whole purchase and one that fails. Each amount is read from Stellar and each transaction has its link. The page says first that a program does it |
| W13 | A visitor asks the live contract to break six of its rules and reads its answers. A network that fails is never shown as a refusal, and if the contract accepts one the page says so |
| H1 | **My project** is at hand on the phone and starts with an empty history. What was saved before there was a history still opens |
| H2 | The history says what happened in each group order, can be filtered by state and is cleared only after asking |
| H3 | On Stellar each group order is known by its number and keeps the transaction of its last step |
| H4 | A simulated sheet is written in the history when a spot is taken, when it fills up and when the spot is left |
| H5 | Clearing the history leaves the rest of what is saved |
| M1 | Somebody who does not know which material to use answers four questions and gets one or two of ours |
| M2 | That guide can be opened from Cut, and takes the material to the plan or to Explore |
| N1 | With a budget, only what the guide admits for that use is offered, never another material to reach the price |
| N2 | A spare piece is added only when somebody asks for it |
| N3 | The page says whether the pieces of Cut go in an open place, and says so when it cannot be sure |
| N4 | A cutting plan says how many passes it takes and what they cost at the price somebody types |
| N5 | The options show price, wait and distance, and the trip is added apart from what NESTRA charges |
| N6 | Each shop says where its cutting is done and how far it is |
| S1 | The shop sees its side of the same purchase, and says from there that it is ready |
| B1 | Everything the page lists saves the buyer at least 4%, fee included |
| I1 | An idea is shown only if its parts really fit in the material |
| I3 | If the AI does not answer, the ideas we wrote are shown |
| I4 | The AI gets the material, the size, what it is for and, if someone writes one, a question of up to 120 characters. Emails, links and long numbers are taken out first. Nothing else about the person |
| I5 | A picture made by AI is made only when asked, and says it is a concept |
| I6 | Each idea we wrote shows what it could look like once finished, and says it is a 3D example |
| I7 | If something cannot be made well or safely with that material, the page says so and why |
| I8 | Every material in the market says, in small text, what it is for and how it behaves, and shows up to three finished things that fit in it. For a small piece, the text names only the things that fit. Every material has at least six ideas that fit in what the market publishes of it, and the button that leads to them says how many there are |
| I9 | Foamed PVC, faux leather, vinyl tarpaulin and leather are never offered for a laser. Every order, leftover piece, cutting plan and idea of them says never to use a laser and how to cut them instead. An idea of the AI that names a laser for one of them is left out. Inspire also refuses to heat PVC, faux leather and tarpaulin. For denim we recommend scissors, and a laser only with its extractor on. [Why](shops.md#never-with-a-laser) |

## Acceptance tests

They are done from the page, not from a console.

| Test | What has to happen | Where |
|---|---|---|
| A1 | Emily completes the sheet, and the sign shop's price goes from 87.36 to 81.12 | `emily.spec.ts`, `chain.spec.ts` |
| A2 | What each one receives adds up to what the buyers pay | `prices.test.ts` |
| A3 | After the pickups and the refunds, that purchase holds nothing | `test.rs` of `demo` |
| A5 | The shop does not deliver in time and everyone can take all their money back | `test.rs` of `demo` |
| A8 | Nobody takes the last spot, so the sheet does not count and its people can take their money back | `test.rs` of `demo` |
| A12 | Everything can be read on a phone 360 pixels wide, also with the text at twice the size, and used with the keyboard | `emily.spec.ts` |
| A14 | An agent finds the spot, pays with x402 and gets the spot | `agent.spec.ts` |
| A16 | Someone without a wallet signs in with a fingerprint, buys and picks up | `chain.spec.ts` |
| A17 | Inspire gives ideas for a posted piece, a size somebody needs and a leftover piece, and they all fit | `emily.spec.ts`, `inspire.test.ts` |
| A18 | A visitor makes three things fail: overlapping parts, a shop that does not deliver and a spot nobody takes | `emily.spec.ts`, `chain.spec.ts` |
| A19 | A person gives a limit with one touch, the agent takes the spot on its own without holding the money, and the next one is refused | `agent.spec.ts` |
| A20 | Someone asks in their own words what to make, sees the finished thing, the cuts and the steps, and is told when the material is not right | `emily.spec.ts`, `wish.test.ts` |
| A21 | Someone looking at any material in the market sees what it is for, opens one of the examples and gets to more ideas for that same material | `emily.spec.ts`, `ideas.test.ts` |
| A22 | Someone finds a made-up shop, sees who is waiting on a sheet and what their part costs, takes the spot and watches the sheet fill up | `emily.spec.ts`, `shops.test.ts` |
| A23 | Someone chooses one of our 18 materials by its picture, reads its care, its safety and how not to waste it, and posts what is left with the material filled in | `emily.spec.ts`, `care.test.ts` |

`emily.spec.ts` runs as a simulation. `chain.spec.ts` and `agent.spec.ts` send real transactions.
