# Test guide: five minutes

No wallet, no registration and no real money. Every visitor gets their own purchase, and the other people are automatic.

## 1. Take the last spot

1. Tap **Enter as Caro**.
2. Tap **Enter with your fingerprint or face**. If your device does not have it, tap **Try it without an account**. It takes a few seconds: a test account is being created on Stellar.
3. Look at the sheet. Ana's and Beto's parts are there, and the last spot is Caro's size.
4. Tap **Pay in 20.00**.

**What to look at:** the sheets go from 4 to 5, and the sign shop's price drops from 87.36 to 81.12. Nobody asked them for anything.

## 2. Finish the purchase

1. Tap **See my purchase**, then **Close the purchase**.
2. Tap **Take back 5.32**.
3. Tap **Simulate the shop's notice**. This is the step a real shop would do.
4. Tap **I picked it up**.

**What to look at:** where the 14.68 went, and the links under **Check it on Stellar**. At any step, open **Who has my money?**.

**Want to complain?** Before tapping **I picked it up**, tap **Something is wrong**. Your money stays set aside and the shop is not paid. Nobody plays the arbiter in the demo, so tap **It is solved: I picked it up** to finish.

## 3. Make it fail

Open **What if something goes wrong?**

| Tap | What you should see |
|---|---|
| **Make the shop not deliver** | Caro's 20.00 come back. The shop is not paid |
| **Make the group not fill up** | Ana gets 58.00 back, and Beto 32.00 |
| Drag one part onto another, then **Check the plan** | The contract refuses it |

The deadlines last seconds here, so you do not have to wait for days.

## 4. Get ideas

Open **Inspire**. Choose a material, or type one you need or have left over. Open an idea to see its cutting plan. Every part fits.

## 5. Bring an agent

Open **My project**, then **Buy with your AI agent**, and copy the request. The agent needs a Stellar testnet wallet with test USDC and an x402 client. The details are in [Agents](agents.md).

## If something does not work

- **It could not set up the test account.** It depends on Stellar's test network and its faucet. Wait a moment and tap **Try again**.
- **You want to start over.** Tap **Restart demo** at the bottom.
- **You prefer to run it on your computer.** See [Run it](../README.md#how-to-run-it).
