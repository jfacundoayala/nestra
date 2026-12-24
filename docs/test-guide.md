# Test guide: five minutes

No wallet, no registration and no real money. Every visitor gets their own purchase, and the other people are automatic.

## 1. Take the last spot

1. Tap **Enter as Emily**.
2. Tap **Enter with your fingerprint or face**. If your device does not have it, tap **Try it without an account**. It takes a few seconds: a test account is being created on Stellar.
3. Look at the sheet. Sarah's and Mike's parts are there, and the last spot is Emily's size.
4. Tap **Pay in 20.00**.

**What to look at:** the sheets go from 4 to 5, and the sign shop's price drops from 87.36 to 81.12. Nobody asked them for anything.

## 2. Finish the purchase

1. Tap **See my purchase**, then **Close the purchase**.
2. Tap **Take back 5.32**.
3. Tap **Simulate the shop's notice**. This is the step a real shop would do.
4. Tap **I picked it up**.

**What to look at:** where the 14.68 went, what the network charged for the five steps, and the links under **Check it on Stellar**. At any step, open **Who has my money?**.

**Want to complain?** Before tapping **I picked it up**, tap **Something is wrong**. Your money stays set aside and the shop is not paid. Nobody plays the arbiter in the demo, so tap **It is solved: I picked it up** to finish.

**Do you have a second device with the same Google or Apple account?** If you entered with your fingerprint, open **My project** there and tap **I already have an account**. Your purchase appears.

## 3. Make it fail

Open **What if something goes wrong?**

| Tap | What you should see |
|---|---|
| **Make the shop not deliver** | Emily's 20.00 come back. The shop is not paid |
| **Make the group not fill up** | Sarah gets 58.00 back, and Mike 32.00 |
| Drag one part onto another, then **Check the plan** | The contract refuses it |

The deadlines last seconds here, so you do not have to wait for days.

**Is Stellar's test network down?** The page tells you after 20 seconds, or 45 in this section. You can also go straight to [the same visit as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot), which asks the network nothing.

## 4. Get ideas

Open any material in **Explore**. Below the price, in small, it says what it is for and shows three finished things. Tap one for its cuts and steps, or **More ideas with Inspire** for the whole tool.

You can also open **Inspire** and choose a material, or type one you need or have left over.

| Do | What you should see |
|---|---|
| Tap **See ideas** | Three things you could make, each one finished, with its cutting plan. Every part fits |
| Open **How to make it** | The steps and the tools for that material |
| Tap a purpose, such as **Business** | Its ideas come first |
| Write *a box*, or *algo para mi escritorio* | It understands the question in both languages |
| Write *a plate for food* or *a shelf for books* | It says no, says why, and offers what that piece is good for |

The pictures are 3D examples we made. They show the idea, not a photo of the result.

## 5. An extra: let an agent buy for you

Open **My project**, then **Buy with your AI agent**, and enter with your fingerprint or face. The account gets test money by itself.

1. Leave **Practice agent** chosen and tap **Give the permission**. That is the only time you use your fingerprint.
2. Tap **Have it buy the last spot**. The agent signs with its own key.
3. Tap **Have it try to buy another**. With a limit of 30, Stellar says no: 10 are left and a spot asks for 20.
4. Open **See order 1** and confirm the pickup, or tap **Take the permission back**.

**What to look at:** each purchase cuts a piece off the limit, and the agent's own account never has any money.

To use your own agent, choose **My own**. The details are in [Agents](agents.md).

## If something does not work

- **It could not set up the test account.** It depends on Stellar's test network and its faucet. Wait a moment and tap **Try again**.
- **You want to start over.** Tap **Restart demo** at the bottom.
- **You prefer to run it on your computer.** See [Run it](../README.md#how-to-run-it).
