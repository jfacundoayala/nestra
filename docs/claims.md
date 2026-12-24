# Check our claims

Everything the README says the product does and where to see that it is true. Names in `code` are tests. The ones without a file are in the `src` folder of each contract.

| Claim | Where |
|---|---|
| The last spot lowers the price for everyone | `the_last_place_completes_the_sheet_and_lowers_everyones_price` |
| If the group fails or the shop is late, everyone gets their money back | `failed_campaign_refunds_everything`, `undelivered_purchase_returns_everything` |
| A complaint freezes one order and no other | `a_complaint_freezes_only_that_order` |
| A forgotten payment still reaches the shop | `forgetting_the_payment_does_not_give_the_goods_away` |
| The money comes back even without our site | [A refund made with the Stellar CLI](transactions.md#taking-money-back-without-our-site) |
| Nobody can change the contract or move the deposits, us included | [GitHub builds it, compares it with the one on Stellar](https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml) and looks for any call that could replace its code. Its [functions](contract.md) have no administrator |
| If nobody answers a complaint, the buyer gets the money back | [A purchase of ours on testnet](transactions.md#nobody-answers-a-complaint) |
| No money is lost or left over | `any_step_in_any_order_1` to `4`: random steps by anyone, in any order, and the money is checked after each one. Also `random_campaigns_1` to `4` and `random_shared_purchases` |
| Before the fingerprint, the page checks that the transaction is exactly what you tapped | [`web/src/stellar/guard.test.ts`](../web/src/stellar/guard.test.ts), and test `W3` in [`web/e2e/chain.spec.ts`](../web/e2e/chain.spec.ts), where an RPC server that lies is caught |
| You can make a purchase fail and see the money come back | Test `W5` in [`web/e2e/chain.spec.ts`](../web/e2e/chain.spec.ts) |
| The contract refuses a cutting plan with overlapping parts | Test `A18` in [`web/e2e/chain.spec.ts`](../web/e2e/chain.spec.ts) |
| When an agent buys, only its user can confirm the pickup or report a problem | Test `G10` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts) |
| Someone else's fingerprint cannot move your money | Test `A16` in [`web/e2e/chain.spec.ts`](../web/e2e/chain.spec.ts) |
| A new phone with the same fingerprint opens the account and finds the purchase, without a server of ours | Test `W7` in [`web/e2e/chain.spec.ts`](../web/e2e/chain.spec.ts) |
| An agent can buy with the official x402 client | Test `A14` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts) |
| An agent with a limit buys on its own, never holds the money, and Stellar refuses what goes over the limit | Tests `A19` and `G11` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts), and [`contracts/permit/src/test.rs`](../contracts/permit/src/test.rs) |
| That agent cannot buy from itself, and its user can find what it bought | `the_agent_cannot_buy_from_itself`, `the_person_finds_what_was_bought` |
| A lost answer from the network does not make you buy twice | [`web/src/stellar/client.test.ts`](../web/src/stellar/client.test.ts) |
| The address an agent pays is the one the contract gives | Test `A14` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts) |
| If the network fails, an agent that paid is never told "nothing was charged" | [`web/server/agents.test.ts`](../web/server/agents.test.ts) |
| A short, late or repeated x402 payment goes back | [`contracts/gate/src/test.rs`](../contracts/gate/src/test.rs) |
| A link to a contract that is not ours is not shown as an order | [`web/src/stellar/order.test.ts`](../web/src/stellar/order.test.ts) |
| Every idea in Inspire fits its material | [`web/src/data/ideas.test.ts`](../web/src/data/ideas.test.ts), [`web/server/inspire.test.ts`](../web/server/inspire.test.ts) |
| Every material in the market shows what can be made with it | Tests `I8` in [`web/src/data/ideas.test.ts`](../web/src/data/ideas.test.ts) and `A21` in [`web/e2e/emily.spec.ts`](../web/e2e/emily.spec.ts) |
| In the simulated shops every plan fits its sheet, the parts add up to the price and a shared part costs less than the whole sheet | [`web/src/data/shops.test.ts`](../web/src/data/shops.test.ts), and test `A22` in [`web/e2e/emily.spec.ts`](../web/e2e/emily.spec.ts) |
| Inspire says no to what is not safe or cannot be made with that material | [`web/src/data/wish.test.ts`](../web/src/data/wish.test.ts), and test `A20` in [`web/e2e/emily.spec.ts`](../web/e2e/emily.spec.ts) |
| Two tabs of the same browser show the same purchase, and only one acts at a time | Tests `W8` in [`web/e2e/emily.spec.ts`](../web/e2e/emily.spec.ts) and [`web/e2e/chain.spec.ts`](../web/e2e/chain.spec.ts), and [`web/src/alone.test.ts`](../web/src/alone.test.ts) |
| A browser that saves nothing can still run the whole demo | Test `W8` in [`web/e2e/emily.spec.ts`](../web/e2e/emily.spec.ts) |
| If the network does not answer, the page says so and offers a simulation that does not use the network | Test `W9` in [`web/e2e/chain.spec.ts`](../web/e2e/chain.spec.ts) |
| Everything the page lists saves the buyer at least 4%, fee included. For acrylic, at the cutting rate for ordinary board, which is still to be confirmed | [`web/src/data/savings.test.ts`](../web/src/data/savings.test.ts) and [`scripts/prices.py`](../scripts/prices.py) |
| The link contains the whole cutting plan, and an invalid link is refused | [`web/src/data/plan.test.ts`](../web/src/data/plan.test.ts) |

## Breaking it on purpose

We broke 151 rules, one at a time, in the four contracts a purchase uses. The tests caught 149, and the other two rules are already covered by another check. [Each change and the test that caught it](audits/broken-rules.md).
