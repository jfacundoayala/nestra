# What we found

How we reviewed: AI agents read the code from different angles (money, permissions, the network, the rules), without seeing the conclusions of whoever wrote it. In almost every round, another one then tried to **refute** each finding or to repeat it with a test. Only what survived is here.

**Serious** means someone's money could get stuck or not come back. **Medium** means a rule could be broken. **Small** is the rest.

## The purchase

`contracts/nestra`, 22 and 23 December 2026. The test names are in [`test.rs`](../../contracts/nestra/src/test.rs).

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 1 | A workshop could open and withdraw sheets without end, until the stored purchase was too large to close. **All the deposits would have been locked** | Serious | A purchase accepts 12 shared sheets in total, withdrawn ones included | `opening_and_withdrawing_units_has_an_end` |
| 2 | Someone could keep all the stock with a deposit of almost nothing | Medium | The deposit has to reach the best price, fee included | `stock_cannot_be_blocked_for_almost_nothing` |
| 3 | The last spot of a sheet could cost a millionth more at a *cheaper* price step, and the contract paid out more than that spot had deposited | Medium | The deposit is checked against every price step | `a_place_covers_its_cost_at_every_tier` |
| 4 | The delivery time counted from whenever someone closed the purchase | Medium | It counts from the published date | `closing_late_gives_the_supplier_no_extra_time` |
| 5 | A buyer could confirm, and pay the shop, before the goods were ready | Medium | Only after the shop's notice | `confirming_before_delivery_pays_nobody` |
| 6 | The same account could decide complaints and collect the fee | Medium | It is refused when the contract is published | `the_arbiter_cannot_be_the_treasury` |
| 7 | A spot could be kept for someone who could never take it. The others deposited in a sheet that would never be complete | Medium | It is refused, and a kept spot is freed if its holder enters another way | `a_kept_place_cannot_leave_a_unit_dead` |
| 8 | The payment after a buyer's silence left no event, and nothing said that the workshop's money was waiting | Medium | One event for each order paid, and a new one, `Owed` | `every_step_leaves_an_event` |
| 9 | If everything sold out early, the time to complain could end before the published closing date | Medium | It is never counted from before that date | `an_early_close_does_not_shorten_the_time_to_complain` |
| 10 | Closing early also shortened the shop's time to deliver | Small | It counts from the published date | `a_sold_out_purchase_can_close_before_the_date` |
| 11 | A silent buyer whose spot owed money only to the workshop was never charged | Small | What counts is that an order was paid, not the shop's amount | `a_silent_place_that_only_owes_the_workshop_is_still_paid` |
| 12 | Our error numbers were the same as those of USDC | Small | Ours start at 101 | `our_errors_are_numbered_above_the_tokens` |
| 13 | A spot could have a cost that nobody can deposit | Small | It is refused when the sheet is opened | `places_follow_their_rules` |
| 14 | With no stock left, a sheet that could not count still took deposits | Small | It is refused | `the_last_place_is_refused_when_no_stock_is_left` |

The reviews also found rules that were right but had no test. That is where the habit of [breaking them on purpose](broken-rules.md) comes from.

## The door for AI agents

`contracts/gate`, `contracts/mailbox` and `web/server/agents.ts`, 23 December 2026.

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 15 | **The compiled file of the mailbox was an old, deliberately broken version**, left over from a test. It did not send money back. The source was right and the file was not. It was found before publishing | Serious | Everything is compiled again every time, and `deploy.sh` publishes only after those same files pass the tests. GitHub [compares them](../transactions.md#the-code-here-is-the-code-on-stellar) with the ones on Stellar | All of [`gate/src/test.rs`](../../contracts/gate/src/test.rs) |
| 16 | A stranger could make an agent's good payment go back, and the agent lost the spot | Medium | The mailbox sends it back only if NESTRA itself says no | `a_stranger_cannot_bounce_a_good_payment` |
| 17 | The server could charge for a spot that was impossible to complete, out of date or from another shop | Medium | It asks the contract first | `a spot nobody can take any more is not sold`, in `agent.spec.ts`, and `only the purchases of our own shop are sold here` |
| 18 | If the refund address could not hold USDC, the change was stuck and stopped the order | Medium | The agent is told before paying, and a stuck change stops nothing | `change_that_cannot_be_delivered_does_not_block_the_order`, `A14` |
| 19 | One failed answer from the network could make the server say "nothing was charged" to an agent that had paid. No money was lost, and the next visit fixed it | Medium | A network that fails is never read as a "no" | `a network that fails is never read as "nothing was charged"`, in `agents.test.ts` |
| 20 | If the made-up shop's notice failed once, nobody sent it again and the person could not confirm | Medium | It is tried three times, and again each time the order is opened | `the shop is asked again until it has the goods ready` |
| 21 | A payment that fell short stayed in the mailbox until someone called the contract | Small | The next visit sends it back and says so | `G4: a short payment goes back, and the answer says so` |
| 22 | Payments that were worth nothing stood in the same line as good ones | Small | They are refused before the line | `a payment that is worth nothing is refused before it stands in line` |
| 23 | An agent inside a web page could see the price but not pay | Small | The browser's question before paying gets its answer | `an agent in a web page may send its payment, and only GET is answered` |
| 24 | A stranger could stop the end of a demo visit | Small | It no longer matters | `a_strangers_claim_does_not_stop_the_end`, in `demo` |

## The limit for an agent

`contracts/permit` and its screen, 23 December 2026, in two reviews. All of it was found before the site used it.

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 25 | **An agent could open its own shop, buy from itself and keep the whole limit.** The person signed how much and until when, but not where | Serious | The person signs the shop too, and the contract refuses any other | `the_agent_cannot_buy_from_itself` |
| 26 | The person learned about an order only if the agent told them. Without the link they could neither confirm nor complain | Medium | The contract keeps the person's orders, and their page shows them | `the_person_finds_what_was_bought`, `A19` |
| 27 | If the network's answer got lost, the page offered to try again, and that could take a second spot | Medium | The page asks about the same operation until its time limit passes. If it still does not know, it says so and checks before buying again | `a lost answer is not a lost purchase…`, in `client.test.ts` |
| 28 | If the step that closes the purchase failed once, the change did not come back and the order waited | Medium | Opening the order asks for that step again | `the shop is asked again until it has the goods ready` |
| 29 | The door could say "nothing was charged" about an order that was in, if the agent had set another limit | Medium | It asks the contract who has the spot, not which address it expected | `G12: the receipt of an order made with a limit never asks for money…`, in `agents.test.ts` |
| 30 | The link for the receipt was also a link for paying | Small | With `receipt=1` it never asks for money | The same one |
| 31 | Asking twice for the same order was told as "over the limit" | Small | It says that the order is already in | `the_same_order_is_not_paid_twice` |
| 32 | Leaving the screen while the agent was buying allowed a second purchase | Small | There is one at a time, and the screen shows it when the person comes back | None yet |
| 33 | If the first reading failed, a permission that was active looked as if it did not exist | Small | The page asks again, and offers to try again | None yet |
| 34 | The drawing of the limit showed equal pieces, whatever each order had set aside | Small | Each piece has its real size | `G19`, in `limit.test.ts` |

## What we decided to leave

None of these lets anyone take somebody else's money.

| What can happen | Why it stays |
|---|---|
| A workshop with bad intentions can use up the 12 sheets of a purchase, and the shop cannot replace it | The shop chooses its workshop. Nobody's money is touched: it goes back when the purchase closes |
| Three open sheets of 6 spots lower the orders of whole units a purchase accepts from 20 to 14 | It comes from the limit that keeps every step small |
| A payment fails if the workshop stops being able to receive USDC at that very moment | It is sent again, and the workshop's part waits apart |
| Money owed to a workshop whose account never works again has no other way out | It belongs to the workshop, and nobody else should be able to move it |
| With a limit, a workshop in league with the agent can set a high price for its shared sheet | The person chose the shop, and the shop chose the workshop. It cannot go over the limit, and the person can complain |
| The list of what an agent bought keeps the last 20 orders | It keeps the step small. An older order still works, and its event stays on the network. The next version will store each order apart |
| Some refunds publish the event `Returned` but not `Undone`: a late delivery, an arbiter who does not answer and a shop that can never be paid | It would need a new contract, for a detail that moves no money |
