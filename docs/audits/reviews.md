# What we found

How we reviewed: AI agents read the code from different angles (money, permissions, the network, the rules), without seeing the conclusions of whoever wrote it. In almost every round, another one then tried to **refute** each finding or to repeat it with a test. Only what survived is here.

**Serious** means someone's money could get stuck or not come back. **Medium** means a rule could be broken. **Small** is the rest.

## The purchase

`contracts/nestra`, 22 and 23 December 2026. The test names are in [`test.rs`](../../contracts/nestra/src/test.rs).

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 1 | A workshop could open and withdraw sheets again and again, until the stored purchase was too large to close. **All the deposits would have been locked** | Serious | A purchase accepts 12 shared sheets in total, withdrawn ones included | `opening_and_withdrawing_units_has_an_end` |
| 2 | Someone could reserve all the stock with a deposit of almost nothing | Medium | The deposit has to reach the best price, fee included | `stock_cannot_be_blocked_for_almost_nothing` |
| 3 | The last spot of a sheet could cost a millionth more at a *cheaper* price step, and the contract paid out more than that spot had deposited | Medium | The deposit is checked against every price step | `a_place_covers_its_cost_at_every_tier` |
| 4 | The delivery time counted from whenever someone closed the purchase | Medium | It counts from the published date | `closing_late_gives_the_supplier_no_extra_time` |
| 5 | A buyer could confirm, and pay the shop, before the goods were ready | Medium | Only after the shop says the goods are ready | `confirming_before_delivery_pays_nobody` |
| 6 | The same account could decide complaints and collect the fee | Medium | It is refused when the contract is published | `the_arbiter_cannot_be_the_treasury` |
| 7 | A spot could be reserved for someone who could never take it. The others deposited in a sheet that would never be complete | Medium | The shop, the workshop, the arbiter, a repeated account and someone who already ordered are refused, and a reserved spot is opened again if its holder joins another way | `a_kept_place_cannot_leave_a_unit_dead` |
| 8 | The payment after a buyer's silence left no event, and nothing said that the workshop's money was waiting | Medium | One event for each order paid, and a new one, `Owed` | `every_step_leaves_an_event` |
| 9 | If everything sold out early, the time to report a problem could end before the published closing date | Medium | It is never counted from before that date | `an_early_close_does_not_shorten_the_time_to_complain` |
| 10 | Closing early also shortened the shop's time to deliver | Small | It counts from the published date | `a_sold_out_purchase_can_close_before_the_date` |
| 11 | A silent buyer whose spot owed money only to the workshop was never charged | Small | What counts is that an order was paid, not the shop's amount | `a_silent_place_that_only_owes_the_workshop_is_still_paid` |
| 12 | Our error numbers were the same as those of USDC | Small | Ours start at 101 | `our_errors_are_numbered_above_the_tokens` |
| 13 | A spot could have a cost that nobody can deposit | Small | It is refused when the sheet is opened | `places_follow_their_rules` |
| 14 | With no stock left, a sheet that could not count still took deposits | Small | It is refused | `the_last_place_is_refused_when_no_stock_is_left` |

The reviews also found rules that were right but had no test. That is where the habit of [breaking them on purpose](broken-rules.md) comes from.

## The API for AI agents

`contracts/gate`, `contracts/mailbox` and `web/server/agents.ts`, 23 December 2026.

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 15 | **The mailbox's compiled Wasm file was an old, deliberately broken version**, left over from a test. It did not send money back. The source was right and the file was not. It was found before publishing | Serious | Everything is compiled again every time, and `deploy.sh` publishes only after those same files pass the tests. GitHub [compares them](../transactions.md#the-code-here-is-the-code-on-stellar) with the ones on Stellar | All of [`gate/src/test.rs`](../../contracts/gate/src/test.rs) |
| 16 | A stranger could make an agent's valid payment go back, and the agent lost the spot | Medium | The mailbox sends it back only if NESTRA itself says no | `a_stranger_cannot_bounce_a_good_payment` |
| 17 | The server could charge for a spot that was impossible to complete, out of date or from another shop | Medium | It asks the contract first | `a spot nobody can take any more is not sold`, in `agent.spec.ts`, and `only the purchases of our own shop are sold here` |
| 18 | If the refund address could not hold USDC, the change was stuck and stopped the order | Medium | The agent is told before paying, and a stuck change stops nothing | `change_that_cannot_be_delivered_does_not_block_the_order`, `A14` |
| 19 | One failed answer from the network could make the server say "nothing was charged" to an agent that had paid. No money was lost, and the next visit fixed it | Medium | A network that fails is never read as a "no" | `a network that fails is never read as "nothing was charged"`, in `agents.test.ts` |
| 20 | If the demo shop's "ready" message failed once, nobody sent it again and the person could not confirm | Medium | It is tried three times, and again each time the order is opened | `the shop is asked again until it has the goods ready` |
| 21 | A payment that fell short stayed in the mailbox until someone called the contract | Small | The next visit sends it back and says so | `G4: a short payment goes back, the answer says so, and the order can still be paid` |
| 22 | Invalid payments waited in the same queue as valid ones | Small | They are refused before they enter the queue | `a payment that is worth nothing is refused before it stands in line` |
| 23 | An agent inside a web page could see the price but not pay | Small | The browser's CORS preflight request gets an answer | `an agent in a web page may send its payment, and only GET is answered` |
| 24 | A stranger could prevent a demo visit from finishing | Small | It no longer matters | `a_strangers_claim_does_not_stop_the_end`, in `demo` |

## The limit for an agent

`contracts/permit` and its screen, 23 December 2026, in two reviews. All of it was found before the site used it.

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 25 | **An agent could open its own shop, buy from itself and keep the whole limit.** The person signed how much and until when, but not where | Serious | The person signs the shop too, and the contract refuses any other | `the_agent_cannot_buy_from_itself` |
| 26 | The person learned about an order only if the agent told them. Without the link they could neither confirm nor complain | Medium | The contract keeps the person's orders, and their page shows them | `the_person_finds_what_was_bought`, `A19` |
| 27 | If the network's answer got lost, the page offered to try again, and that could take a second spot | Medium | The page asks about the same transaction until its time limit passes. If it still does not know, it says so and checks before buying again | `a lost answer is not a lost purchase…`, in `client.test.ts` |
| 28 | If the step that closes the purchase failed once, the change did not come back and the order waited | Medium | Opening the order asks for that step again | `the shop is asked again until it has the goods ready` |
| 29 | The API could say "nothing was charged" about an order that had gone through, if the agent had set another limit | Medium | It asks the contract who has the spot, not which address it expected | `G12: the receipt of an order made with a limit never asks for money…`, in `agents.test.ts` |
| 30 | The link for the receipt was also a link for paying | Small | With `receipt=1` it never asks for money | The same one |
| 31 | Asking twice for the same order was reported as "over the limit" | Small | It says that the order is already in | `the_same_order_is_not_paid_twice` |
| 32 | Leaving the screen while the agent was buying allowed a second purchase | Small | There is one at a time, and the screen shows it when the person comes back | `two taps are one order`, in `permit.test.ts` |
| 33 | If the first reading failed, a permission that was active looked as if it did not exist | Small | The page asks again, and offers to try again | None yet |
| 34 | The drawing of the limit showed equal pieces, whatever each order had set aside | Small | Each piece has its real size | `G19`, in `limit.test.ts` |

## The page and the server, once more

`web`, 23 December 2026: a last review of everything, with the site already published.

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 35 | A canceled purchase could still look ready to pick up | Medium | The page says that it was canceled and gives the money back. The same in the order of an agent | `W2: a purchase that came undone never looks ready to pick up`, `G10: an order that came undone says so, also when nobody has asked for the money yet` |
| 36 | Somebody could send a tiny amount of USDC to the mailbox of an order, and the agent could not pay it any more | Medium | What is not enough goes back, and the order can still be paid | `G4: a short payment goes back, the answer says so, and the order can still be paid` |
| 37 | If an answer got lost and the page was reloaded, the practice agent could buy a second spot | Medium | It looks for the first purchase before making another | `an answer that got lost is looked for before buying again, also after a reload` |
| 38 | Two tabs of the same browser erased each other's purchase, and with it the key of the test account | Medium | They share it | `W8`, in `emily.spec.ts` |
| 39 | On a new phone the fingerprint did not lead to the account or to its purchase | Medium | It finds both on the network, without a server of ours | `W7`, in `find.test.ts` and `chain.spec.ts` |
| 40 | If the test network was down, the visit waited forever and there was nothing else to see | Medium | After 20 seconds the page says so and offers the same visit as a simulation | `W9`, in `chain.spec.ts` |
| 41 | In a browser that saves nothing, or if a screen broke, the page stayed blank | Small | The visit works without keeping anything, and there is a way out of a broken screen | `W8`, in `emily.spec.ts` |
| 42 | The agent API accepted any number of requests | Small | 120 a minute for each address, and 1,200 in total, on each server | `somebody who asks without end is told to wait, and the others are not` |
| 43 | A script that got into the page could have sent data anywhere | Small | The page can only fetch from, and post to, this site and Stellar | None: seen in the published site |
| 44 | Closing the fingerprint window looked like a failure of the network | Small | It says that it was canceled and that no money moved | `A16`, in `chain.spec.ts` |
| 45 | Nothing checked the savings that the page and these documents publish | Small | GitHub repeats the calculations in CI | `B1`, in `savings.test.ts`, and `scripts/prices.py` |

## Three more reviewers

`web`, 23 December 2026. One read the code, another the documents and the third used the site for the first time, on a phone. A fourth checked what they said. They also found 10 mistakes in these documents, all corrected. One of those was serious: the page about [static analysis](static-analysis.md) left out the 10 alerts of `permit`.

Then others looked at the corrections, twice. Number 47 was only half done both times, and our tests did not notice. So we stopped adding checks and changed the idea: now only one tab can act at a time. It is tested with two real tabs, and with the network stopped in the middle.

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 46 | **Make it fail** said that the network was slow when it was working well | Medium | It waits longer there, and starts again each time something happens | `W5`, in `chain.spec.ts`, for a case at its normal speed |
| 47 | With two tabs open, one could replace the purchase where the other had just paid | Medium | Only one tab acts at a time. The other says so and changes nothing | `W8`, in `chain.spec.ts` |
| 48 | On a new phone, only the 200 newest purchases were searched, and the demo makes those in a few hours | Medium | It looks through all of them, 200 at a time | `W7`, in `find.test.ts` |
| 49 | **Start another purchase** also erased the favorites, the saved cutting plans and the leftover pieces | Medium | It only starts another purchase | `A1`, in `emily.spec.ts` |
| 50 | After changing the language, the Back button could leave the page where it was | Medium | It goes back | `W6`, in `emily.spec.ts` |
| 51 | The pieces of a shared sheet add up to more than a whole sheet, and nothing said why | Medium | The page says that the pieces include the cutting | `A1`, in `emily.spec.ts` |
| 52 | An agent that had already paid could read "nothing was charged" if it asked too many times | Small | It says that the link still works and is not paid twice | `somebody who asks without end is told to wait, and the others are not` |
| 53 | Starting over in one tab in the middle of a payment left the other with a purchase that could not go on | Small | What happens in a purchase is written only in that one | `W8`, in `chain.spec.ts` |
| 54 | Canceling the fingerprint when setting a limit looked like a failure of the network, and a warning followed the person to other screens | Small | It says that it was canceled, and only where it happened | `A16`, in `chain.spec.ts`, and `A19`, in `agent.spec.ts` |
| 55 | **Link copied** stayed on the page after changing the plan | Small | It goes away when the plan changes | `W10`, in `emily.spec.ts` |
| 56 | On a phone, a button and a line of help were too narrow, and a sentence used the plural for one unit | Small | They fit, and the sentence works with any number | None: seen on the page |

## Whole-project review (AI reviewers)

The whole project, 23 December 2026: the last corrections, the page on a phone and with the keyboard, the numbers and the comparison, and the code. Another four checked what they said.

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 57 | No real price showed the new part: a shared sheet inside a larger order | Small | Melamine, with the shop's price for 10 or more sheets. 21% less and 28% in the group with the cutting plan of that day, a sheet for 3 people. 18.6% and 25.5% since 24 December 2026 with the plan for 4 people. The shop prices are the same | `scripts/prices.py` and `W1`, in `emily.spec.ts` |
| 58 | If the answer to a deposit got lost, making an account hid that purchase without asking | Medium | The page remembers that a payment is on its way, and asks first | `W8`, in `chain.spec.ts` |
| 59 | On a phone, the main button of the last spot was below the screen, before and after paying | Medium | It is always visible | `A1`, in `emily.spec.ts` |
| 60 | The comparison left out four projects that group purchases on Stellar | Medium | They were described by what they do, without names. The comparison is no longer in the documents because a judge could not check it. They now point to the rule in the code and its tests | None: it is a document |
| 61 | The version of Rust was not pinned, so somebody else could get files different from the published ones | Medium | It is pinned, also on GitHub | [Verify contracts](https://github.com/jfacundoayala/nestra/actions/workflows/verify-contracts.yml), each time a change to the contracts reaches `main` |
| 62 | With the keyboard, the focus got lost after the main actions, and the cards hardly showed it | Small | It goes to what changed, and the ring goes around the card | `A12`, in `emily.spec.ts` |
| 63 | A screen reader was not told about new ideas or an empty search, and several buttons had the same name | Small | It is told, and each one has its own name | `A12`, in `emily.spec.ts`, for the ideas and the search |
| 64 | With the text at twice the size, two screens were wider than the phone | Small | They fit | `A12`, in `emily.spec.ts` |
| 65 | 14 rules named in the tests were not explained anywhere | Small | They are in [the rules](../rules.md) | None: it is a document |
| 66 | In one of our tests of the published site the page stayed blank, as if its program had not arrived. It did not happen again | Small | If that happens, the page says to load it again | `W8`, in `emily.spec.ts` |

## Every English word, read again

24 December 2026. The page was written in Spanish first, and some of the English was a translation that did not say what we meant. We read every English text on the page and in these documents, chose one word for each thing and wrote them down in the [glossary](../glossary.md).

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 67 | One word, *purchase*, meant both what everybody buys together and one person's part of it | Medium | **Group order** and **my order** | None: it was read |
| 68 | "Take back 5.32" could mean returning a product, and "Something is wrong" looked like an error of the page | Medium | **Get 5.32 USDC back** and **Report a problem** | None: it was read |
| 69 | *Offcut*, *greyboard* and "pay in" were words that most buyers do not know or would not use | Small | **Leftover piece**, **gray cardboard** and **deposit** | None: it was read |
| 70 | Nobody could look up what a word means | Small | The page has a [glossary](https://nestramarket.vercel.app/#/glossary), linked at the bottom of every screen | `W11`, in `emily.spec.ts` |

## The whole project once more

25 December 2026. Five AI agents read the contracts, the tests, the server, the page and these documents, one area each. Another five tried to refute what they found. In the code of the purchase contract they found nothing to fix. No contract changed.

| # | What was wrong | Level | Now | Test |
|---|---|---|---|---|
| 71 | In **Cut**, if the answer to a deposit or to its refund got lost, or if somebody left the screen, opened another tab or started over while the sheet was being opened, the page could stop knowing about that money. The contract still held it or had already returned it | Medium | The page keeps the order, asks the contract and lets nobody start another plan until it knows | The test that starts with `Cut:`, in `chain.spec.ts`, and `own.test.ts` |
| 72 | An agent whose payment got no clear answer was told `402`, as if nothing had been sent | Medium | It is told `202` and to open the same link again | `agents.test.ts` |
| 73 | After an order that came undone gave everything back, there was no button to start another one | Small | There is one | `W2`, in `emily.spec.ts` |
| 74 | If preparing a visit got no answer, the page could prepare a second group order | Small | It does not send it again | `visit.test.ts` |
| 75 | Our program that breaks rules on purpose could leave a broken `gate` or `mailbox` compiled for the next contract, so some rows named the wrong test | Medium | It compiles them again after each change, and we repeated those rows | [Rules broken on purpose](broken-rules.md) |
| 76 | No test followed the workshop's money in a forgotten payment, nor took the money out of a mailbox after a complaint | Small | They do. The contracts were right | `a_late_payment_of_a_place_pays_the_workshop_too`, `the_person_can_complain` |
| 77 | These documents said several things more broadly than the code does: who triggers a forgotten payment, how long the network keeps the data, which AI providers Inspire can use and what the arbiter pays | Small | Corrected, each in its page | None: they are documents |

## Sharing a sheet by link

25 December 2026. AI reviewers that had not written the code read the new link of **Cut** before it was published, in three rounds. The last one also looked for repeated code.

| # | What we found | How bad | What we did | Test |
|---|---|---|---|---|
| 78 | Somebody could write a link to an offer with the same areas and other terms, such as a closing date a month away. The page would describe the usual offer | Medium | The page also compares the stock, the dates, who already paid and what is reserved, and shows the cost of the cutting | `join.test.ts` |
| 79 | With an account opened by fingerprint, a refusal of the contract looked like a lost answer, and the person had to wait until the offer closed | Medium | It is read as a refusal, so nothing moved | None: it was read |
| 80 | If the phone closed the page right before the deposit, there was no way to try again | Medium | There is a button. The contract refuses a second deposit in the same spot | The first test that starts with `Cut:`, in `chain.spec.ts` |
| 81 | In our program that breaks rules on purpose, two copies could install Rust at the same time and one stopped. All 151 rules had been checked, but the run ended in red | Small | It installs once, and says so if something does not build | [Rules broken on purpose](broken-rules.md) |
| 82 | If two people opened a sheet in the same second the network could refuse one of them, because both asked for the same purchase number | Medium | It is sent again with the next number, but never when the answer was lost | `two people who open a sheet at the same moment`, in `stellar/own.test.ts`, and `six people at the same moment`, in `chain.spec.ts` |
| 83 | A sheet could be opened when the other spot cost more test USDC than an account can get, so nobody could complete it | Medium | Both spots are checked before opening | `a sheet is only opened if both people could pay for their spot`, in `own.test.ts` |
| 84 | Whoever opened an account by fingerprint between a deposit that got lost and its second try could not try again | Medium | The second try uses the key that made the first one | `a deposit that nobody knows about is tried again in the same spot`, in `stellar/own.test.ts` |
| 85 | Whoever finished with their sheet and opened the link again read that somebody else had taken the spot | Small | The page says that they already have a spot | The first test that starts with `Cut:`, in `chain.spec.ts` |
| 86 | A device with the wrong time read that the link did not match the contract | Small | The page says to check the time | `join.test.ts` |
| 87 | When a complaint returned the whole deposit in two parts, the page called it change | Small | It says that everything came back | `everything came back only if`, in `own.test.ts` |
| 88 | These documents said that nobody opening the link returned the deposit by itself, and that everybody in the group was refunded if one sheet stayed open | Small | They say who has to tap, and that only the people on that sheet are refunded | None: they are documents |
| 89 | If the network took too long right after a deposit was confirmed, the page showed the sheet and also said that it could not confirm it | Small | Reading again is separate from sending, so what is done is never told as a failure | None: it was read |

## An outside review

25 December 2026. An outside review read the project. We checked each claim against the code before changing anything. No contract changed.

| # | What we found | How bad | What we did | Test |
|---|---|---|---|---|
| 90 | 20 orders of 1 unit take every place for whole units, so real buyers are refused and the purchase can fail. All the money comes back | Medium | It is written as a [known risk](../security.md#known-risks). Fixing it needs a new contract, which is on the [roadmap](../roadmap.md) | `twenty_orders_of_one_unit_keep_real_buyers_out`, `shared_sheets_cannot_save_a_purchase_full_of_tiny_orders` |
| 91 | These documents did not say that the arbiter's time starts when the time to report a problem ends, not at the complaint | Small | [The contract](../contract.md#deadlines) says it | None: it is a document |
| 92 | These documents said that every deposit has a way out, but a workshop's share waits in the contract if its account can never receive USDC again | Small | The sentence says so | `a_workshop_that_cannot_receive_does_not_stop_the_supplier` |
| 93 | The description of **Inspire** did not say that the published site answers from our written ideas | Small | It says so | None: it is a document |
| 94 | A practice visit stopped when the giver of test money refused a top-up, even if the demo already held enough for it | Small | The visit goes on when the demo holds what one visit takes | `a top-up that fails stops only a visit that the demo cannot pay for` |
| 95 | Each practice purchase of the agent left in the server's account the 20 test USDC the demo lends it | Small | The server sends them back, and the purchase is sold even if that fails | `the USDC the demo gives the server goes back to the demo`, `the purchase is sold even if that USDC cannot go back` |
| 96 | Two browser tests could pass without checking. One forgave any error when it read a balance and the other skipped its check in a slow run | Small | The first accepts only the answer of an account that never held USDC, and the second checks on every run | `A19` in `agent.spec.ts` and `W5 on Stellar` in `chain.spec.ts` |
| 97 | Footer links were 16 px tall, and small text inside some boxes was under 12 px | Small | Links and fold-out titles are at least 24 px tall, and small text never goes under 12 px | None: it was measured on the page at 360 px |

## A shared sheet that stays open for days

25 December 2026. Whoever opens a sheet from **Cut** now chooses how long it stays open: 15 minutes, 24 hours or 7 days. A reviewer who had not written the change read it against the code. No contract changed.

| # | What we found | How bad | What we did | Test |
|---|---|---|---|---|
| 98 | A deposit whose answer got lost kept that browser out of every other sheet until the offer closed. That was 15 minutes before, and now it could be 7 days | Medium | An approval is good for about an hour. So 90 minutes after the last attempt an empty spot means the deposit never got in, and the browser is free | `an offer can stay open for days, so a deposit without an answer stops holding the browser once nothing signed for it is good any more` |
| 99 | The second person was not told, before the deposit, the latest moment at which a silent shop gives the money back | Small | The page says it above the button | `Cut: two people in two browsers share a sheet through its link, and each one pays only their part` |
| 100 | The page asked the contract every 6 seconds for as long as the offer was open | Small | After 10 minutes it asks once a minute, and at once when the person comes back to the tab | `the page asks the contract every six seconds for ten minutes and then once a minute` |
| 101 | In **Explore**, tapping a material also listed its leftovers and its full sheets under the open orders | Small | Only orders with an open spot are listed, so the list is what the number said | `Explore counts what is open of each material, and a tap shows only the orders of that one` |
| 102 | The new list of materials used a style name the home picture already had, and the three choices of time were drawn as wide as text fields | Small | The list has its own name, and the choices are drawn as choices | None: it was seen on the page at 360 px |
| 103 | The number on a material's button could differ from the list below it when a search or a filter was still on | Small | Choosing a material clears them | `Explore counts what is open of each material, and a tap shows only the orders of that one` |
| 104 | With the new white melamine board of 18 mm chosen, **Cut** said that the published 18 mm sheet was not for that material, and it is | Small | A published sheet names every material of the list that comes in it | `a format names a material only when the list has that very one`, and `the cut plan follows the sheet somebody chooses, and its link too` |
| 105 | The mix of purchases in the business model was not the one that `scripts/prices.py` added up | Small | The script adds up the published mix and stops if it does not reach the wage it names | `python scripts/prices.py`, in CI |

## Links, the simulation and the phone

25 December 2026. An outside review used the page on a phone and on a computer. We measured each finding on the page before changing anything. No contract changed.

| # | What we found | How bad | What we did | Test |
|---|---|---|---|---|
| 106 | A shared link lost the language and the simulation of whoever sent it, so it opened in another language or on the real version | Medium | Every link to send is made in one place. It carries the language being read, and the simulation when the sender is in it. The link to join a sheet on Stellar never leads to the simulation | `a link to send carries the language being read, and the simulation only when it is one`, `Outside review: a shared link keeps the language and the simulation of who sends it` |
| 107 | **Cut** opened a plan from somebody else's link as if the person had made it | Small | A note says the plan came in a link and that opening it did not reserve or pay for anything | `W10` |
| 108 | In the simulation the money sentences of **My order** said the money was on Stellar, and the notice was at the foot of some screens | Medium | A line under the header says it once, on the first screen, and links to the version that uses Stellar when there is one. The foot of every screen keeps saying it. Those sentences, and the ones of the shop's side, now say what the program would hold | `The demo says it is one once, on the first screen, and the foot of every screen keeps saying it`, `W2: she always sees who has her money`, and the first `S1` |
| 109 | The shared sheet of **Cut** showed bare numbers such as 524400 | Small | It shows the percentage of the pieces, the area in mm² and the cutting in USDC. The exact number of the contract stays below, to compare it | `Audit: the plan of Cut becomes a shared sheet that somebody else can join, and the simulation says it is one and links nothing` |
| 110 | On a phone some names and prices were 1 to 3 px apart | Small | There are at least 12 px at 320, 360 and 390 px in both languages | `Outside review: on a phone a name and its price never touch, and no price is cut in two lines` |
| 111 | The page called the person "you" and, on the same screen, spoke of Emily as somebody else | Small | What the person does is told to them, and Emily is only the name of the part they play | `What happened: after the pickup the purchase is told step by step, as a simulation that says so`, and `A18` |
| 112 | The deposit did not say when the money comes back, and on a computer its button was 1,076 px down | Medium | The two deadlines are next to the button, and the second one says that it counts from the end of the first even if the order closes earlier. The button stays in view | `Outside review: on a computer the deposit stays in view, and what gets the focus is not behind it` |
| 113 | Closing and getting the change back looked like the same step twice | Small | A sentence says why they are two | `W2` |
| 114 | On a phone the home was 7,534 px tall | Small | It is 5,967 px. It shows three shops with a button to all of them, and where each number comes from folds | `Home: the example under the title shows the problem and what the person pays, in both languages`, and `A22` |
| 115 | The words contract, Demo contract and 402 were not explained where they first appear | Small | Each screen says what they are the first time | `how the agent paid is told in three steps, and the simulation says it is one and links nothing` |
| 116 | In the simulation the agent screen led nowhere, and the finished order of the team was replaced by the visitor's own without saying so | Small | The agent screen leads to the real one and to the last spot. The other screen says whose order it is, or that there is none yet, and links to the real one | `Outside review: Explore searches first, saving in Cut is not the main step, and the fee of NESTRA says what it is`, `What happened: after the pickup the purchase is told step by step, as a simulation that says so` |
| 117 | In **Explore** the main button was to post and not to search, in **Cut** it was to save, and the fee of a leftover piece had no explanation | Small | The search goes first and the other two buttons are secondary. The fee says if it is the fixed one or 4% on each side | `Outside review: Explore searches first, saving in Cut is not the main step, and the fee of NESTRA says what it is` |
| 118 | Somebody with a keyboard went through the whole menu on each screen, and the drawing of a sheet said nothing to a screen reader | Medium | The first stop skips to the content, and each drawing lists its sheet and its pieces with their sizes | `Outside review: with the keyboard the first stop skips the menu, and leaves the address alone`, `Outside review: the drawing of a sheet is told in words, with its size and its pieces` |
| 119 | **Inspire** offered a glass top to protect a table as an answer to "a glass table" or "something to protect my baby" | Medium | What it goes with no longer counts as what it is. The ideas of the AI are also told that the shop cuts glass, stone, tile and fiber cement | `web/src/data/wish.test.ts` and `web/server/inspire.test.ts` |
| 120 | "Una tabla para cortar", the usual Spanish for a cutting board, and "a bread board" were read as a wish without an idea and not as something that touches food | Medium | Both are refused for food, and the AI is not asked | `web/src/data/wish.test.ts` |
| 121 | After choosing a language, Back could lead to an address that still asked for the other one, and loading the page again changed the language | Small | The address stops asking for it, and the links between the two versions carry the language in use | `W6: the language somebody chose stays, even over the link they came with` |
| 122 | On a computer the materials of **Explore** were in one narrow column, and the button of the home that names the shops led to the top of that screen | Medium | They use the whole width, and the button leads to the shops | `Explore counts what is open of each material, and a tap shows only the orders of that one`, and `A22` |

## What we decided to leave

None of these lets anyone take somebody else's money.

| What can happen | Why it stays |
|---|---|
| A workshop with bad intentions can use up the 12 sheets of a purchase, and the shop cannot replace it | The shop chooses its workshop. Nobody's money is touched: it goes back when the purchase closes |
| A spot can be reserved for an account that never comes or cannot hold USDC, and that sheet is never complete | The workshop chooses who it reserves for. The others get their deposits back when the purchase closes |
| Three open sheets of 6 spots lower the orders of whole units a purchase accepts from 20 to 14 | It comes from the limit that keeps every step small |
| A payment fails if the workshop stops being able to receive USDC at that very moment | It is sent again, and the workshop's part is set aside |
| Money owed to a workshop whose account never works again has no other way out | It belongs to the workshop, and nobody else should be able to move it |
| With a limit, a workshop secretly working with the agent can set a high price for its shared sheet | The person chose the shop, and the shop chose the workshop. It cannot go over the limit, and the person can complain |
| With a limit, the agent can pick a purchase that closes up to 30 days later, and that money waits in the contract until then | The person chose the shop, and the shop sets the closing date. It cannot go over the limit, and it comes back if the purchase does not fill |
| The list of what an agent bought keeps the last 20 orders | It keeps the step small. An older order still works, and its event stays on the network. The next version will store each order separately |
| Some refunds publish the event `Returned` but not `Undone`: a late delivery, an arbiter who does not answer and a shop that can never be paid | It would need a new contract, for a detail that moves no money |
