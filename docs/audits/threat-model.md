# What someone could try

The letters are those of STRIDE: **S** pretending to be someone else, **T** changing something, **R** denying it, **I** seeing what is private, **D** getting in the way, **E** doing more than allowed.

## Who trusts whom

```mermaid
flowchart LR
    subgraph Phone["The person's phone"]
        F[Fingerprint] --- W[NESTRA page]
    end
    X[Anyone's AI agent]
    subgraph Ours["Our server"]
        A[Agent API]
        I[Inspire]
    end
    subgraph Chain["Stellar"]
        G[Gate and mailbox] --> N[NESTRA contract]
        N --> U[USDC]
    end
    O[Stellar RPC server] 
    W -- "1. what it asks to sign is compared with what was tapped" --> O
    O --> N
    X -- "2. the contract can be asked for the address to pay" --> A
    A -- "3. the contract checks what arrived" --> G
    W -- "4. material, size and a short request, without contact details" --> I
```

The money is only in the contract. Our server and our page can fail or lie, and the contract still pays only the buyer, the shop, the workshop or the fee.

## Against the purchase

| Threat | | What stops it | Test | What is left |
|---|---|---|---|---|
| Buying, confirming, complaining, publishing or deciding in someone else's name | S | Each of those steps needs that person's signature | `each_step_needs_the_right_signature`, `shared_steps_need_the_right_signature`, `deliver_needs_the_supplier` | Whoever steals a key acts as its owner |
| Being paid twice, or paid and refunded, or sending the money to a third party | T E | The state is saved before the money moves. The steps anyone can call do not choose where it goes | `any_step_in_any_order_1` to `4`, `random_campaigns_1` to `4`, `random_shared_purchases`, `open_steps_need_no_signature` | No external audit |
| Changing the price, the fee or the code with money inside | T E | There is no administrator and no way to upgrade | `unsafe_settings_cannot_be_deployed`. GitHub compares the code with the one on Stellar, and looks for any call that could replace it | A mistake in an open purchase cannot be repaired either |
| The arbiter keeps the money or helps a friend | E | It can only answer complaints, and only in two ways: approve that order's normal payment, or refund that buyer. It cannot be the shop, the workshop, a buyer or the fee account | `a_complaint_freezes_only_that_order`, `the_arbiter_cannot_be_the_treasury` | Today our team holds both keys, and the contract compares addresses, not people. See [Security](../security.md#who-can-do-what-with-the-money) |
| The shop says "ready" and it is not | R | The buyer can complain in time | `late_complaint_is_rejected`, `an_early_close_does_not_shorten_the_time_to_complain` | **Not stopped:** a buyer who says nothing loses the money |
| A buyer complains without a reason | R | The arbiter can pay the shop | `arbiter_can_pay_the_supplier_and_a_buyer_can_withdraw_a_complaint` | **Not stopped** if the arbiter does not answer: `an_unanswered_false_complaint_costs_the_shop_the_lower_price` |
| The shop disappears | D | After the delivery time, everyone takes everything back | `undelivered_purchase_returns_everything` | The money can wait up to 60 days: 30 to fill the group and 30 to deliver |
| One frozen account stops the payments of the others | D | Each one is paid separately. A shop that cannot receive USDC has a deadline | `a_workshop_that_cannot_receive_does_not_stop_the_supplier`, `money_the_supplier_cannot_receive_goes_back_in_the_end` | The issuer of USDC can freeze accounts, in principle also the contract's |
| Filling a purchase to spoil it | D | The deposit has to reach the best price, there is a limit per buyer, and 12 sheets at most | `stock_cannot_be_blocked_for_almost_nothing`, `one_buyer_cannot_sink_an_offer`, `opening_and_withdrawing_units_has_an_end`, `twenty_orders_of_one_unit_keep_real_buyers_out`, `shared_sheets_cannot_save_a_purchase_full_of_tiny_orders` | **Not stopped:** 20 orders of 1 unit take every place for whole units, and that money comes back. See [Security](../security.md#known-risks) |
| The network archives the data while there is money inside | D | Every step that changes a purchase renews that purchase and the contract for 110 days or more. The longest purchase lasts 104. The USDC contract keeps our balance entry for 30 days after its last use. If it is archived, the next transaction prepared with a simulation restores it, for a slightly higher network fee | `stored_data_outlives_every_deadline` | Money that nobody claims for months would need its data restored first |
| Denying a step | R | A signature on the network and an event for each one | `every_step_leaves_an_event` | The network does not prove the pickup, only what each one said |

## Against an agent's order

| Threat | | What stops it | Test | What is left |
|---|---|---|---|---|
| Our server gives a false address to pay | S T | The contract tells anyone the right one | `A14`, in `agent.spec.ts` | x402 clients do not compare it by themselves, and the address proves the order, not who published the purchase. [How to check both](../agents.md#check-the-address-before-you-pay) |
| Changing an order that is already paid | T | The address of the mailbox comes from the order: another order has another address | `a_payment_for_a_spot_that_is_gone_goes_back` | The agent chooses who picks it up: the person has to look |
| Sending back an agent's good payment before it is used | D | Until the order is in, `collect` moves nothing, and `enter` sends money back only if it is less than agreed or NESTRA refuses the spot. If NESTRA cannot answer, it keeps the payment for another try | `a_stranger_cannot_bounce_a_good_payment`, `a_stranger_cannot_get_in_the_way` | If the refund address cannot hold USDC, the change waits |
| Showing a link to a contract that looks like ours | S | The page asks the gate and the purchase, not the link | `G10: a look-alike contract that our door did not make is not shown` | |
| Using someone's limit without being their agent | S | The agent signs each order, and the contract knows who it is | `nobody_else_can_use_the_permission` | Whoever steals the agent's key can use what is left of the limit |
| An agent keeps its user's money | E | The allowance is for the permit contract. The owner and the refund address of every order are the person | `the_agent_buys_and_never_has_the_money` | |
| An agent opens its own shop and buys from itself | E | The person signs the shop too, and the contract compares it with the one of the purchase | `the_agent_cannot_buy_from_itself` | A workshop chosen by that shop sets the price of its shared sheets. If it secretly works with the agent, it could be paid too much, up to the limit |
| An agent buys and says nothing | R | The contract keeps the person's orders, and their page shows them | `the_person_finds_what_was_bought`, `A19` | It keeps the last 20. Many small orders could push one out of the list, but not out of the network: the event stays and the order can still be disputed |
| An answer that gets lost makes someone buy twice | T | The page and the agent API ask about the same transaction before sending another | `client.test.ts`, `the_same_order_is_not_paid_twice` | An agent written by someone else has to do it too. [How](../agents.md#with-a-limit) |
| An agent spends more, or later, than allowed | E | The USDC contract enforces the amount and the date, and so do we | `the_agent_cannot_go_over_the_limit`, `the_permission_ends_on_its_date`, `no_mix_of_purchases_goes_over_the_limit` | It can spend the limit badly: it controls how much and in which shop, not what |
| Overloading the agent API | D | Invalid payments are refused before they enter the queue | `a payment that is worth nothing is refused before it stands in line` | **Not stopped:** each server counts its own requests, 120 a minute for each address, so it stops a persistent program, but not a real attack. It holds only test money |

## Against the page and the server

| Threat | | What stops it | Test | What is left |
|---|---|---|---|---|
| Someone else's fingerprint uses the account | S | OpenZeppelin's smart account and its fingerprint verifier | `A16`, in `chain.spec.ts` | Tested with a simulated fingerprint. Losing every copy of the passkey loses the account |
| A Stellar RPC server that lies asks you to sign something else | T | The page compares it before the fingerprint and stops | `W3`, in `guard.test.ts` and `chain.spec.ts` | If the page itself is changed, nothing else makes this check |
| Our page inside someone else's, to steal a tap | T E | The server forbids it (`frame-ancestors 'none'` and `X-Frame-Options: DENY`) | None: seen in the published site | Nothing we know of |
| A script that gets into the page sends data or a signature to someone else | I E | The page runs only its own files and talks only to this site and to Stellar (`default-src` and `connect-src`) | None: seen in the published site | A library that we use and that becomes malicious would still be one of our files. Versions are pinned |
| Reading personal data | I | The contract stores accounts and amounts. The AI gets the material, the size and a short request, without emails, links or long numbers | `I4`, in `inspire.test.ts` and `wish.test.ts` | Accounts, amounts and dates are public forever. A name written in the request is not recognized, so the page asks not to write personal data |
| Emptying the demo or moving its people | D E | They obey only the demo contract. Without money it prepares nothing | `only_the_demo_can_move_its_people`, `an_empty_pot_prepares_nothing` | **Not stopped:** anyone can call the demo contract and use up its test USDC. The page buys more |
