# Roadmap

Each stage starts only if the one before it worked. The limits we already know are in the [technical overview](technical-overview.md#known-limits).

## Next 30 Days

This is the first measurable window after the hackathon. Nothing here uses real money on Stellar. Purchases in a shop, if any, would be paid in pesos outside the contract, with each step recorded on testnet, as in stage 1 below.

| Goal | Success criterion | How we will know |
|---|---|---|
| Talk to students | 10 Industrial Design students at UNNE try the last-spot demo or a supervised testnet purchase | A list of 10 names or student numbers, with the date of each try. We have 0 today |
| Talk to shops | 3 local shops in Resistencia that sell whole sheets hear the offer and answer whether they would accept 4% and payment at pickup | Written notes from 3 conversations. No shop has confirmed this yet |
| First real purchase | 1 purchase of real material for a real student piece, paid in pesos outside the contract, with the testnet steps recorded | One cutting plan, one pickup, and the testnet transaction links |
| Keep the demo honest | The published site still completes a purchase, and a failed order still refunds | One successful visit and one **Make it fail** refund, with public links |
| Do not skip the audit | No real USDC and no mainnet | The site still says testnet only |

**We stop or change course if** we cannot find 10 students, if none of the 3 shops will even discuss pickup payment, or if the first real purchase cannot be cut as planned.

The later stages stay the same. Stage 1 still asks for three purchases with one shop and 15 people from outside the team before we go on.

## Finish what is open

| What | What is missing |
|---|---|
| Fingerprint account on real phones | Tested so far with a fingerprint simulated by the browser |
| Inspire with real AI answers | An API key on the server. Until then it shows the ideas we wrote |
| A limit that also says what to buy | Today it says how much, in which shop and until when. The agent chooses the spot |
| Agents that need no XLM when they buy with a limit | Today they pay the network fee. With x402 they do not |
| A second key for the same account | Today it opens on another device if Google or Apple copied the passkey there. Without any copy, the account is lost. A second key could also move the money, so who keeps it matters as much as having it |
| A page to recover your money if our site is down | Today it takes [one command with the Stellar CLI](transactions.md#taking-money-back-without-our-site) |
| A screen for the arbiter | Today the team decides [from the command line](transactions.md#a-buyer-complains-and-the-arbiter-decides) |

## Stages

| Stage | What we do | We go on if |
|---|---|---|
| **1. Pilot in Resistencia**, 30 days | Three purchases with one shop and 15 people from outside the team. They pay in pesos, outside the contract, and each step is recorded on testnet | One in three buys again, and the shop wants to continue |
| **2. The shop runs it alone** | It publishes, marks orders as ready and gets paid without our help. Leftover pieces are sold for real | One shop publishes on its own |
| **3. Pay in pesos** | People pay in pesos and never see USDC. A licensed partner makes the exchange, or NESTRA does it once the law allows us to. The buyer sees the cost before paying. USDC from other networks comes here too | One payment of each kind arrives correctly, and the saving is still at least 4% after the exchange |
| **4. Getting ready for real money** | External audit and legal review | No serious finding is left open |
| **5. Growing** | More schools, materials with special cuts, more cities | |

**If the pilot goes badly:** if people buy once and do not return, we try another material or a shorter wait. If purchases do not fill up, we rethink the project.
