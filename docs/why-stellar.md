# Why a blockchain, and why Stellar

**The short answer.** People who do not know each other put money together before anyone knows if the group will fill up. Somebody has to hold that money. In NESTRA it is a public contract that nobody can change, us included. The five steps of our published order cost less than half a US cent in network fees.

## The moment that needs it

Every shared purchase has a delicate moment. The money is in, the final price is still moving and nothing has been cut yet. Somebody has to hold the money right then.

| Who holds the money | What everybody else has to accept |
|---|---|
| One of the buyers | They trust a stranger who also has to do the sums, chase people and send refunds |
| The shop | It has their money before the group is full and before it cuts anything |
| NESTRA, with an ordinary database | They trust our company. We could change a balance, hold back a refund or close |
| A contract on Stellar | Its code can only pay the shop, the workshop and our fee, or give the money back to its buyer |

NESTRA uses the last one. That is the whole reason for the blockchain. The rest of the page could run on any server.

## What a database could not give

With a database each of these would be a promise of ours. Here anyone can check it without asking us.

| What you get | Check it yourself |
|---|---|
| Nobody has a key to take the money | The contract has [no administrator](contract.md#functions). `node scripts/judge.mjs` tries ten forbidden calls on the live contract and all ten are refused |
| The rules cannot change after you pay | GitHub [compares the code on testnet with this source](https://github.com/jfacundoayala/nestra/actions/runs/51842942854) and looks for any call that could replace it |
| Once an order closes you can get back what is yours, even if our site is gone | [A refund](transactions.md#taking-money-back-without-our-site) sent by an account with no role in that order. The money still went to its buyer |
| The contract holds what it owes | `node scripts/solvency.mjs`, after `npm ci` in `web`, adds up every purchase and compares the sum with the balance |
| One confirmation pays the shop and the workshop | [One transaction](https://stellar.expert/explorer/testnet/tx/2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc) that pays 5.99 and 7.56 |
| A shop does not need our permission | Opening a group order asks only for [the signature of the shop](contract.md#functions) |

## What it costs

These are the fees that Stellar's test network charged in one run of each. They are not fixed prices. Another run of Emily's five steps cost 0.015 XLM. `node scripts/fees.mjs` asks Stellar for them again. The account has its own link.

| What | Network fee | In US cents |
|---|---:|---:|
| [Opening the fingerprint account](https://stellar.expert/explorer/testnet/tx/b8e1647486bce93bc6af07de4583fc9f3529dc58d262a6cfce6fc5469848bcdc) of that order | 0.011 XLM | 0.1 |
| [Emily's five steps](transactions.md#a-whole-purchase), from the deposit to the pickup | 0.035 XLM | 0.4 |
| [Publishing a group order](transactions.md#nobody-answers-a-complaint) | 0.096 XLM | 1.1 |
| [An agent's order with x402](transactions.md#an-ai-agent-buys-with-x402), four transactions | 0.127 XLM | 1.5 |

The cents use XLM at 0.115 dollars (CoinGecko, 23 December 2026). The main network may charge a different amount. Setting up the whole demo for one visitor costs more, [0.32 XLM](https://stellar.expert/explorer/testnet/tx/f134dcf841fca3bc76e32ee76ace656d769961edbfc5535f394a49e0ca35593a), because it also creates the made-up buyers.

**The usual cost, not one lucky run.** `node scripts/costs.mjs`, after `npm ci` in `web`, reads the newest transactions of our contracts on testnet, up to 20 of each step from about two days, and takes the middle one. The totals for a shared sheet and for a whole visit below are sums of those middle fees, one per step, and not the cost of one single run. This is what it printed on 25 December 2026, with the same price of XLM.

| What | Network fee | In US cents | Part of it that is storage |
|---|---:|---:|---:|
| Publishing a group order | 0.108 XLM | 1.2 | 99% |
| Opening three spots on one sheet | 0.083 XLM | 1.0 | 99% |
| Each buyer of a spot, from the deposit to the pickup | 0.010 XLM | 0.1 | 68% |
| A shared sheet for three people, from opening it to the last pickup | 0.233 XLM | 2.7 | 95% |
| A whole visit to our demo, with its made-up buyers | 0.329 XLM | 3.8 | 97% |

Almost everything we pay is storage. Stellar charges rent for keeping data, and each step that changes a purchase pays to keep it for 110 days or more. The work itself is small. The heaviest step, preparing the demo, asks for about 13 million instructions, and [the limit of the main network](https://developers.stellar.org/docs/networks/resource-limits-fees) is 400 million for one transaction. So a cheaper version would store less, not calculate less.

**Is it efficient?** On Emily's piece NESTRA charges 1.13 and in that run the network charged about 0.004 dollars. So the network costs around 0.4% of what we earn on that order. That is why a purchase of 14.68 can be split among three recipients, with the change sent back, and still make sense.

## Who pays the network

The buyer never sees this fee as a charge. It is paid in XLM, Stellar's own currency, and not in USDC. This is what the code does today.

| Who sends the transaction | Who pays its fee |
|---|---|
| A visitor, with a fingerprint or without an account | A throwaway account that the browser creates, with test XLM from Friendbot. It pays the network and cannot move the money of a fingerprint account ([`account.ts`](../web/src/stellar/account.ts)) |
| An agent that pays with x402 | Our server, also with test XLM ([`agent-facilitator.ts`](../web/server/agent-facilitator.ts)) |
| An agent with a limit | The agent, with a little XLM of its own |
| Anyone who sends somebody else's refund | Whoever sends it |

**This works only on the test network**, because Friendbot does not exist on the main one. A fingerprint account is a contract, and a contract [cannot pay its own fees](https://developers.stellar.org/docs/build/guides/transactions/fee-sponsorship). Real buyers need a relayer that sends the transaction and pays for it while they keep the only right to approve it. Stellar documents [the open source one by OpenZeppelin](https://developers.stellar.org/docs/tools/openzeppelin-relayer) and a managed service. We have not built this part. It is on the [roadmap](roadmap.md#finish-what-is-open).

## Why Stellar

Each reason is something NESTRA already uses, except the last one.

- **Dollars that can wait.** Circle's USDC is [native on Stellar](https://developers.stellar.org/docs/tokens/cross-chain-transfers), so a deposit keeps its value in dollars while the group fills up.
- **No wallet to install.** Stellar contracts can check [a passkey](https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization#secp256r1-passkeys-and-contract-accounts), the key behind a fingerprint or a face. The person writes down no secret words. We tested it with a simulated fingerprint in desktop browsers.
- **Limits inside the money itself.** The USDC contract has [an allowance with an amount and an end date](https://developers.stellar.org/docs/tokens/token-interface#allowances). So the limit you give an agent is not only our word.
- **Fees we measured.** They are in the table above.
- **A way to local money, later.** Stellar has [a standard for businesses that change pesos and tokens](https://developers.stellar.org/docs/learn/fundamentals/anchors). We have not connected one. [What it would take](roadmap.md#from-pesos-to-usdc-and-back).

Other networks have some of these pieces. We did not measure them, so we do not say that Stellar is cheaper than each one.

## What it does not solve

A contract cannot see a piece of wood. It knows what each person signed and not what was cut, so a reported problem needs [an arbiter](contract.md#deadlines). It does not find the buyers or the shop either. Friends who already trust each other can do this with a group chat. NESTRA is for the people who do not know each other yet.
