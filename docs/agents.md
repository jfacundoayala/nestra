# Agents

NESTRA is about buying without wasting material, money or time. An agent is an extra: it watches for the last spot so that its person does not have to. NESTRA has no agent of its own, and opens the door to the one you already use. There are two ways in:

| | [Its own money](#its-own-money) | [With a limit](#with-a-limit) |
|---|---|---|
| Who pays | The agent, with [x402](https://x402.org) | The person. The agent never holds the money |
| What the person signs | Nothing | One permission: this agent, in this shop, up to this much, until this date |
| What the agent needs | USDC. It pays no network fee | A Stellar key, and a little XLM for the network fee |
| Who keeps the limit | The agent's own wallet | Stellar |
| Where the change goes | To the address the agent gives | To the person, always |

In both, the money stays protected until the pickup, and **only the person can confirm it**.

## With a limit

The person opens [**Buy with your AI agent**](https://nestramarket.vercel.app/#/agent), enters with a fingerprint or face and chooses the agent, the limit and how long it lasts. One touch signs it. The page has a practice agent, so you can see it work without having one, and keeps a list of what each agent bought.

The agent then signs **one contract call**, and either it has the spot or nothing moved:

1. `GET /api/agents`. Each spot has a `withALimitFromYourPerson` block with the contract, the call and its arguments.
2. Fill in `owner` with your person's account, and sign the call with the key they allowed:

```sh
stellar contract invoke --network testnet --source <the agent's key> \
  --id CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX \
  -- buy --owner <your person> --purchase <from the list> --shared 0 --seat 2 --limit 200000000
```

3. `GET` the link in `then`. It closes the purchase, sends the change to the person and returns the receipt with `seeYourOrder`. Give them that link. This link **never asks for money**: if the order is not in, it answers `404` and says so.

| Argument | Type | What it is |
|---|---|---|
| `owner` | Address | The person. They own the order and get the change |
| `purchase`, `shared`, `seat` | u32 | The spot, as the list gives it |
| `limit` | i128 | The most this order can cost, in units of 0.0000001 USDC. `200000000` is 20 USDC |

**All of `limit` counts against the permission,** although the order ends up costing less. With a permission of 30, an order of 20 that costs 14.68 leaves 10 to spend. The other 5.32 goes back to the person, not to the agent's limit.

| Error | Meaning | What to do |
|---|---|---|
| `301` | No permission: it was never given, was taken back or its date passed | Ask your person |
| `302` | The order can cost more than what is left. Nothing moved | Ask your person |
| `303` | NESTRA did not take the order: the spot is gone, or `limit` is below the deposit in the list. Nothing moved | Read the list again, and send `limit` exactly as given |
| `304` | You already have this same order | Open the `then` link |
| `305` | Only for the person: a limit of zero, or a date that passed | |
| `306` | That purchase is from a shop your person did not choose. Nothing moved | Buy only from the `shop` that `get_permit` answers, or ask your person |
| `10` | It comes from USDC: your person has less money than the order needs. Nothing moved | Ask your person |

If the transaction was accepted and then **failed** on the ledger, someone else took the spot a moment before: nothing moved, so read the list again. If you **do not know** what happened, wait until the time limit of your transaction has passed and open the `then` link: it says whether the order is in. `left` also tells how much of the permission remains. Buying again without asking can take a second spot, because two different spots are two orders.

```sh
stellar contract invoke --network testnet --send=no --source-account <any account> \
  --id CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX -- left --owner <your person>
```

`get_permit` answers who the agent is, the `shop`, the first limit and `until`, the last ledger in which it can buy. There is a ledger about every 5 seconds. `get_orders` answers the last 20 orders bought for that person, so they find them even if the agent says nothing.

A complete agent of this kind is the test `G11` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts). It uses only what `/api/agents` says.

**What the limit does not do**

- It controls how much and in which shop, not what: the agent still chooses the spot.
- Trusting a shop includes trusting the workshops it chooses, and a workshop sets the price of its own shared sheets. An agent in league with one of them could buy badly, up to the limit. The person can still complain about each order.
- Each person has one permission at a time, and a new one replaces the one before. Taking it back does not undo what was already bought.
- The contract remembers the last 20 orders of each person. Older ones still work and their events stay on the network, but this list no longer shows them.

## Its own money

### For the person

1. Open **My project → Buy with your AI agent** and enter with your fingerprint or face.
2. Copy the request and give it to your agent. It already contains your account as the `owner`.
3. When the agent finishes, it gives you a link. Open it to see the order.
4. After picking up the piece, confirm it there. **Only your fingerprint or face can do it.** You can also report a problem.

x402 clients usually stop at 1 dollar per payment. The deposit is 20 test USDC, so you have to allow it first.

### For the agent

`GET /api/agents` lists the open spots: material, size, deposit, expected cost and an `order` link.

`GET` the `order` link with an x402 client. Before paying, [check the address](#check-the-address-before-you-pay).

| Field | Meaning |
|---|---|
| `purchase` | Already filled in |
| `refund` | The Stellar address that receives what is not spent. It must be able to hold USDC |
| `owner` | Optional. The address of the person who will pick it up. If it is missing, the owner is `refund` |

| Answer | Meaning |
|---|---|
| `402` | The price, and the address to pay. If less than the deposit had arrived, it also says that it went back. Scheme `exact`, network `stellar:testnet`, USDC. You pay no network fee |
| `200` | You are in. The receipt has every transaction and `seeYourOrder`, the link for the person |
| `202` | The payment was sent, but you are not in yet. Open the same link again. You will not pay twice |
| `400` | Something in the order is wrong. Nothing was charged |
| `409` | The spot was taken while you paid. The money went back |
| `410` | The spot is gone. Nothing was charged |
| `429` | Too many requests. This one charged nothing. If you had already paid, open the same link in a minute: you will not pay twice |
| `503` | Stellar did not answer, so nothing can be said about the payment yet. Open the same link again |

Any other method than `GET` gets `405`. An agent that runs inside a web page can pay too: the door answers the question browsers ask first.

A complete buyer, written with the official `@x402/fetch` client, is the test `A14` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts).

### Check the address before you pay

Our server tells you where to pay, and x402 clients do not check it. **The contract can tell you the right address**, without us. It sends nothing and costs nothing:

```sh
stellar contract invoke --network testnet --send=no \
  --id CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ \
  --source-account GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 \
  -- address_of --order '{"purchase":209,"shared":0,"seat":2,"limit":"200000000",
    "owner":"CARH75VUTETIVVU36O7JBLQK2DKL7VCYXBU7ZDFTGVKDKKZYYZ6CQYJI",
    "refund":"GASKFMD5SDPQCNDGKXX7WVRHL4GHUW6FB73GT2EEJILKFV47M7G373UM"}'
```

Put your own `purchase`, `owner` and `refund`. What it answers must be the `payTo` of the `402`. This example is the [order we published](transactions.md#an-ai-agent-buys-with-x402), and it answers `CDG3WUW4ICFA5AIQNS3WNB3SE5IMGXF3ZY6D43ASZMEEH3EOUUYL2NWX`. Any existing account works as `--source-account`: it signs nothing. If you gave no `owner`, use your refund address in both.

The address proves the order, not whose purchase it is, because anyone can publish in NESTRA. The purchase says who sells:

```sh
stellar contract invoke --network testnet --send=no \
  --id CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ \
  --source-account GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 \
  -- get --id 209
```

In the purchases that `/api/agents` lists today, `supplier` is `CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ`, the contract of the demo.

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

With a limit, the same mailbox is used, and the first half is shorter:

```mermaid
sequenceDiagram
    participant P as Person
    participant A as Agent
    participant L as Permit contract
    participant U as USDC
    participant G as Gate and mailbox
    participant N as NESTRA contract
    P->>L: allow(agent, shop, 30, until)
    L->>U: Allowance for this contract, not for the agent
    A->>L: buy(person, spot, 20)
    L->>U: Move 20 from the person to the mailbox
    L->>G: enter(order)
    G->>N: take(spot)
    N-->>P: Change, once the purchase closes
    P->>G: confirm() or dispute()
```

The person's allowance is for the permit contract, which can only pay a NESTRA order that belongs to that person and whose change goes back to them. It holds no money, has no owner and cannot be changed. USDC itself keeps the count and the date, so a mistake of ours in either could not spend more than what the person signed. The shop is checked by our contract, because USDC knows nothing about shops.
