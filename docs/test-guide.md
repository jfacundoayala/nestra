# Judge's Guide (5 minutes for sections 1 to 3)

No wallet, no registration and no real money. Every visitor gets their own purchase, and the other buyers are automated in sections 1 to 3. In section 4 the other buyer is a second person, or you in a private window. Each action below has the result you should see next to it.

If Stellar's test network is down, the page tells you after 20 seconds, or 45 in **What if something goes wrong?** and **Watch it run by itself**. You can also go straight to [the same demo as a simulation](https://nestramarket.vercel.app/?simulation&lang=en#/last-spot).

## One tap, about a minute

Open **[Watch it run by itself](https://nestramarket.vercel.app/?lang=en#/judge)** and tap **Start**. There is a link to it at the foot of every screen, **For judges**. A program does the tapping, not a person, and the shop, the workshop and the other buyers are ours and automated. It uses a throwaway account, so an order of yours is not touched.

| Step | You should see |
|---|---|
| 1 | Emily has a test account with 20.00 USDC and one spot is left on the sheet |
| 2 and 3 | She deposits 20.00. The sheet fills up and the price per sheet goes from 43.68 to 40.56 for everyone. Both lines link to the same transaction |
| 4 and 5 | The group order closes at 40.56 per sheet. She gets 5.32 back, so her piece costs 14.68 |
| 6 and 7 | The shop says it is ready, and is not paid yet. She confirms the pickup, and the shop and the workshop get 13.56 |
| 8 to 10 | **Now one that fails.** She deposits 20.00 in another order whose deadline is seconds away. The shop misses it and the 20.00 come back |

Nine of the ten lines have their transaction in **See proof**. The deadline that passes is not one. The amounts are read from the network after each transaction, not written in the page. Our runs on 25 December 2026 took from 60 to 70 seconds. If the network stops answering, the lines that happened stay, and **Try again** starts over with a new account. [The same as a simulation](https://nestramarket.vercel.app/?simulation&lang=en#/judge) has no transactions to link.

The sections below are the same steps by hand.

## 1. Take the last spot

| Do this | You should see |
|---|---|
| Open [the last spot](https://nestramarket.vercel.app/?lang=en#/last-spot) | One open spot on a sheet that Sarah and Mike already share |
| Tap **Try it without an account**. If you prefer a passkey, tap **Create your Stellar account with your fingerprint or face**. The passkey account is tested in desktop browsers with a simulated fingerprint and not yet on a real phone | After a few seconds, a test account exists on Stellar and **Deposit 20.00 USDC** is available |
| Look at the sheet | Sarah's and Mike's pieces are there, and the last spot is Emily's size |
| Tap **Deposit 20.00 USDC** | The group goes from 4 sheets to 5. The price per sheet drops from 43.68 to 40.56 for everyone. The sign shop's two sheets drop from 87.36 to 81.12. They did not have to do anything |

## 2. Finish the purchase

| Do this | You should see |
|---|---|
| Tap **See my order**, then **Close the group order** | The final price is fixed |
| Tap **Get 5.32 USDC back** | 5.32 USDC return. Emily's piece costs 14.68 |
| Tap **Play the shop and say it’s ready** | A real shop would do this step. The time to report a problem starts |
| Tap **I picked it up** | Of the 14.68, 13.56 leave the contract in this transaction (13.5552 to the last decimal). The shop gets 5.99 and the workshop 7.56. In this demo another test program of ours plays the shop. NESTRA's 1.13 is recorded as a fee and stays in the contract until anyone calls `collect_fees`. The page shows what the network charged for your five steps and links under **Check it on Stellar** |

At any step, open **Where is my money?**. The contract holds it until Emily confirms the pickup or the time to report a problem ends. If she says nothing by then, anyone can have the shop paid.

**Want to report a problem?** Before tapping **I picked it up**, tap **Report a problem**. Your money stays on hold and the shop is not paid. The demo has no arbiter screen, so tap **Problem solved and I picked it up** to finish.

**Do you have a second device with the same Google or Apple account?** If you signed in with your fingerprint, open **My project** there and tap **I already have an account**. Your purchase appears.

[Read a finished order](https://nestramarket.vercel.app/?lang=en#/happened/reference). Its story is read from the contract's events on Stellar, with a link for each step.

## 3. Break it yourself

Open **[What if something goes wrong?](https://nestramarket.vercel.app/?lang=en#/what-if)**. Deadlines last seconds here.

| Do this | You should see |
|---|---|
| Tap **Let the shop miss the deadline** | A failed order. Emily's 20.00 come back. The shop is not paid. The page says the money returned and the shop did not get paid |
| Confirm the refund | Tap **See proof** next to a step. It opens that transaction on Stellar |
| Tap **Leave the last spot empty** | Sarah gets 58.00 back, and Mike 32.00. Only that shared sheet is canceled |
| Drag one piece onto another, then **Check the plan** | The contract rejects it. Two pieces cannot occupy the same place |

Then open **[Try to cheat](https://nestramarket.vercel.app/?lang=en#/cheat)** and tap **Try the six**. The page asks the live contract to break six of its rules and shows its answer to each one, with the name of the error. Nothing is signed or sent.

The failed orders above follow the same path as test [`W5` on Stellar](https://github.com/jfacundoayala/nestra/blob/2ee64066d3eed6ad43cc60bc37c0d8807ae2093b/web/e2e/chain.spec.ts#L374): the shop does not deliver, or the group does not fill up, and the money comes back. Published examples: [the shop does not deliver](transactions.md#the-shop-does-not-deliver) and [the group does not fill up](transactions.md#the-group-does-not-fill-up).

## 4. Share your own plan with someone else

Open **[Cut](https://nestramarket.vercel.app/?lang=en#/cut)** and enter from 2 to 40 pieces. You need a second phone or a private window.

| Do this | You should see |
|---|---|
| Go to **Share sheet**, mark which pieces are yours, choose how long the sheet stays open and tap **Open this sheet on Stellar testnet** | Each step with its transaction. An example shop opens your plan as a sheet with two spots, the contract checks that the pieces do not overlap, an example buyer takes the other sheet and you deposit for your spot |
| Look at **What the contract stored, read back from Stellar** | Two spots, your pieces and the rest, with your deposit in yours |
| Send the link, or open it in a private window, and tap **Take my spot and deposit …** | The second person sees the plan and the page checks that the area of each spot matches the contract. Their deposit fills the sheet and the price drops from 43.68 to 40.56 for everyone |
| Tap **Close the purchase** in either one, then **Take back …** in the other one | Closing also returns the change of whoever closes. Each person gets back what was left. [One of ours](transactions.md#your-own-plan-in-cut) |
| Tap **Say it is ready** where the sheet was opened, then confirm in both | The shop and the workshop are paid for each part when that person confirms |
| Or choose **15 minutes** before you open it and let nobody take the other spot | After 15 minutes you close it there and take the whole deposit back. With 24 hours or 7 days the deposit waits in the contract until then |

If the network does not answer in the middle, the page keeps the order and offers **Ask the contract** before anything is sent again.

## 5. Get ideas

In **Explore**, open a sheet at any shop and tap **Take this spot**. The shops are a simulation. **Let someone else join** fills the sheet.

| Do this | You should see |
|---|---|
| Open any material | Below the price, in small text, what it is for and three finished things. **See all 7 ideas**, with the number for that piece, shows the rest |
| Open **Inspire** and tap a material | What it is like, how to work with it safely and how not to waste it. Below, three things you could make, each one finished, with its cutting plan. Every part fits |
| Open **How to make it** | The steps and the tools for that material |
| Tap a purpose, such as **Business** | It answers in the chat, and its ideas come first |
| Write *a box*, or *algo para mi escritorio* | It understands the question in both languages |
| Tap **Post in the Material library** | The form to post a leftover, with that material filled in. Whoever picks it up contributes 2.00 USDC, all of it for NESTRA |
| Write *a plate for food* or *a shelf for books* | It says no, says why, and offers what that piece is good for |

The pictures are 3D examples we made. They show the idea, not a photo of the result. More in [Inspire](inspire.md) and [Shops](shops.md).

## 6. An extra: let an agent buy for you

Open **My project**, then **Buy with your AI agent**, and sign in with your fingerprint or face. The account gets test money automatically.

| Do this | You should see |
|---|---|
| Leave **Practice agent** selected and tap **Give permission** | You approve the limit once, with your fingerprint or face. The agent does not ask for it again when it buys. The limit is 30.00 USDC |
| Tap **Let it buy the last spot** | The agent signs with its own key. The order uses 20 of the limit, so 10 are left. The agent's own account never holds the money |
| Tap **Let it try to buy another** | The permit contract says no because 10 are left of the USDC allowance and a spot needs 20. No money moves |
| Open **See order 1** and confirm the pickup, or tap **Remove permission** | Only the person can confirm. Removing the permission does not undo a purchase already made |

To use your own agent, choose **My own**. The details are in [Agents](agents.md).

Giving a limit needs a passkey. Without one, tap **See what the server answers** and then **See the real 402** on that same screen. The page asks our server for the open spot without paying and shows its answer: the price and the address to pay. An agent reads the same thing at [`/api/agents`](https://nestramarket.vercel.app/api/agents). [A buyer that pays](agents.md#a-buyer-in-twenty-lines).

## 7. Optional: run the checks on your computer

These commands are for a machine with Node 24. Contract commands also need Rust 1.99.1.

| Command | Expected output |
|---|---|
| `node scripts/judge.mjs` (nothing to install) | `26 ok, 0 FAIL, 0 could not be checked, 1 skipped`. After `npm ci` in `web` it also runs the solvency check and says `27 ok` and `0 skipped` |
| `node scripts/solvency.mjs` after `npm ci` in `web` | What the contract on testnet holds and what it owes, with a difference of 0, or more if someone sent it USDC |
| `python scripts/prices.py` (`python3` on Linux and Mac) | Printed savings for acrylic, MDF and melamine, from 17.5% to 41.0% for the three board cases. Shared MDF 5.5 mm fee line `NESTRA charges 4,068`. Shared melamine fee line `NESTRA charges 9,087`. Ten melamine sheets fee line `NESTRA charges 69,724`. The script exits 0 |
| `(cd web && npm ci && npm test)` | `Test Files  94 passed (94)` and `Tests  1179 passed (1179)` |
| `(cd contracts/nestra && cargo test --locked)` from the repository root | `test result: ok. 81 passed; 0 failed; 1 ignored` |
| `(cd web && npx playwright install chromium)` | Chromium downloads. Only the first time |
| `(cd web && CI=1 VITE_NETWORK=none npm run e2e)` | `108 passed` and `42 skipped` for the simulated demo. The 42 need a Stellar network. CI runs 27 of them on a network of its own and we run the other 15 by hand on testnet |

The ten refusals of `judge.mjs` run on Stellar's simulator. Nothing is signed or sent. A `??` means that a server did not answer or that the spot was just taken. Run it again.

These counts are for this commit. [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) repeats them on every pull request and every push to main. Full commands are in [Testing](testing.md).

The [English](https://nestramarket.vercel.app/video/nestra-demo-en.mp4) and [Spanish](https://nestramarket.vercel.app/video/nestra-demo-es.mp4) videos and the [GIF](video/nestra-demo.gif) predate the current visual identity.

## If something does not work

- **It could not set up the test account.** It depends on Stellar's test network and its faucet, Friendbot. Wait a moment and tap **Try again**.
- **You want to start over.** Tap **Restart demo** at the bottom.
- **You prefer to run it on your computer.** See [How to run it](../README.md#how-to-run-it).
