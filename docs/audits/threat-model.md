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
        A[Door for agents]
        I[Inspire]
    end
    subgraph Chain["Stellar"]
        G[Gate and mailbox] --> N[NESTRA contract]
        N --> U[USDC]
    end
    O[Stellar node] 
    W -- "1. what it asks to sign is compared with what was tapped" --> O
    O --> N
    X -- "2. the address to pay can be asked to the contract" --> A
    A -- "3. the contract checks what arrived" --> G
    W -- "4. material and size, nothing about the person" --> I
```

The money is only in the contract. Our server and our page can fail or lie, and the contract still pays only the buyer, the shop, the workshop or the fee.

## Against the purchase

| Threat | | What stops it | Test | What is left |
|---|---|---|---|---|
| Buying, confirming, complaining, publishing or deciding in someone else's name | S | Each of those steps needs that person's signature | `each_step_needs_the_right_signature`, `shared_steps_need_the_right_signature`, `deliver_needs_the_supplier` | Whoever steals a key acts as its owner |
| Being paid twice, or paid and refunded, or sending the money to a third party | T E | The state is saved before the money moves. The steps anyone can call do not choose where it goes | `any_step_in_any_order_1` to `4`, `random_campaigns_1` to `4`, `random_shared_purchases`, `open_steps_need_no_signature` | No external audit |
| Changing the price, the fee or the code with money inside | T E | There is no administrator and no way to upgrade | `unsafe_settings_cannot_be_deployed`, and GitHub compares the code | A mistake in an open purchase cannot be repaired either |
| The arbiter keeps the money or helps a friend | E | It can only answer complaints, and only with two destinations: that buyer or the shop. It cannot be the shop, the workshop, a buyer or the fee account | `a_complaint_freezes_only_that_order`, `the_arbiter_cannot_be_the_treasury` | Today our team holds both keys, and the contract compares addresses, not people. See [Security](../security.md#who-can-do-what-with-the-money) |
| The shop says "ready" and it is not | R | The buyer can complain in time | `late_complaint_is_rejected`, `an_early_close_does_not_shorten_the_time_to_complain` | **Not stopped:** a buyer who says nothing loses |
| A buyer complains without a reason | R | The arbiter can pay the shop | `arbiter_can_pay_the_supplier_and_a_buyer_can_withdraw_a_complaint` | **Not stopped** if the arbiter does not answer: `an_unanswered_false_complaint_costs_the_shop_the_lower_price` |
| The shop disappears | D | After the delivery time, everyone takes everything back | `undelivered_purchase_returns_everything` | The money can wait up to 60 days: 30 to fill the group and 30 to deliver |
| One frozen account stops the payments of the others | D | Each one is paid apart. A shop that cannot receive has a last date | `a_workshop_that_cannot_receive_does_not_stop_the_supplier`, `money_the_supplier_cannot_receive_goes_back_in_the_end` | The issuer of USDC can freeze accounts, in principle also the contract's |
| Filling a purchase to spoil it | D | The deposit has to reach the best price, there is a limit per buyer, and 12 sheets at most | `stock_cannot_be_blocked_for_almost_nothing`, `one_buyer_cannot_sink_an_offer`, `opening_and_withdrawing_units_has_an_end` | With several accounts and real money it is possible |
| The network forgets the data while there is money inside | D | Every step renews it for 110 days or more. The longest purchase lasts 104 | `stored_data_outlives_every_deadline` | Money that nobody claims for months would need its data restored first |
| Denying a step | R | A signature on the network and an event for each one | `every_step_leaves_an_event` | The network does not prove the handover, only what each one said |

## Against an agent's order

| Threat | | What stops it | Test | What is left |
|---|---|---|---|---|
| Our server names a false address to pay | S T | The contract tells anyone the right one | `A14`, in `agent.spec.ts` | x402 clients do not compare it by themselves, and the address proves the order, not whose purchase it is. [How to check both](../agents.md#check-the-address-before-you-pay) |
| Changing an order that is already paid | T | The address of the mailbox comes from the order: another order has another address | `a_payment_for_a_spot_that_is_gone_goes_back` | The agent chooses who picks it up: the person has to look |
| Sending back an agent's good payment before it is used | D | The mailbox moves nothing until the order is in. If NESTRA cannot answer, it keeps the payment for another try | `a_stranger_cannot_bounce_a_good_payment`, `a_stranger_cannot_get_in_the_way` | If the refund address cannot hold USDC, the change waits |
| Showing a link to a contract that looks like ours | S | The page asks the gate and the purchase, not the link | `G10: a look-alike contract that our door did not make is not shown` | |
| Saturating the door | D | Worthless payments are refused before the line | `a payment that is worth nothing is refused before it stands in line` | **Not stopped:** the door has no limit of its own. It holds only test money |

## Against the page and the server

| Threat | | What stops it | Test | What is left |
|---|---|---|---|---|
| Another finger uses the account | S | OpenZeppelin's smart account and its fingerprint verifier | `A16`, in `chain.spec.ts` | Tested with a simulated fingerprint. Clearing the browser loses the account |
| A Stellar node that lies asks for another signature | T | The page compares it before the fingerprint and stops | `W3`, in `guard.test.ts` and `chain.spec.ts` | If the page itself is changed, nothing else compares |
| Our page inside someone else's, to steal a tap | T E | The server forbids it (`frame-ancestors 'none'`) | None: seen in the published site | There is no `script-src` policy yet |
| Reading personal data | I | The contract stores accounts and amounts. The AI gets the material and the size | `I4`, in `inspire.test.ts` | Accounts, amounts and dates are public for ever |
| Emptying the demo or moving its people | D E | They obey only the demo contract. Without money it prepares nothing | `only_the_demo_can_move_its_people`, `an_empty_pot_prepares_nothing` | **Not stopped:** anyone can call the demo contract and use up its test USDC. The page buys more |
