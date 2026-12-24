# Test guide: five minutes

No wallet, no registration and no real money. Every visitor gets their own purchase, and the other buyers are automated.

## 1. Take the last spot

1. Tap **Try it as Emily**.
2. Tap **Use your fingerprint or face**. If your device does not have it, tap **Try it without an account**. It takes a few seconds: a test account is being created on Stellar.
3. Look at the sheet. Sarah's and Mike's pieces are there, and the last spot is Emily's size.
4. Tap **Deposit 20.00**.

**What to look at:** the sheets go from 4 to 5, and the sign shop's price drops from 87.36 to 81.12. They did not have to do anything.

## 2. Finish the purchase

1. Tap **See my order**, then **Close the group order**.
2. Tap **Get 5.32 back**.
3. Tap **Play the shop and say it’s ready**. A real shop would do this step.
4. Tap **I picked it up**.

**What to look at:** where the 14.68 went, what the network charged for the five steps, and the links under **Check it on Stellar**. At any step, open **Who has my money?**.

**Want to report a problem?** Before tapping **I picked it up**, tap **Report a problem**. Your money stays on hold and the shop is not paid. The demo has no arbiter, so tap **Problem solved and I picked it up** to finish.

**Do you have a second device with the same Google or Apple account?** If you signed in with your fingerprint, open **My project** there and tap **I already have an account**. Your purchase appears.

## 3. Make it fail

Open **What if something goes wrong?**

| Tap | What you should see |
|---|---|
| **Let the shop miss the deadline** | Emily's 20.00 come back. The shop is not paid |
| **Leave the last spot empty** | Sarah gets 58.00 back, and Mike 32.00 |
| Drag one piece onto another, then **Check the plan** | The contract rejects it |

The deadlines last seconds here, so you do not have to wait for days.

**Is Stellar's test network down?** The page tells you after 20 seconds, or 45 in this section. You can also go straight to [the same demo as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot), which does not use the network.

## 4. Get ideas

In **Explore**, open a sheet at any shop and tap **Take this spot**. The shops are a simulation. **Let someone else join** fills the sheet.

Open any material. Below the price, in small text, it says what it is for and shows three finished things. Tap one for its cuts and steps, or **More ideas with Inspire** for the whole tool.

You can also open **Inspire** and choose a material, or type one you need or have left over.

| Do | What you should see |
|---|---|
| Tap **See ideas** | Three things you could make, each one finished, with its cutting plan. Every part fits |
| Open **How to make it** | The steps and the tools for that material |
| Tap a purpose, such as **Business** | It answers in the chat, and its ideas come first |
| Write *a box*, or *algo para mi escritorio* | It understands the question in both languages |
| Write *a plate for food* or *a shelf for books* | It says no, says why, and offers what that piece is good for |

The pictures are 3D examples we made. They show the idea, not a photo of the result.

## 5. An extra: let an agent buy for you

Open **My project**, then **Buy with your AI agent**, and sign in with your fingerprint or face. The account gets test money automatically.

1. Leave **Practice agent** selected and tap **Give permission**. That is the only time you use your fingerprint.
2. Tap **Let it buy the last spot**. The agent signs with its own key.
3. Tap **Let it try to buy another**. With a limit of 30, Stellar says no: 10 are left and a spot needs 20.
4. Open **See order 1** and confirm the pickup, or tap **Remove permission**.

**What to look at:** each order uses part of the limit, and the agent's own account never has any money.

To use your own agent, choose **My own**. The details are in [Agents](agents.md).

## If something does not work

- **It could not set up the test account.** It depends on Stellar's test network and its faucet, Friendbot. Wait a moment and tap **Try again**.
- **You want to start over.** Tap **Restart demo** at the bottom.
- **You prefer to run it on your computer.** See [Run it](../README.md#how-to-run-it).
