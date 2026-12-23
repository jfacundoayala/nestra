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

`GET` the `order` link with an x402 client. Before paying, [check the address](#check-the-address-before-you-pay).

| Field | Meaning |
|---|---|
| `purchase` | Already filled in |
| `refund` | The Stellar address that receives what is not spent. It must be able to hold USDC |
| `owner` | Optional. The address of the person who will pick it up. If it is missing, the owner is `refund` |

| Answer | Meaning |
|---|---|
| `402` | The price, and the address to pay. Scheme `exact`, network `stellar:testnet`, USDC. You pay no network fee |
| `200` | You are in. The receipt has every transaction and `seeYourOrder`, the link for the person |
| `202` | The payment was sent, but you are not in yet. Open the same link again. You will not pay twice |
| `400` | Something in the order is wrong. Nothing was charged |
| `409` | The spot was taken while you paid, or less than the deposit had arrived. The money went back |
| `410` | The spot is gone. Nothing was charged |
| `503` | Stellar did not answer, so nothing can be said about the payment yet. Open the same link again |

Any other method than `GET` gets `405`. An agent that runs inside a web page can pay too: the door answers the question browsers ask first.

A complete buyer, written with the official `@x402/fetch` client, is in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts).

## Check the address before you pay

Our server tells you where to pay, and x402 clients do not check it. **The contract can tell you the right address**, without us. It sends nothing and costs nothing:

```sh
stellar contract invoke --network testnet --send=no \
  --id CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ \
  --source-account GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 \
  -- address_of --order '{"purchase":45,"shared":0,"seat":2,"limit":"200000000",
    "owner":"CANAUSWGB2DPXAWGBEWMXMH7CMKBVVRPMFM2LIBVAPYXR4MGGZPDDHB6",
    "refund":"GCO52C4MOQHX227GCUQBZYHUUNOAEML3CR2YAVATUUL54OKF73DO25CT"}'
```

Put your own `purchase`, `owner` and `refund`. What it answers must be the `payTo` of the `402`. This example is the [order we published](transactions.md#an-ai-agent-buys-with-x402), and it answers `CAOOD74EDJPXOXENUULU4TZG3JSEJGNJJRIYTZCROK7FVTSEUW75BRGV`. Any existing account works as `--source-account`: it signs nothing. If you gave no `owner`, use your refund address in both.

The address proves the order, not whose purchase it is, because anyone can publish in NESTRA. The purchase says who sells:

```sh
stellar contract invoke --network testnet --send=no \
  --id CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ \
  --source-account GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 \
  -- get --id 45
```

In the demo, `supplier` is `CAEWCW2FORYCNOZDPLHDELKRZ6LR6BSFDGKJX7ZPMLUJTSK6P73JFR7R`.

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
- **If the network fails halfway**, our server never says that nothing was charged. It asks you to open the same link again.
- **If the spot was taken, or the payment was short, late or repeated**, the money goes back to the refund address.
- **If our server stops halfway**, anyone can finish the order by calling `enter`.
