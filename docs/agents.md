# Agents

NESTRA has no agent of its own. It opens the door to the one you already use, if it can pay with [x402](https://x402.org).

## For the person

1. Open **My project → Buy with your AI agent** and enter with your fingerprint or face.
2. Copy the request and give it to your agent. It already contains your account as the `owner`.
3. When the agent finishes, it gives you a link. Open it to see the order.
4. After picking up the piece, confirm it there. **Only your fingerprint or face can do it.** You can also report a problem.

x402 clients usually stop at 1 dollar per payment. The deposit is 20 test USDC, so you have to allow it first.

## For the agent

`GET /api/agents` lists the open spots: material, size, deposit, expected cost and an `order` link.

`GET` the `order` link with an x402 client.

| Field | Meaning |
|---|---|
| `purchase` | Already filled in |
| `refund` | The Stellar address that receives what is not spent. It must be able to hold USDC |
| `owner` | Optional. The address of the person who will pick it up. If it is missing, the owner is `refund` |

| Answer | Meaning |
|---|---|
| `402` | The price, and the address to pay. Scheme `exact`, network `stellar:testnet`, USDC. You pay no network fee |
| `200` | You are in. The receipt has every transaction and `seeYourOrder`, the link for the person |
| `202` | Paid, but not in yet. Open the same link again. You will not pay twice |
| `400` | Something in the order is wrong. Nothing was charged |
| `409` | The spot was taken while you paid. The money went back |
| `410` | The spot is gone. Nothing was charged |

A complete buyer, written with the official `@x402/fetch` client, is in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts).

## How the money is protected

x402 is made for paying a seller at once. Physical goods need something else, because the piece has not been cut yet.

```mermaid
sequenceDiagram
    participant A as Agent
    participant S as NESTRA server
    participant G as Gate contract
    participant M as Mailbox of this order
    participant N as NESTRA contract
    participant P as Person
    A->>S: GET order
    S-->>A: 402, pay to the mailbox
    A->>S: Signed payment
    S->>M: USDC arrives
    S->>G: enter(order)
    G->>M: Create it and use what arrived
    M->>N: take(spot)
    N-->>M: Change, once the purchase closes
    M-->>A: Change goes to the refund address
    P->>M: confirm() or dispute()
    M->>N: Same, for this order only
    N->>N: Shop and workshop get paid
```

- **Each order has its own mailbox.** Its address is calculated from the purchase, the spot, the limit, the owner and the refund address. Changing any of them changes the address, so nobody can alter an order that has been paid.
- **The contract checks what arrived**, not what the agent or our server says.
- **If the spot was taken, or the payment was short, late or repeated**, the money goes back to the refund address.
- **If our server stops halfway**, anyone can finish the order by calling `enter`.
