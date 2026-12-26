# Agents

**NESTRA works fully without any AI.** This is an extra for people who already use an agent. The last spot can open while you are not looking, so your agent watches for it. We have no agent of our own. There are two ways in.

| | [Its own money](#its-own-money) | [With a limit](#with-a-limit) |
|---|---|---|
| Who pays | The agent, with [x402](https://x402.org) | The person. The agent never holds the money |
| What the person signs | Nothing | One permission for this agent, in this shop, up to this much, until this date |
| What the agent needs | Test USDC. It pays no network fee | A Stellar key and a little XLM for the network fee |
| Who enforces the limit | The agent's own wallet | The USDC token's allowance for the amount and the date. Our permit contract for the shop |
| Where the unspent money goes | To the refund address the agent gives | To the person, always |

Either way a contract holds the money until the pickup and **only the person can confirm it**. x402 was made for paying a seller right away. Here the 402 payment goes to a contract made for that order and the shop is paid when the person has the piece. If the spot was already taken, the same `enter` call that tries to use the payment sends it back. Money that is already in a purchase never returns by itself. Someone has to ask the contract for it with `claim`, and for these orders `collect` in the mailbox makes that call and anyone can send it.

**What exists today**

- **Testnet only.** Our server is its own x402 facilitator. It verifies and settles each payment with `ExactStellarScheme` from `@x402/stellar/exact/facilitator`. The account that pays the network fees is new each time the server starts and gets its test XLM from Friendbot. Friendbot does not exist on the main network, so this setup cannot run there.
- **One fixed demo spot.** [`/api/agents`](https://nestramarket.vercel.app/api/agents) lists one spot, the 460 × 304 mm piece of the demo with a deposit of 20 test USDC. Our server sets up the group order behind it and prepares a new one when the spot is taken. An agent cannot yet choose a material or a size.
- **The shop is our Demo contract.** No real shop is behind it.
- **You have to raise the client's cap.** The `@x402/fetch` client refuses any payment above 1 dollar by default and the deposit is 20 test USDC. [The buyer recipe](#a-buyer-in-twenty-lines) shows the setting.

**[Try it with the practice agent](https://nestramarket.vercel.app/#/agent)** if you do not have one. The practice agent uses a limit and not x402.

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

- It controls how much and in which shop. It does not control what. The agent still chooses the spot.
- Trusting a shop includes trusting the workshops it chooses, and a workshop sets the price of its own shared sheets. An agent secretly working with one of them could make bad purchases, up to the limit. The person can still report a problem with each order.
- Each person has one permission at a time, and a new one replaces the one before. Removing it does not cancel what was already bought.
- The contract remembers the last 20 orders of each person. Older ones still work and their events stay on the network, but this list no longer shows them.

## Its own money

### For the person

1. Open **My project → Buy with your AI agent** and sign in with your fingerprint or face.
2. Copy the request and give it to your agent. It already contains your account as the `owner`.
3. When the agent finishes, it gives you a link. Open it to see the order.
4. After picking up the piece, confirm it there. **Only your fingerprint or face can do it.** You can also report a problem.

The `@x402/fetch` client has a default cap of 1 dollar per payment. The deposit is 20 test USDC, so you have to raise that cap first. [How](#a-buyer-in-twenty-lines).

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
| `202` | The payment was sent, or may have been, but you do not have the spot yet. Open the same link again. You will not pay twice |
| `400` | Something in the order is wrong. Nothing was charged |
| `409` | The spot was taken while you paid. The money went back |
| `410` | The spot is gone. This request did not charge you anything. If you had already paid, open the same link again: you will not pay twice |
| `429` | Too many requests. This request did not charge you anything. If you had already paid, open the same link in a minute: you will not pay twice |
| `503` | Stellar did not answer, so we cannot tell yet whether the payment arrived. Open the same link again |

Any method other than `GET` gets `405`. An agent that runs inside a web page can pay too: the server answers the browser's CORS preflight request.

### A buyer in twenty lines

This is what test `A14` in [`web/e2e/agent.spec.ts`](../web/e2e/agent.spec.ts) does, with `@x402/fetch` and `@x402/stellar` 2.35.0. You need Node 24 and a Stellar testnet account that holds 20 test USDC. Its secret key goes in `AGENT_SECRET` and its public address in `AGENT_ADDRESS`.

```sh
npm install @x402/fetch@2.35.0 @x402/stellar@2.35.0
```

```js
// buyer.mjs
import { wrapFetchWithPaymentFromConfig } from '@x402/fetch'
import { createEd25519Signer } from '@x402/stellar'
import { ExactStellarScheme } from '@x402/stellar/exact/client'

const NETWORK = 'stellar:testnet'
const USDC = 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA' // Circle's test USDC
const signer = createEd25519Signer(process.env.AGENT_SECRET, NETWORK)
const rpc = { url: 'https://soroban-testnet.stellar.org', horizonUrl: 'https://horizon-testnet.stellar.org' }

const payingFetch = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: NETWORK, client: new ExactStellarScheme(signer, rpc) }],
  // Without this the client stops at 1 dollar. 200000000 is 20 USDC in units of 0.0000001.
  spendControls: { allowedAssets: [{ network: NETWORK, asset: USDC, maxAmountPerPayment: '200000000' }] },
})

const { spots } = await (await fetch('https://nestramarket.vercel.app/api/agents')).json()
const order = spots[0].order.replace(/&refund=.*/, `&refund=${process.env.AGENT_ADDRESS}`)
const answer = await payingFetch(order)
console.log(answer.status, await answer.json())
```

`200` means you have the spot. The receipt has every transaction and the change, 5.32 USDC, goes back to `AGENT_ADDRESS`. To buy for a person add `&owner=` and their address to the link. Then only they can confirm the pickup.

Three things to know before you run it.

- The cap is yours to raise. Without `spendControls` the client refuses to pay 20 USDC and no money moves.
- The answer of `/api/agents` brings this same `spendControls` block, ready to pass to the client.
- If someone takes the spot first you get `409` with the money already back, or `410` before paying. Read `/api/agents` again. Our server then prepares the same spot in a new group order.

### Check the address before you pay

Our server tells you where to pay and an x402 client does not check it. **The contract can tell you the right address**, without us. It sends nothing and costs nothing:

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
