# Architecture

**The money and the rules live on Stellar. The page shows and helps, but does not decide.** If the page is down, the contract still gives everyone what is theirs.

The page talks straight to Stellar. The server code has [three functions](#the-server). One lists the open spot for agents and takes their x402 payments. It verifies and settles each payment itself and pays its network fee, but the contract decides where the money goes. The other two run Inspire and its optional pictures.

```mermaid
flowchart LR
    P[Person, with a fingerprint] --> W[Web page]
    W -->|signs and sends| N[(NESTRA contract)]
    A[AI agent] -->|x402 payment| S[Server functions]
    A -->|within its user's limit| L[Permit]
    S --> G[Gate and one mailbox per order]
    L --> G
    G --> N
    N -->|pickup confirmed, or no problem reported in time| T[Shop, workshop, fee]
    N -->|if something fails| B[Back to the buyer]
```

| Folder | What is inside |
|---|---|
| [`contracts/nestra`](../contracts/nestra) | The group order. It holds the deposits until the pickup |
| [`contracts/gate`](../contracts/gate), [`mailbox`](../contracts/mailbox), [`permit`](../contracts/permit) | Orders paid by AI agents and a person's limit for theirs |
| [`contracts/demo`](../contracts/demo) and [`person`](../contracts/person) | Prepare a group order for each visitor and play the other people |
| [`web`](../web) | The page. The functions for agents and Inspire are in `web/server` |
| [`scripts`](../scripts) | Publish everything with one command and check our savings and fees again |

There is no database. Open purchases, open spots and balances are read from the contract. The browser remembers which purchase belongs to this visit, and [a new phone can find it](#accounts).

## Who decides what

| Question | Page | Contract |
|---|---|---|
| Where each part goes on the sheet | **Decides** | Can check a finished plan |
| Final price and who receives what | Shows it | **Decides** |
| Who may confirm the pickup, report a problem or be paid | | **Decides** |
| Deadlines | Shows them | **Enforces them** |

Fitting parts is hard work and checking them is cheap. That is why they are done in different places. After each step, and when it is opened again, the page also compares its own calculations with the contract's. If they differ it shows an error and does not move on.

## The contracts

| Contract | What it does | Holds money |
|---|---|---|
| [`nestra`](../contracts/nestra) | The purchase: price steps, shared units, refunds, complaints and payments. See [The contract](contract.md) | Yes, until the pickup |
| [`gate`](../contracts/gate) | Gives the address of the mailbox of an agent's order, and creates it once the money is there | No |
| [`mailbox`](../contracts/mailbox) | Takes one spot with the payment it received, or sends it back. Anyone may call `enter` and `collect`, because they can only take the spot of that order or send money to its refund address. Only the order's owner can call `confirm` and `dispute` | Only on the way |
| [`permit`](../contracts/permit) | A person's limit for their agent, in one shop. It moves the person's USDC to the mailbox of that person's own order, and can do nothing else with it. See [Agents](agents.md#with-a-limit) | No |
| [`demo`](../contracts/demo) | Prepares a purchase for each visitor in one transaction. NESTRA gives it no special rights: to the contract, it is just another shop | Test USDC for visitors |
| [`person`](../contracts/person) | One automatic person of the demo, such as Sarah or Mike | Test USDC |

**Why the demo's people are contracts.** They sign without a secret key. So no server has to protect keys for them, and whoever clones the repository gets a working demo without configuring anything.

None of them can be replaced or upgraded after they are deployed. If one has a mistake, a new one is deployed and open purchases finish in the old one.

## The page

React and TypeScript, built with Vite.

| Folder | What is inside | Talks to the network |
|---|---|---|
| `web/src` | What every screen shares: the purchase in this browser (`store.ts`, `visit.tsx`), the sheet of **Cut** (`ownStore.ts`, `useOwn.ts`), one thing at a time (`useRun.ts`, `alone.ts`), the address and the focus | No |
| `web/src/screens` | One file per screen | No |
| `web/src/components` | Pieces used by several screens | No |
| `web/src/layout` | Fitting parts on a sheet | No |
| `web/src/purchase` | The rules without a network: prices as integers in the smallest unit of USDC (7 decimal places), the state of a purchase, its history and the link that shares a sheet | No |
| `web/src/data` | Materials, the simulated shops, the ideas we wrote for Inspire and how a request is understood | No |
| `web/src/i18n` | Every text, in Spanish and English | No |
| `web/src/stellar` | Reads, signs and sends | **Only here** |
| `web/server` | The three server functions | Yes |
| `web/e2e` | The demo, tested in a real browser | |

Screens and components call the functions of `web/src/stellar`. No other folder of the page signs or sends.

**Sharing a sheet by link.** `Cut.tsx` draws the plan and `OwnSheet.tsx` opens it as a shared sheet in the contract. The link carries the purchase number, which pieces are taken and the plan. `Join.tsx` works out the areas again from the plan and `joinProblem` (`purchase/join.ts`) compares them, the prices and the dates with what the contract keeps. Only then does it offer the deposit. Both people then follow the same sheet with `useOwn.ts`.

Money is never a floating-point number in the code. It is a `bigint` counted in the smallest unit of USDC.

## Accounts

| Way in | What it is |
|---|---|
| **Fingerprint or face** | A smart account by OpenZeppelin, opened with [Smart Account Kit](https://github.com/stellar/smart-account-kit). In the demo, one touch makes the deposit and another confirms the pickup |
| **Try it without an account** | A test key made in the browser, for trying the demo |

**Finding the account from another phone** (`web/src/stellar/find.ts`). Google and Apple copy a passkey to the person's other devices, but a passkey does not say which account it opens. The usual answer is to ask an indexer, one more service to trust. The address of the account comes from two things: the passkey and the key that created it. So we write the public half of that key in the passkey's own record. On a new phone, one touch brings both. The page works out the address, checks in Stellar's public history how the account was created, and asks the contract for the purchase it is in. Test `W7` does it between two phones.

Closing the purchase, taking money back and the rest of the steps need no approval, because their outcome is fixed: the money can only go to its owner.

The network fee is paid by a test account that the browser creates, with test XLM. In a real service a relayer would pay it, and that is not built. [Who pays the network today](why-stellar.md#who-pays-the-network).

## The server

Three functions, each with a single file and no state that matters.

| Function | What it does | If it fails |
|---|---|---|
| `/api/agents` | Lists the open spot and acts as its own x402 facilitator. It verifies and settles the payments with a fee account that Friendbot funds, so it runs on testnet only. It also plays the made-up shop for that order. Each request for the list leaves one line in the log with the time of each phase, and no key, signature or address. See [Agents](agents.md) | The money is in the order's mailbox, and anyone can finish the order |
| `/api/inspire` | Asks Gemini or Groq, whichever key is set, for ideas for that material and that request, and keeps only those whose parts fit | The page shows the ideas we wrote, with a 3D picture of each one finished. The same happens when the AI provider has no room for more questions |
| `/api/picture` | A concept picture of one idea. Off by default | The idea is shown without it |

## What we decided, and what we left out

| Decision | Why | What we left out |
|---|---|---|
| Everyone takes their own refund | One broken account cannot block the rest | Paying everybody back at once |
| No administrator | Nobody can change the rules with money inside | An upgradeable contract |
| The contract does not know about millimeters | It handles weights and amounts, so the same contract works for sheets, boxes or rolls | Fitting parts on the network |
| The pictures of Inspire are made beforehand, with [our own script](../scripts/idea_pictures.py) | They cost nothing to show, always match the idea and never depend on an AI | Asking an AI for a picture each time |
| No database for money or rules | Less to break and less to explain | A server of our own |
| One mailbox per agent's order | The order cannot be changed after it is paid | One shared address with a memo in each payment |
| The allowance is for a contract, not for the agent | The agent can only turn it into an order for its user. It cannot send the money anywhere | Allowing the agent directly, or giving it money and trusting it |
| The USDC contract enforces the amount and the date of a limit | Its allowance already does this, and it is not our code | Counting it ourselves |

## Tools

Soroban SDK 30.1.0, Protocol 30, Stellar CLI 30.0.1, React 19, Vite 8, TypeScript 7, Vitest and Playwright. Everything we did not write is listed in [THIRD_PARTY.md](../THIRD_PARTY.md).
