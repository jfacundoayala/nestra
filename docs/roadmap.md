# Roadmap

Each stage starts only if the one before it worked. The limits we already know are in the [technical overview](technical-overview.md#known-limits).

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
| **1. Pilot in Resistencia**, 30 days | One shop and 10 people from outside the team. That fills two sheets of 4 and starts a third. They pay in pesos, outside the contract, and each step is recorded on testnet | Two of the three sheets fill up and the shop wants to continue |
| **2. The shop runs it alone** | It publishes, marks orders as ready and gets paid without our help. Leftover pieces are sold for real | One shop publishes on its own |
| **3. Pay in pesos** | People pay in pesos and never see USDC. A licensed partner makes the exchange, or NESTRA does it once the law allows us to. The buyer sees the cost before paying. USDC from other networks comes here too | One payment of each kind arrives correctly, and the saving is still at least 4% after the exchange |
| **4. Getting ready for real money** | External audit and legal review | No serious finding is left open |
| **5. Growing** | More schools, materials with special cuts, more cities | |

**Where the pilot starts.** We decided to start only with shops that sell and cut in the same place, or with a workshop very near. That keeps transport, cost and time low. It is our decision for now. No shop has agreed to anything. [Why](business-model.md#where-we-start).

**Before the pilot.** More conversations about the last purchase, outside the one class we asked. So far we have [three short ones](field-notes.md).

**If the pilot goes badly:** if people buy once and do not return, we try another material or a shorter wait. If purchases do not fill up, we rethink the project.
