# Hard questions

The contracts run on Stellar **testnet** with test money. An external security audit comes before mainnet. Some screens are [a simulation](#9-what-is-real-and-what-is-simulated). New words are in the [glossary](glossary.md).

## 1. If the sheet does not fill, when does the money come back?

After the closing date, or sooner if all the stock sells. That date is at most 30 days away. In Cut you pick 15 minutes, 24 hours or 7 days. [You cannot leave before that](security.md#who-can-do-what-with-the-money). If the sheet fills and the shop is late it can take [30 days more](audits/threat-model.md#against-the-purchase).

It is not automatic. You tap a button in Cut or anyone can send each deposit back to its owner and pay the network fee.

**What if you change your mind?** You cannot cancel. The contract has no function to leave and it [refuses a refund](../contracts/nestra/src/lib.rs#L829) while the purchase is open. After it closes your order stands if it goes ahead. If it does not you can take everything back. If a person could leave a full shared sheet that sheet would [stop counting](../contracts/nestra/src/lib.rs#L324) and the price could go back up for the others. Leaving early is on the [roadmap](roadmap.md#finish-what-is-open) for after the hackathon and needs a new contract.

**Proof.** [`claim`](../contracts/nestra/src/lib.rs#L826) and [its test](../contracts/nestra/src/test.rs#L803). A [deposit](https://stellar.expert/explorer/testnet/tx/c9a1ad621a5ecbdfdfc7e79a3b129713d337fd5d8bee445fc818c2ea63377e6f), the [close](https://stellar.expert/explorer/testnet/tx/3c8b036d6ed7182f5e40e57f3f4efd8c1fc698526835c3546f3e452fb7fb47e1) and the [full refund](https://stellar.expert/explorer/testnet/tx/5f6dc47336b1fae93d629d95dbe2710b45a80e77f72ebf16526097ab868941e0).

## 2. Can an admin or an arbiter move the money?

There is no admin key. The arbiter can only act on an order with a reported problem, to pay it as agreed or refund that buyer. On testnet our team is the arbiter.

The arbiter is [fixed](../contracts/nestra/src/lib.rs#L78) in this testnet contract. Before mainnet that has to change. It needs a new contract with an independent arbiter and longer dispute windows. It does not exist yet.

**Proof.** [`resolve`](../contracts/nestra/src/lib.rs#L778) and [its test](../contracts/nestra/src/test.rs#L191). GitHub [checks that the code cannot be replaced](https://github.com/jfacundoayala/nestra/actions/runs/51842942854).

## 3. How is it proved that the shop delivered?

The contract records what each side signed. It stores no photo or reason.

- **A shop that does not deliver.** If it never says "ready" everyone gets everything back. If it lies a buyer who does not report it in time loses the money.
- **A buyer who lies.** The arbiter can pay the shop. If it does not answer the buyer is refunded, even with the goods at home.

On testnet the buyer has [5 minutes to report](contract.md#deadlines) after the "ready" or the closing date, whichever is later. The arbiter then has 5 more. Real orders need days and a new contract.

**Proof.** The arbiter [decides for the buyer](https://stellar.expert/explorer/testnet/tx/e0952cf66ebee8461315946e7eb80356462b2a26d806cd9cb75e3e65449321b8) and a second transaction [returns the money](https://stellar.expert/explorer/testnet/tx/e88ea9b001db316e81c5ce841ea77acffb8df1c89d99c94cb9b2eac01b489b79). In other orders it [pays the shop](https://stellar.expert/explorer/testnet/tx/1665d45541b174809673ef394c07263f631242f54f6a0c313e2ed5b71fbe549c) or [never answers](transactions.md#nobody-answers-a-complaint).

## 4. Who in Argentina already has USDC on Stellar?

In the first stage of [the pilot](pilot.md) each person pays the shop directly in pesos, once their sheet is full. It tests whether people who did not plan it together share a sheet.

For later we built an account that opens with a fingerprint or face. It is a contract, so [it can hold USDC](https://developers.stellar.org/docs/tokens/stellar-asset-contract) without a trustline. The way [from pesos to USDC](roadmap.md#from-pesos-to-usdc-and-back) and a service to pay the network fees are on the roadmap.

**Proof.** [A deposit from such an account](https://stellar.expert/explorer/testnet/tx/b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed) and [test `A16`](../web/e2e/chain.spec.ts#L137). A browser simulated both fingerprints.

## 5. Why Stellar and not a payment app plus a group chat?

**Why a contract.** With an app one person or company holds everybody's money while the price is changing. For strangers a contract holds it with rules fixed beforehand. The refund works without our site, but it takes [one or two commands in a terminal](transactions.md#taking-money-back-without-our-site).

| What sharing a sheet needs | A payment app and a group chat | The contract |
|---|---|---|
| Hold the money of strangers | One person or company has it | Nobody has a key to take it. Prices, dates and the fee are fixed when the order is published |
| Pay the shop and the workshop | Separate transfers | One pickup confirmation pays both |
| Work out the price when the last person joins | Somebody redoes the sums | The contract redoes them for everyone |
| Show what happened | Screenshots | A public record of every step |

**Why Stellar.** Circle issues USDC on it and an account opened with a fingerprint can hold it. The token itself can [limit what a buyer's agent spends](agents.md#with-a-limit). There is [a standard](https://developers.stellar.org/docs/learn/fundamentals/anchors) for local money. Connecting it is on the [roadmap](roadmap.md#from-pesos-to-usdc-and-back). The five steps of our published order [cost 0.035 XLM](business-model.md#what-it-costs-to-run) in that run, less than half a US cent on 23 December 2026. Another run cost 0.015, so it is not a fixed price. Neither counts opening the account or preparing the order.

**Proof.** [A refund](https://stellar.expert/explorer/testnet/tx/5f6dc47336b1fae93d629d95dbe2710b45a80e77f72ebf16526097ab868941e0) sent by an account with no role in that order. [The longer answer](why-stellar.md) has every cost and who pays it.

## 6. Has a real shop agreed to this?

Not yet. Bringing shops on board comes after the hackathon. We plan to start with shops that sell and cut in the same place, or with a workshop very near. [Where we start](business-model.md#where-we-start) and [why a shop would say yes](business-model.md#why-would-a-shop-say-yes).

## 7. How is each price worked out?

The contract takes the cheapest price step the group reached. In the demo a sheet costs 42.00 from 3 sheets and 39.00 from 5. Each spot pays its share of the sheet plus its cutting. The buyer pays 4% on top and the shop and the workshop receive 4% less.

Emily, the buyer in our demo, has about 15% of the sheet and pays 16%, because the buyers share the waste. That is 6.24. With a made-up 7.88 of cutting and our 4% she pays 14.6848.

The contract does not check the shares. The workshop signs them, and in Cut that is a test account made by your browser.

**Proof.** [The formula](contract.md#how-the-price-is-worked-out) and [the test with Emily's numbers](../contracts/nestra/src/test.rs#L768).

## 8. What if two people take the last spot, or pieces overlap?

**The same spot.** Stellar runs transactions that write the same data [one after another](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/persisting-data#footprints-and-parallel-contention). The contract refuses the later deposit and its USDC does not move. If it reached the ledger its sender still pays [part of the network fee](https://developers.stellar.org/docs/learn/fundamentals/fees-resource-limits-metering).

**Overlapping pieces.** The contract does not block the sale. It has a check, `check_layout`, that Cut [sends first](../web/src/stellar/own.ts#L148). A workshop outside our page could skip it.

**Proof.** Tests of [the spot](../contracts/nestra/src/test.rs#L816) and [the plan](../contracts/nestra/src/test.rs#L538).

## 9. What is real and what is simulated?

Deposits, refunds and payments in the last spot and Cut are real testnet transactions. People, shops and prices are made up and you say the goods are ready. Explore, Bulk and leftover pieces are simulated, except the last spot at Taller Norte.

**Proof.** [Deposit](https://stellar.expert/explorer/testnet/tx/b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed), [close](https://stellar.expert/explorer/testnet/tx/ff8cf1d488b94062d847e31b523f622fbeed15de0fe009513201da5e899ae2c6), [5.32 back](https://stellar.expert/explorer/testnet/tx/ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c), [ready](https://stellar.expert/explorer/testnet/tx/1210d8a9654f432db5bbc48e54ade7722c80db62541ad61094fd54efeb602820) and [pickup](https://stellar.expert/explorer/testnet/tx/2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc). Close and ready move no money. Our Demo contract plays the shop.

## 10. What changes with real money?

[An audit and a legal review](roadmap.md#stages) come first, together with an independent arbiter, longer dispute windows and a way from pesos to USDC.

## 11. Can someone spoil an order?

Yes, today. Twenty accounts that ask for one sheet each can keep a real buyer out. If the order fails each one can take their money back. The next version of the contract has to limit this, as the [roadmap](roadmap.md#finish-what-is-open) says. [A test shows it](../contracts/nestra/src/test.rs#L337).

## 12. How much does a buyer save?

By [our calculation](business-model.md#what-people-really-save) a quarter of a full sheet of board costs 17.5% to 41% less than the same piece cut alone.

## 13. Group buying already exists on Stellar, what is different?

Yes, it exists. Here are two kinds we found. We read one project of each on 26 December 2026. We read the contract code of the first and the README of the second.

| | Equal shares of one purchase | Whole units with price steps | NESTRA |
|---|---|---|---|
| What one person takes | One or more equal shares | Whole units | Whole units or a part with its own size and cutting |
| The price | One fixed price per share | Can drop at each quantity step | Can drop at each quantity step. A full shared sheet counts as one unit |
| The money before the pickup | A contract holds it | No contract. Each buyer pays the seller directly in one joint payment | A contract holds it |
| Changing your mind | You can leave until the group fills | You can say no before the joint payment | You cannot leave after the deposit |
| The pickup | The buyer gives a secret code | Delivery is not guaranteed | The buyer confirms it from their own account |

**What they do better.** The first lets a buyer leave early and pays the seller against a pickup code. Its arbiter can also split a disputed amount. It charges no fee and NESTRA takes 4% from each side. The second works out how many units reach a cheaper price without going over any buyer's budget. Nobody's money waits in the middle.

**What NESTRA adds.** It is made to pay less and to waste less material. One unit is divided into parts of different sizes and the full unit then counts as one unit of a bigger order. [How we searched](technical-overview.md#what-is-new). Leaving early and a pickup code are on our [roadmap](roadmap.md#finish-what-is-open).

## 14. Why now, why here and why you?

**Why now and why here.** The northeast of Argentina is young, sells more abroad and has new places to start a technology company. We want blockchain and Stellar to be part of that change from the start. The growth is not even and Chaco's economy barely grew in 2025. [The data and its limits](pilot.md#why-here).

**Why us.** Lucía studies Industrial Design and had this problem with her own materials. Juan Facundo leads the engineering. We live in the city where we would start. [The team](../README.md#team).
