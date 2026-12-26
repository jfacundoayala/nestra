# Roadmap

Each stage starts only if the one before it worked. The limits we already know are in the [technical overview](technical-overview.md#known-limits).

## Finish what is open

| What | What is missing |
|---|---|
| Fingerprint account on real phones | Tested so far with a fingerprint simulated by the browser. A real Android phone and an iPhone come first, and then getting the account back on a new one |
| Inspire with real AI answers | An API key on the server. Until then it shows the ideas we wrote |
| A limit that also says what to buy | Today it says how much, in which shop and until when. The agent chooses the spot |
| A relayer that pays the network fees | Today a test account in the browser pays them with test XLM, which exists only on testnet. [Who pays the network](why-stellar.md#who-pays-the-network) |
| Agents that need no XLM when they buy with a limit | Today they pay the network fee. With x402 they do not |
| The wallet you already have | Today every account opens with a fingerprint or face. [Stellar Wallets Kit](https://github.com/Creit-Tech/Stellar-Wallets-Kit) would let people who already use a wallet pay with it. The fingerprint stays first, because it asks nobody to install anything |
| A second key for the same account | Today it opens on another device if Google or Apple copied the passkey there. Without any copy, the account is lost. A second key could also move the money, so who keeps it matters as much as having it. The account contract already has `add_signer` and `remove_signer`, so it should not need a new contract. The page does not use them and we have not tried it |
| Accounts that stay alive on their own | Today a fingerprint account that nobody uses for about a week is archived on testnet and has to be restored. The next version renews the account and its key each time the person buys, and a test restores an archived one |
| A purchase tied to its cutting plan | Today `check_layout` proves that the pieces fit and `open_shared` opens the spots, in two separate calls. The next contract would keep a hash of the plan it checked. It needs a new contract |
| A page to recover your money if our site is down | Today it takes [one or two commands with the Stellar CLI](transactions.md#taking-money-back-without-our-site) |
| An arbiter from outside, with a screen | On testnet the arbiter is our own team and decides [from the command line](transactions.md#a-buyer-complains-and-the-arbiter-decides) |
| Leaving a group early | Today a deposit waits until the closing date. This comes after the hackathon and needs a new contract |
| A pickup code | Today a shop can say it is ready when it is not, and a buyer who says nothing loses the money. This comes after the hackathon and needs a new contract |
| Small orders that [fill a purchase](security.md#known-risks) | The next version of the contract limits whole-unit orders by quantity and not by count, or asks a minimum per order |

## Stages

| Stage | What we do | We go on if |
|---|---|---|
| **1. [Pilot](pilot.md) in Resistencia**, 30 days, after the hackathon and if the project gets good feedback | One shop and 12 students of Industrial Design, Graphic Design and Architecture. They are from outside the team and from more than one class. That is enough for three sheets of 4. Nobody pays before their sheet is full. Then each person pays the shop directly in pesos. NESTRA never receives that money. Each step is also recorded on testnet with test money | Two of the three sheets fill up and the shop wants to continue |
| **2. The shop runs it alone** | It publishes and marks orders as ready on testnet without our help. People still pay the shop in pesos | One shop publishes on its own |
| **3. Getting ready for real money** | External audit, legal review and a new contract. It has an independent arbiter, more time to report a problem and a limit on small orders | No serious finding is left open |
| **4. [Pay in pesos](#from-pesos-to-usdc-and-back)** | People pay in pesos and never see USDC. A licensed partner makes the exchange, or NESTRA does it once the law allows us to. The buyer sees the cost before paying. Leftover pieces are sold for real. USDC from other networks comes here too | One payment of each kind arrives correctly, and the saving is still at least 4% after the exchange |
| **5. Growing** | More schools, materials with special cuts, more cities | |

**Where the pilot starts.** We decided to start only with shops that sell and cut in the same place, or with a workshop very near. That keeps transport, cost and time low. It is our decision for now. No shop has agreed to anything. [Why](business-model.md#where-we-start).

**With whom, why with shops, why in our region and what we would measure.** [A real pilot](pilot.md).

**Before the pilot.** More conversations about the last purchase, outside Lucía's team and her class. So far we have [four short ones](field-notes.md).

**If the pilot goes badly:** if people buy once and do not return, we try another material or a shorter wait. If purchases do not fill up, we rethink the project.

## From pesos to USDC and back

None of this is built. We have no agreement with any anchor.

A Stellar [anchor](https://developers.stellar.org/docs/learn/fundamentals/anchors) turns pesos into tokens and back. It lists its servers in a [stellar.toml](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0001.md) file.

| Step | Standard |
|---|---|
| Prove who owns the account | [SEP-10](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0010.md), or [SEP-45](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0045.md) for smart accounts like ours. SEP-45 is still a draft |
| Deposit or withdraw | [SEP-24](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0024.md) on the anchor's own page, or [SEP-6](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0006.md) without that page |
| Know the price first | [SEP-38](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0038.md), also a draft |

The [anchor directory](https://anchors.stellar.org) lists [Anclap](https://api.anclap.com/.well-known/stellar.toml) and others for Argentina. We opened only Anclap's file, on 25 December 2026. It had SEP-24, SEP-6 and SEP-10 for a peso token called ARS, and no SEP-38 or SEP-45. So that ARS would still have to be swapped for USDC, and accounts like ours could not log in there.

The first step needs nobody's permission. We would try login, deposit and withdrawal on testnet with the [Stellar test anchor](https://testanchor.stellar.org/.well-known/stellar.toml), which has no pesos. A shop could then be paid in pesos the same way, by withdrawing its USDC through an anchor.
