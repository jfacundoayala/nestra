# Agents

**NESTRA works fully without any AI.** This is an extra for people who already use an agent. It watches for the last spot so that you do not have to. We have no agent of our own and NESTRA works with the one you already use. There are [two ways](#agents) to do it.

| | You give it a limit | It has its own money |
|---|---|---|
| Who pays | You. **The agent never holds your money** | The agent pays with [x402](https://x402.org) |
| What you do | One touch to approve this agent, this shop, the most it can spend and the last date | Give it a request that already names you as the owner |
| Who enforces the limit | Stellar. Neither the agent nor NESTRA can go over it | The agent's own wallet |

Either way a contract holds the money until the pickup and only you can confirm it. x402 was made for paying a seller right away. Here the shop is paid when you have your piece. If the spot was taken, the money goes back.

**[Try it with the practice agent](https://nestramarket.vercel.app/#/agent)** if you do not have one. Yours can start at [`/api/agents`](https://nestramarket.vercel.app/api/agents) and can [use the contract to check](#check-the-address-before-you-pay) the address we tell it to pay.

NESTRA is about buying without wasting material, money or time. An agent is an extra: it watches for the last spot so that its user does not have to. NESTRA has no agent of its own: it works with the one you already use. There are two ways in:

| | [Its own money](#its-own-money) | [With a limit](#with-a-limit) |
|---|---|---|
| Who pays | The agent, with [x402](https://x402.org) | The person. The agent never holds the money |
| What the person signs | Nothing | One permission: this agent, in this shop, up to this much, until this date |
| What the agent needs | USDC. It pays no network fee | A Stellar key, and a little XLM for the network fee |
| Who enforces the limit | The agent's own wallet | Stellar |
| Where the change (the unspent money) goes | To the address the agent gives | To the person, always |

In both, the money stays protected until the pickup, and **only the person can confirm it**.

## With a limit

The person opens [**Buy with your AI agent**](https://nestramarket.vercel.app/#/agent), signs in with a fingerprint or face and chooses the agent, the limit and how long it lasts. One touch signs it. The page has a practice agent, so you can see how it works without an agent of your own, and keeps a list of what each agent bought.

The agent then signs **one contract call**, and either it gets the spot or no money moves:

1. `GET /api/agents`. Each spot has a `withALimitFromYourPerson` block with the contract, the call and its arguments.
2. Set `owner` to your user's account, and sign the call with the key they allowed:

```sh
stellar contract invoke --network testnet --source <the agent's key> \
  --id CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX \
  -- buy --owner <your user's account> --purchase <from the list> --shared 0 --seat 2 --limit 200000000
```

3. `GET` the link in `then`. It closes the purchase, sends the change to the person and returns the receipt with `seeYourOrder`. Give them that link. This link **never asks for money**: if the order did not go through, it answers `404` and says so.

| Argument | Type | What it is |
|---|---|---|
| `owner` | Address | The person. They own the order and get the change |
| `purchase`, `shared`, `seat` | u32 | The spot, as the list gives it |
| `limit` | i128 | The most this order can cost, in units of 0.0000001 USDC. `200000000` is 20 USDC |

**All of `limit` counts against the permission,** even if the order ends up costing less. With a permission of 30, an order of 20 that costs 14.68 leaves 10 to spend. The other 5.32 goes back to the person, not to the agent's limit.

| Error | Meaning | What to do |
|---|---|---|
| `301` | No permission: it was never given, it was removed or it expired | Ask your user |
| `302` | The order could cost more than what is left of the limit. Nothing moved | Ask your user |
| `303` | NESTRA did not accept the order: the spot is gone, or `limit` is below the deposit in the list. Nothing moved | Read the list again, and send `limit` exactly as given |
| `304` | You already have this same order | Open the `then` link |
| `305` | Only the person can get this one: the limit is zero or the date has passed | |
| `306` | That purchase is from a shop your user did not choose. Nothing moved | Buy only from the `shop` that `get_permit` returns, or ask your user |
| `10` | This one comes from the USDC contract: your user has less money than the order needs. Nothing moved | Ask your user |

If the transaction was accepted and then **failed** on the ledger, someone else took the spot a moment before: nothing moved, so read the list again. If you **do not know** what happened, wait until your transaction has expired (its time bounds have passed) and open the `then` link: it says whether the order went through. `left` also tells you how much of the limit remains. Buying again without checking can take a second spot, because two different spots are two orders.

```sh
stellar contract invoke --network testnet --send=no --source-account <any account> \
  --id CAEQDFUOKJSVMGRACB4XZ3F42KA2A5ERL5RAPAU6Y33V4QCKWESGBHPX -- left --owner <your user's account>
```

`get_permit` returns the agent, the `shop`, the original limit and `until`, the last ledger in which it can buy. A new ledger closes about every 5 seconds. `get_orders` returns the last 20 orders bought for that person, so they can find them even if the agent says nothing.

A complete agent of this kind is the test `G11` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts). It uses only what `/api/agents` says.

**What the limit does not do**

- It controls how much and in which shop, not what: the agent still chooses the spot.
- Trusting a shop includes trusting the workshops it chooses, and a workshop sets the price of its own shared sheets. An agent secretly working with one of them could make bad purchases, up to the limit. The person can still report a problem with each order.
- Each person has one permission at a time, and a new one replaces the one before. Removing it does not cancel what was already bought.
- The contract remembers the last 20 orders of each person. Older ones still work and their events stay on the network, but this list no longer shows them.

## Its own money

### For the person

1. Open **My project → Buy with your AI agent** and sign in with your fingerprint or face.
2. Copy the request and give it to your agent. It already contains your account as the `owner`.
3. When the agent finishes, it gives you a link. Open it to see the order.
4. After picking up the piece, confirm it there. **Only your fingerprint or face can do it.** You can also report a problem.

x402 clients usually have a limit of 1 dollar per payment. The deposit is 20 test USDC, so you have to raise that limit first.

### For the agent

`GET /api/agents` lists the open spots: material, size, deposit, expected cost and an `order` link.

`GET` the `order` link with an x402 client. Before paying, [check the address](#check-the-address-before-you-pay).

| Field | Meaning |
|---|---|
| `purchase` | Already filled in |
| `refund` | The Stellar address that receives what is not spent. It must be able to hold USDC: a `G…` account needs a USDC trustline first |
| `owner` | Optional. The address of the person who will pick it up. If it is missing, the owner is `refund` |

| Answer | Meaning |
|---|---|
| `402` | The price, and the address to pay. If an earlier payment was smaller than the deposit, it also says that it was returned. Scheme `exact`, network `stellar:testnet`, USDC. You pay no network fee |
| `200` | You have the spot. The receipt has every transaction and `seeYourOrder`, the link for the person |
| `202` | The payment was sent, but you do not have the spot yet. Open the same link again. You will not pay twice |
| `400` | Something in the order is wrong. Nothing was charged |
| `409` | The spot was taken while you paid. The money went back |
| `410` | The spot is gone. Nothing was charged |
| `429` | Too many requests. This request did not charge you anything. If you had already paid, open the same link in a minute: you will not pay twice |
| `503` | Stellar did not answer, so we cannot tell yet whether the payment arrived. Open the same link again |

Any method other than `GET` gets `405`. An agent that runs inside a web page can pay too: the server answers the browser's CORS preflight request.

A complete buyer, written with the official `@x402/fetch` client, is the test `A14` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts).

### Check the address before you pay

Our server tells you where to pay, and x402 clients do not check it. **The contract can tell you the right address**, without us. It sends nothing and costs nothing:

```sh
stellar contract invoke --network testnet --send=no \
  --id CAC6IRSJMOVM5ENYZXQOSGQU7RBGTQGIAP6WUGOV4ZXOD7SMWP6C5KEJ \
  --source-account GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 \
  -- address_of --order '{"purchase":495,"shared":0,"seat":2,"limit":"200000000",
    "owner":"CCOAFIOHCVOW3JFY5ERVP3K7J6D6LVYNNX5YWNZ3JNLW7PYZGPW36YT7",
    "refund":"GDFRZ75XW3YEKATGC7DE2MKUO76WYTLQQNOFZVDMX24VIDHJUX3LQKYO"}'
```

Put your own `purchase`, `owner` and `refund`. The address it returns must match the `payTo` in the `402`. This example is the [order we published](transactions.md#an-ai-agent-buys-with-x402), and it answers `CB7AWFOHUDH6M2GYQOG77YFRZSOBYN2D7SERDJNGACCDQCAF26LBUK46`. Any existing account works as `--source-account`: it signs nothing. If you gave no `owner`, use your refund address in both.

The address proves which order you are paying, not who published the purchase, because anyone can publish on NESTRA. The purchase itself says who the seller is:

```sh
stellar contract invoke --network testnet --send=no \
  --id CDPDANCHNY6O6YGKH32OCAA5G4WV2O6MXEUT63NLHA56TRMCAPTM5RMQ \
  --source-account GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5 \
  -- get --id 495
```

In the purchases that `/api/agents` lists today, `supplier` is `CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ`, the contract of the demo.

## How the money is protected

x402 is made for paying a seller right away. Physical goods need something else, because the piece has not been cut yet.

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

The person's allowance is for the permit contract, which can only pay a NESTRA order that belongs to that person and whose change goes back to them. It holds no money, has no owner and cannot be changed. The USDC contract itself enforces the amount and the date, so a mistake in our contract could not spend more than what the person signed. The shop is checked by our contract, because USDC knows nothing about shops.
