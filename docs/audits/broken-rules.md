# Rules broken on purpose

A test that passes proves little if it would also pass with the rule missing. So we take the contracts, break one rule, run the tests, put the rule back and go on to the next. If no test fails, a test is missing.

**Of 151 changes, the tests noticed 149. The other two repeat a check that is already somewhere else.** [The run on GitHub](https://github.com/jfacundoayala/nestra/actions/runs/51844153873).

The tables below are from that run, on 25 December 2026. Before it we fixed our program. It could leave a broken `mailbox` or `gate` compiled for the next contract, so some rows of an earlier table named a test that failed for that reason.

They are in the four contracts a purchase uses: `nestra`, `gate`, `mailbox` and `permit`. `demo` and `person` only set up the demo, and we did not break them.

`mailbox` and `person` have no test file of their own. The tests of `gate` and `permit` run the compiled `mailbox` and the tests of `demo` run the compiled `person`, the same Wasm files that get published.

The list of changes is in [`contracts/mutants.txt`](../../contracts/mutants.txt) and the program that makes them is [`scripts/mutants.py`](../../scripts/mutants.py). It works on copies: the contracts are never touched.

## What the first full run taught us

The first time we ran all of them together, on 23 December 2026, the tests noticed [122 of 128](https://github.com/jfacundoayala/nestra/actions/runs/51342494581). That run is marked as failed because of the other six:

| Change | What was happening | What we did |
|---|---|---|
| The space for the saw is not left at the edge | No test looked at the edge of the sheet | New test, `the_edge_turned_parts_and_empty_parts_count` |
| A turned part is measured as if it was not | No test turned a part | The same new test |
| A part of size zero is accepted | No test tried it | The same new test |
| The arbiter can be the one who receives the fee | A test did notice, but our program could not read its answer | We fixed the program |
| A negative refund is accepted | Nothing changes | It is a second lock |
| A short payment is enough | Nothing changes | It is a second lock |

The three rules without a test were right in the contract. The contract did not change. The 23 of `permit` came later. The tables below include them.

## Two checks that repeat another one

- **A negative refund is accepted.** What goes back is the deposit, minus what the order cost, minus what was already returned. A buyer only buys if the deposit covers the cost, and an order that got everything back can never be charged later. So the result is never below zero, and the check never has to decide.
- **A short payment is enough.** Without this check, the mailbox tries to take the spot with less money than it needs. USDC refuses to move more than what is there, the spot is not taken, and the money goes back. The same as with the check.

We keep both. They cost nothing and they protect the money if something around them changes one day.

## All of them

The codes, such as P8 or E6, are the numbers of [the rules](../rules.md). Many rows end in "and 3 more": those are other tests that also failed.

### `nestra`: 116

| What we broke | The test that noticed |
|---|---|
| P8: a complete shared unit does not count as a unit | `a_late_payment_of_a_place_pays_the_workshop_too` and 13 more |
| P8, P10: an unfinished shared unit buys anyway | `a_sheet_shared_by_link_that_goes_wrong_returns_everything` and 3 more |
| A spot reserved for one person can be taken by another | `a_kept_place_cannot_leave_a_unit_dead` and 1 more |
| P9: a complete shared unit does not use stock | `the_last_place_is_refused_when_no_stock_is_left` |
| P7: the last spot does not take what is left of the price | `a_place_covers_its_cost_at_every_tier` and 3 more |
| E9: what the workshop could not receive is not recorded | `a_late_payment_of_a_place_pays_the_workshop_too` and 2 more |
| More than 3 unfinished shared units at once | `a_finished_unit_makes_room_for_another` and 2 more |
| A shared unit with any number of spots | `places_follow_their_rules` |
| No event when the goods are ready | `every_step_leaves_an_event` |
| No event when a spot is taken | `every_step_leaves_an_event` |
| The fee of the workshop is not charged | `a_late_payment_of_a_place_pays_the_workshop_too` and 8 more |
| The workshop can take a spot | `places_follow_their_rules` |
| The workshop can change after a shared unit is open | `places_follow_their_rules` |
| What was returned is not recorded, so it can be taken twice | `a_disputed_order_stays_frozen_until_the_arbiter_runs_out_of_time` and 16 more |
| P12: a deposit only has to cover the first price step | `a_place_covers_its_cost_at_every_tier` |
| The automatic payment looks at the money of the shop and forgets the workshop | `a_silent_place_that_only_owes_the_workshop_is_still_paid` |
| No event for an automatic payment | `every_step_leaves_an_event` |
| No event when the workshop could not receive | `a_late_payment_of_a_place_pays_the_workshop_too` and 1 more |
| A spot can be reserved for someone who has already joined | `a_kept_place_cannot_leave_a_unit_dead` |
| Two spots can be reserved for the same person in two units | `a_kept_place_cannot_leave_a_unit_dead` |
| The workshop can withdraw a unit with deposits | `the_workshop_can_withdraw_a_unit_nobody_deposited_in` and 4 more |
| A withdrawn unit counts as complete | `opening_and_withdrawing_units_has_an_end` and 1 more |
| A withdrawn unit still counts as unfinished | `opening_and_withdrawing_units_has_an_end` and 1 more |
| A unit can be withdrawn without the signature of the workshop | `shared_steps_need_the_right_signature` |
| A unit can be opened without the signature of the workshop | `shared_steps_need_the_right_signature` |
| The workshop can be chosen without the signature of the shop | `shared_steps_need_the_right_signature` |
| C10: no limit on payments when a unit is opened | `orders_and_places_fit_in_fifty_payments` and 1 more |
| C10: no limit on payments when someone joins | `orders_and_places_fit_in_fifty_payments` |
| C12: a sold out purchase cannot close before its date | `a_sheet_shared_by_link_closes_at_once_and_each_one_pays_their_part` and 9 more |
| C12: a purchase that is not sold out can close before its date | `a_sheet_shared_by_link_closes_at_once_and_each_one_pays_their_part` and 4 more |
| More than 5 price steps | `tiers_must_be_few_and_get_cheaper` |
| Two price steps with the same quantity | `tiers_must_be_few_and_get_cheaper` |
| Two price steps with the same price | `tiers_must_be_few_and_get_cheaper` |
| C4: a limit that does not cover the fee is accepted | `the_limit_must_reach_the_best_price_with_the_fee` |
| An error number that the USDC contract also uses (110) | `a_token_failure_does_not_look_like_one_of_ours` and 1 more |
| No event when a purchase is created | `every_step_leaves_an_event` |
| No event when the workshop is chosen | `every_step_leaves_an_event` |
| No event when someone joins | `every_step_leaves_an_event` |
| No event when a shared unit is opened | `every_step_leaves_an_event` |
| No event when a shared unit is withdrawn | `every_step_leaves_an_event` |
| No event when the purchase closes | `every_step_leaves_an_event` |
| A failed purchase says a price in its event | `every_step_leaves_an_event` |
| No event when money goes back | `a_late_payment_of_a_place_pays_the_workshop_too` and 1 more |
| No event for a complaint | `every_step_leaves_an_event` |
| No event when an order is undone | `every_step_leaves_an_event` |
| The event of a payment hides the fee | `every_step_leaves_an_event` |
| No event when the fees are collected | `every_step_leaves_an_event` |
| No event when the workshop collects what was waiting | `every_step_leaves_an_event` |
| A taken spot can be taken again | `places_follow_their_rules` and 4 more |
| A negative refund is accepted | None: it is a [second lock](#two-checks-that-repeat-another-one) |
| Closing early shortens the time to deliver | `a_sold_out_purchase_can_close_before_the_date` |
| P13: taking another spot does not release the one that was reserved | `a_kept_place_cannot_leave_a_unit_dead` |
| P13: buying whole units does not release the spot that was reserved | `a_kept_place_cannot_leave_a_unit_dead` |
| P13: releasing a reserved spot also releases other people's | `a_kept_place_cannot_leave_a_unit_dead` and 1 more |
| E9: a second payment the workshop could not receive replaces the first | `a_workshop_that_cannot_receive_does_not_stop_the_supplier` and 1 more |
| A unit can be opened in a closed purchase | `a_sold_out_purchase_can_close_before_the_date` |
| The workshop can be chosen in a closed purchase | `a_sold_out_purchase_can_close_before_the_date` |
| The event of an automatic payment names another buyer | `a_late_payment_of_a_place_pays_the_workshop_too` and 1 more |
| The event of an automatic payment hides the workshop | `every_step_leaves_an_event` |
| Two spots in one unit can be reserved for the same person | `a_kept_place_cannot_leave_a_unit_dead` |
| A spot can be reserved for the shop, the workshop or the arbiter | `a_kept_place_cannot_leave_a_unit_dead` |
| A buyer can become the workshop | `a_shared_unit_needs_a_workshop` |
| No maximum for the work of a spot | `places_follow_their_rules` |
| No maximum for the deposit of a spot | `places_follow_their_rules` |
| A complete unit still counts as unfinished | `a_finished_unit_makes_room_for_another` and 1 more |
| An error number that the USDC contract also uses (101) | `our_errors_are_numbered_above_the_tokens` |
| The events of a payment come in another order | `every_step_leaves_an_event` |
| E16: the time to complain can end before the published date | `an_early_close_does_not_shorten_the_time_to_complain` and 1 more |
| A spot that nobody could pay for is accepted | `places_follow_their_rules` |
| P9: a unit can be opened when there is no stock | `the_last_place_is_refused_when_no_stock_is_left` |
| P9: a deposit goes into a unit that can no longer count | `a_sheet_shared_by_link_that_goes_wrong_returns_everything` and 1 more |
| P12: any deposit is enough to take a spot | `a_place_covers_its_cost_at_every_tier` and 2 more |
| C13: the same person can take two spots | `places_follow_their_rules` and 4 more |
| P15: no limit on units per purchase | `opening_and_withdrawing_units_has_an_end` |
| A spot can be taken in a closed purchase | `a_sold_out_purchase_can_close_before_the_date` |
| The late payment is not tried before giving the money back | `a_late_payment_of_a_place_pays_the_workshop_too` and 1 more |
| E8: a late payment the shop cannot receive counts as paid | `money_the_supplier_cannot_receive_goes_back_in_the_end` |
| A late payment forgets the workshop and the fee | `a_late_payment_of_a_place_pays_the_workshop_too` and 1 more |
| A purchase can be created without the signature of the shop | `each_step_needs_the_right_signature` |
| The shop does not have to sign that the goods are ready | `deliver_needs_the_supplier` |
| Anyone can confirm for a buyer | `each_step_needs_the_right_signature` |
| Anyone can complain for a buyer | `each_step_needs_the_right_signature` |
| Anyone can decide a complaint | `each_step_needs_the_right_signature` |
| E6: the arbiter can answer after the time is over | `an_absent_arbiter_means_the_buyer_wins` |
| The arbiter can decide an order nobody complained about | `a_complaint_freezes_only_that_order` |
| E1: an order can be paid before the goods are ready | `confirming_before_delivery_pays_nobody` and 4 more |
| An order can be paid twice | `a_complaint_freezes_only_that_order` and 1 more |
| E5: a complaint is accepted after the time is over | `late_complaint_is_rejected` |
| E3: the goods can be marked as ready after the delivery time | `closing_late_gives_the_supplier_no_extra_time` and 1 more |
| The goods can be marked as ready twice | `silent_buyers_do_not_block_the_supplier` |
| E3: a purchase that was not delivered keeps the money | `a_sheet_shared_by_link_that_goes_wrong_returns_everything` and 10 more |
| E6: if the arbiter does not answer, the money stays locked | `a_disputed_order_stays_frozen_until_the_arbiter_runs_out_of_time` and 11 more |
| E7: the automatic payment does not wait for the time to complain | `an_early_close_does_not_shorten_the_time_to_complain` and 1 more |
| The price of a buyer is rounded down | `one_more_buyer_never_raises_the_price` and 5 more |
| The price of a spot is rounded down | `random_shared_purchases` |
| C5: the price counts buyers who do not accept it | `buyer_below_price_is_left_out_and_fully_refunded` and 7 more |
| C5: the first price step is used instead of the best one | `a_complaint_freezes_only_that_order` and 42 more |
| C7: a buyer whose limit is too low buys anyway | `a_limit_below_the_price_plus_fee_does_not_buy` and 6 more |
| C9: one buyer can take so much that the rest cannot reach the minimum | `one_buyer_cannot_sink_an_offer` |
| A buyer can order more than the maximum per person | `stock_cannot_be_blocked_for_almost_nothing` |
| The purchase can sell more than its stock | `rejects_abuse` and 1 more |
| More than 20 orders in a purchase | `the_buyer_list_is_limited` and 1 more |
| The arbiter can be the one who receives the fee | `the_arbiter_cannot_be_the_treasury` |
| The fee has no maximum | `unsafe_settings_cannot_be_deployed` |
| A shop that cannot receive USDC can publish | `a_supplier_who_cannot_receive_cannot_publish` |
| A workshop that cannot receive USDC can be chosen | `a_shared_unit_needs_a_workshop` |
| The fees can be collected twice | `fees_are_exact_and_reach_the_treasury` |
| What was waiting for the workshop can be collected twice | `a_workshop_that_cannot_receive_does_not_stop_the_supplier` |
| Money can be taken out of an open purchase | `rejects_abuse` and 3 more |
| Parts can overlap | `layout_accepts_good_and_rejects_bad_plans` |
| The space for the saw is not left between parts | `layout_accepts_good_and_rejects_bad_plans` |
| A part can stick out of the sheet | `layout_accepts_good_and_rejects_bad_plans` and 1 more |
| The space for the saw is not left at the edge | `the_edge_turned_parts_and_empty_parts_count` |
| A turned part is measured as if it was not | `the_edge_turned_parts_and_empty_parts_count` |
| A part of size zero is accepted | `the_edge_turned_parts_and_empty_parts_count` |
| A plan with parts missing is accepted | `layout_accepts_good_and_rejects_bad_plans` |

### `mailbox`: 10

| What we broke | The test that noticed |
|---|---|
| A short payment is enough | None: it is a [second lock](#two-checks-that-repeat-another-one) |
| Anyone can confirm an agent's order | `an_agent_pays_and_its_person_picks_up` |
| Anyone can complain about an agent's order | `the_person_can_complain` |
| A payment can be sent back before it is used | `a_stranger_cannot_get_in_the_way` |
| G5: the order forgets that it is already in | `a_second_payment_goes_back` and 4 more |
| G5: a second payment buys again | `a_second_payment_goes_back` |
| G4: a payment that does not buy stays in the mailbox | `a_payment_for_a_spot_that_is_gone_goes_back` and 2 more |
| The change is not taken out of the purchase | `an_agent_pays_and_its_person_picks_up` and 2 more |
| If NESTRA does not answer, a good payment is sent back | `a_stranger_cannot_bounce_a_good_payment` |
| A refund that fails undoes the whole order | `change_that_cannot_be_delivered_does_not_block_the_order` |

### `gate`: 2

| What we broke | The test that noticed |
|---|---|
| Every order has the same mailbox | `a_payment_for_a_spot_that_is_gone_goes_back` |
| The mailbox is created twice | `a_second_payment_goes_back` and 2 more |

### `permit`: 23

| What we broke | The test that noticed |
|---|---|
| G11: anyone gives a permission in the name of another person | `a_mailbox_that_was_already_open_works` and 15 more |
| G11: whoever asks can use the permission | `a_new_permission_replaces_the_old_one` and 1 more |
| G12: the change goes to the agent | `a_mailbox_that_was_already_open_works` and 2 more |
| G12: the order belongs to the agent | `a_mailbox_that_was_already_open_works` and 1 more |
| G13: only the token says that it is over the limit | `the_agent_cannot_go_over_the_limit` |
| G13: the permission is for more than what was signed | `a_mailbox_that_was_already_open_works` and 15 more |
| G14: the date is not checked, only the token's | `the_permission_ends_on_its_date` |
| G14: it ends one ledger early | `the_permission_ends_on_its_date` |
| G14: the network forgets the permission before its date | `the_permission_ends_on_its_date` |
| G15: stopping the agent does not remove the allowance | `the_person_can_stop_the_agent` |
| G15: stopping the agent does not remove it from the permission | `the_person_can_stop_the_agent` |
| G15: anyone can stop it | `it_says_what_happened` and 2 more |
| G16: a spot that is gone does not undo the purchase | `a_spot_that_is_gone_costs_nothing` and 1 more |
| G16: the same order is paid twice | `the_same_order_is_not_paid_twice` |
| A mailbox that exists counts as bought | `a_mailbox_that_was_already_open_works` |
| A permission with no limit or no date is accepted | `a_permission_needs_a_limit_and_a_date` |
| G18: the agent can buy from any shop | `the_agent_cannot_buy_from_itself` |
| G16: an order that already went through is reported as over the limit | `the_same_order_is_not_paid_twice` |
| The shared unit and the spot are swapped | `it_takes_the_spot_the_agent_chose` |
| The shared unit is always the first | `it_takes_the_spot_the_agent_chose` |
| G19: the order is not recorded for the person | `the_person_finds_what_was_bought` |
| G19: the network forgets the list before the order ends | `the_person_finds_what_was_bought` |
| The list of orders grows without limit | `the_person_finds_what_was_bought` |

## How to repeat it

```bash
python scripts/mutants.py                # all of them: several hours on one computer
python scripts/mutants.py saw signature  # only those that say "saw" or "signature"
```

On GitHub, [Deep checks](https://github.com/jfacundoayala/nestra/actions/workflows/deep-checks.yml) splits them across eight machines.
