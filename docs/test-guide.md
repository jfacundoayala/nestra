# Judge's Guide (5 minutes for sections 1 to 3)

No wallet, no registration and no real money. Every visitor gets their own purchase, and the other buyers are automated. Each action below has the result you should see next to it.

If Stellar's test network is down, the page tells you after 20 seconds, or 45 in **What if something goes wrong?**. You can also go straight to [the same demo as a simulation](https://nestramarket.vercel.app/?simulation&lang=en#/last-spot).

## 1. Take the last spot

| Do this | You should see |
|---|---|
| Open [the last spot](https://nestramarket.vercel.app/?lang=en#/last-spot) | One open spot on a sheet that Sarah and Mike already share |
| Tap **Try it without an account**. If you prefer a passkey, tap **Use your fingerprint or face**. The passkey account is tested in desktop browsers and not yet on a real phone | After a few seconds, a test account exists on Stellar and **Deposit 20.00 USDC** is available |
| Look at the sheet | Sarah's and Mike's pieces are there, and the last spot is Emily's size |
| Tap **Deposit 20.00 USDC** | The group goes from 4 sheets to 5. The price per sheet drops from 43.68 to 40.56 for everyone. The sign shop's two sheets drop from 87.36 to 81.12. They did not have to do anything |

## 2. Finish the purchase

| Do this | You should see |
|---|---|
| Tap **See my order**, then **Close the group order** | The final price is fixed |
| Tap **Get 5.32 USDC back** | 5.32 USDC return. Emily's piece costs 14.68 |
| Tap **Play the shop and say it’s ready** | A real shop would do this step. The time to report a problem starts |
| Tap **I picked it up** | Of the 14.68, 13.56 leave the contract in this transaction. The shop gets 5.99 and the workshop 7.56. In this demo the shop is our Demo contract. NESTRA's 1.13 is recorded as a fee and stays in the contract until anyone calls `collect_fees`. The page shows what the network charged for your five steps and links under **Check it on Stellar** |

At any step, open **Where is my money?**. The contract holds it until pickup.

**Want to report a problem?** Before tapping **I picked it up**, tap **Report a problem**. Your money stays on hold and the shop is not paid. The demo has no arbiter screen, so tap **Problem solved and I picked it up** to finish.

**Do you have a second device with the same Google or Apple account?** If you signed in with your fingerprint, open **My project** there and tap **I already have an account**. Your purchase appears.

## 3. Break it yourself

Open **[What if something goes wrong?](https://nestramarket.vercel.app/?lang=en#/what-if)**. Deadlines last seconds here.

| Do this | You should see |
|---|---|
| Tap **Let the shop miss the deadline** | A failed order. Emily's 20.00 come back. The shop is not paid. The page says the money returned and the shop did not get paid |
| Confirm the refund | Tap **See proof** next to a step. It opens that transaction on Stellar |
| Tap **Leave the last spot empty** | Sarah gets 58.00 back, and Mike 32.00. Only that shared sheet is canceled |
| Drag one piece onto another, then **Check the plan** | The contract rejects it. Two pieces cannot occupy the same place |

This is the same failure path as test [`W5` on Stellar](https://github.com/jfacundoayala/nestra/blob/ca1a7b2db1ba084695d10526eb819134a9cf387c/web/e2e/chain.spec.ts#L356): the shop does not deliver, or the group does not fill up, and the money comes back. Published examples: [the shop does not deliver](transactions.md#the-shop-does-not-deliver) and [the group does not fill up](transactions.md#the-group-does-not-fill-up).

## 4. Open your own plan on Stellar

Open **[Cut](https://nestramarket.vercel.app/?lang=en#/cut)** and enter from 2 to 6 pieces.

| Do this | You should see |
|---|---|
| Tap **Open this sheet on Stellar testnet** | Seven steps, each with its transaction. An example shop opens your plan as a shared sheet, the contract checks that the pieces do not overlap and you take one spot |
| Look at **What the contract stored, read back from Stellar** | Your pieces as spots, with your deposit in one of them |
| Wait 10 minutes and tap **Close the sheet and get … back** | The whole deposit returns, because nobody else joined. [One of ours](transactions.md#your-own-plan-in-cut) |

If the network does not answer in the middle, the page keeps the order and offers **Ask the contract** before anything is sent again.

## 5. Get ideas

In **Explore**, open a sheet at any shop and tap **Take this spot**. The shops are a simulation. **Let someone else join** fills the sheet.

| Do this | You should see |
|---|---|
| Open any material | Below the price, in small text, what it is for and three finished things |
| Open **Inspire** and tap **See ideas** | Three things you could make, each one finished, with its cutting plan. Every part fits |
| Open **How to make it** | The steps and the tools for that material |
| Tap a purpose, such as **Business** | It answers in the chat, and its ideas come first |
| Write *a box*, or *algo para mi escritorio* | It understands the question in both languages |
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
| `python scripts/prices.py` | Printed savings for acrylic, MDF and melamine, from 17.5% to 41.0% for the three board cases. Shared MDF 5.5 mm fee line `NESTRA charges 4,068`. Shared melamine fee line `NESTRA charges 9,087`. Ten melamine sheets fee line `NESTRA charges 69,724`. The script exits 0 |
| `(cd web && npm ci && npm test)` | `Test Files  37 passed (37)` and `Tests  388 passed (388)` |
| `(cd contracts/nestra && cargo test --locked)` from the repository root | `test result: ok. 71 passed; 0 failed; 1 ignored` |
| `(cd web && npx playwright install chromium)` | Chromium downloads. Only the first time |
| `(cd web && CI=1 VITE_NETWORK=none npm run e2e)` | `65 passed` and `20 skipped` for the simulated demo. The 20 need a Stellar network and run in CI |

These counts are for this commit. [CI](https://github.com/jfacundoayala/nestra/actions/workflows/ci.yml) repeats them on every push. Full commands are in [Testing](testing.md).

## If something does not work

- **It could not set up the test account.** It depends on Stellar's test network and its faucet, Friendbot. Wait a moment and tap **Try again**.
- **You want to start over.** Tap **Restart demo** at the bottom.
- **You prefer to run it on your computer.** See [How to run it](../README.md#how-to-run-it).
