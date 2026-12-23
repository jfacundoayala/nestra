# Security

**NESTRA has not been audited and runs only on the Stellar test network.** Do not use it with real money.

## Who can do what with the money

| Who | Can | Cannot |
|---|---|---|
| Buyer | Deposit, confirm, complain and take back what is theirs | Leave after depositing, before the purchase closes |
| Shop | Publish, choose the workshop, say the goods are ready | Be paid before the pickup or the end of the time to complain |
| Workshop | Open shared sheets in purchases where the shop chose it | Change a sheet after opening it |
| Arbiter | Decide one complaint: pay the shop or refund that buyer | Send the money anywhere else, or touch other orders |
| NESTRA | Receive its fee | Move deposits, change the rules or replace the contract |
| Anyone | Close a finished purchase, send a refund to its owner, trigger an overdue payment | Choose where the money goes |

In this prototype the NESTRA team holds the arbiter key. In a real service it should be someone independent.

## What must never break

1. What comes in equals what goes out plus what is still held.
2. Nobody pays more than their limit.
3. An order is paid or refunded, never both.
4. Every deposit has a date by which it can leave.
5. The money can only reach the buyer, the shop, the workshop or NESTRA's fee account.

Tests called `random_campaigns_1` to `4` and `random_shared_purchases` build 2,150 random purchases and work out on their own how much everyone should end up with.

## In the page

- **Before asking for a fingerprint**, the page compares what the network wants signed with what you tapped: contract, purchase, amount and destination. If anything differs it stops, and there is no "continue anyway". Test `W3` runs a lying network node against it.
- **The page never holds keys that control real money.** The fingerprint key stays inside the device.
- The published site cannot be shown inside another page, so nobody can trick you into tapping it.

## In the server

- It decides nothing about the money. It relays x402 payments and asks the AI for ideas.
- `GEMINI_API_KEY` lives only there. Everything else is generated when it starts, and holds only test money.
- Limits on the use of the AI are kept in memory, per server. They slow abuse down but do not stop someone determined.

## How it was reviewed

These were our own reviews, done with AI agents that did not see each other's conclusions. **They do not replace an audit.**

| Round | Confirmed findings |
|---|---|
| 1 | 4 defects and 5 untested cases |
| 2 | 1 serious defect and 6 smaller ones |
| 3 | 4 smaller ones |
| Review of the agent door | 1 serious defect and 5 smaller ones |

All the defects were fixed. The two serious ones:

- **A workshop could lock a purchase forever** by opening and withdrawing sheets without end, until the stored purchase was too large to close. Now a purchase accepts 12 shared sheets in total.
- **The compiled file of the mailbox was an old, deliberately broken version**, left over from a test. The source was right and the file was not. Now the contracts are always compiled again, and `deploy.sh` publishes only after the tests of the demo and the gate pass, which run those compiled files together. The 61 tests of the purchase run on its source.

We also broke the rules of the contracts on purpose, one at a time. The tests noticed **86 of 88** changes. This is our own report: the list is not in the repository. The other two are spare checks: one that no case can reach, and one that the USDC contract makes as well.

## Known risks

- If the shop says the goods are ready and they are not, a buyer who does not report it in time loses.
- If the issuer of USDC freezes an account, that payment cannot leave. For a frozen shop, 30 days after the time to complain the buyer gets everything back.
- Someone with several accounts and enough money can fill a purchase. They get their money back, but they bother everyone.
- Sizes and account addresses are public on Stellar. Names, phone numbers and postal addresses are never stored there.
- The testnet is reset from time to time. `scripts/deploy.sh testnet` publishes everything again.

## Reporting a problem

Please open an issue. There is no real money at risk.
