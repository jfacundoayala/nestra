# The project, from start to finish

Everything about NESTRA in one place. Shorter documents go deeper into each part, and are linked along the way.

1. [In one sentence](#1-in-one-sentence)
2. [The problem](#2-the-problem)
3. [The solution](#3-the-solution)
4. [One purchase, step by step](#4-one-purchase-step-by-step)
5. [When something goes wrong](#5-when-something-goes-wrong)
6. [The parts of the site](#6-the-parts-of-the-site)
7. [Who it is for](#7-who-it-is-for)
8. [Why Stellar](#8-why-stellar)
9. [What is new](#9-what-is-new)
10. [How it earns money](#10-how-it-earns-money)
11. [What we know and what we assume](#11-what-we-know-and-what-we-assume)
12. [Where it stands today](#12-where-it-stands-today)
13. [Team](#13-team)

## 1. In one sentence

**Buy just what you need, at a better price, without wasting material.** NESTRA lets several people share one sheet of material, and a contract on Stellar keeps their money until each one picks up their part.

The name comes from *nesting*, the craft of fitting parts on a sheet so that little is wasted. A *nest* is also where different things come together, and in Spanish NESTRA sounds like *nuestra*, "ours".

## 2. The problem

You need a piece and the shop sells the sheet. There are three ways out, and all of them cost you something.

| What people do | What they lose |
|---|---|
| Buy a loose piece | They pay more for each centimetre |
| Buy the whole sheet | The rest ends up behind a door |
| Organise a group chat | One person fronts the money and chases the others |

It happened to Lucía. She planned the cuts of her first Industrial Design project by hand, and two large offcuts are still at her house.

The hard part is not the discount. It is finding people who need the same material, fitting their parts together, collecting the money and deciding who holds it. That is the work NESTRA does.

## 3. The solution

1. **It gathers** orders until the price goes down.
2. **It divides** one unit among several people.
3. **It protects the money.** Nobody in the group holds it, and neither do we.

| Who | Today | With NESTRA |
|---|---|---|
| Buyer | Overpays or is left with waste | Pays for their part, and knows the most it can cost from the start |
| Shop | Several promises by message | One sale, with the money already deposited |
| Workshop | Three separate small jobs | One full sheet with one cutting plan |

## 4. One purchase, step by step

This is the example in the demo. People, shops and prices are made up; the operations are real, on the Stellar test network.

A sheet costs 42 USDC from 3 units and 39 from 5.

1. A sign shop and a maker order 2 sheets each. That makes 4.
2. Sarah and Mike share another sheet. One spot is still open.
3. Emily finds it. Her piece, 460 × 304 mm, fits exactly. She deposits her limit: 20.00.
4. The sheet is complete, so it counts. **Now there are 5 sheets, and the price drops for the five people in the purchase**, from 43.68 to 40.56 per sheet with our fee.
5. The purchase closes. Emily's piece costs 14.68 and she takes back 5.32. Cut on its own it would have cost 22.00.
6. The shop says the goods are ready.
7. Emily picks up her piece and confirms, and the shop and the workshop get paid for her part. If she forgets, they can be paid when the time to complain ends.

**Where Emily's 14.68 goes:** 5.99 to the shop, 7.56 to the workshop and 1.13 to NESTRA.

**Why the shared sheet waits for everyone.** Half a sheet cannot be bought. The contract counts it only when all of its spots are paid, so nobody can be left paying for an empty one.

## 5. When something goes wrong

| What happens | What the contract does |
|---|---|
| The group does not reach the minimum | Everyone gets everything back |
| The shared sheet is not completed | Its members get everything back |
| The shop does not have the goods ready in time | Everyone gets everything back |
| The cut is wrong, or something else is | The buyer reports it before confirming. Only that buyer's money is frozen. An arbiter, known beforehand, chooses between paying and refunding |
| The arbiter does not answer | The buyer gets the money back. [We tried it](transactions.md#nobody-answers-a-complaint) |
| A buyer neither confirms nor complains | When the time to complain ends, anyone can trigger the payment to the shop |
| The workshop's account cannot receive | The shop is paid anyway, and the workshop's money waits for it |

You can cause several of these yourself in the demo, and report a problem from **My purchase**. The arbiter has no screen yet. See the [test guide](test-guide.md).

## 6. The parts of the site

| Part | What it is for | Real or simulated |
|---|---|---|
| **[The last spot](https://nestramarket.vercel.app/#/last-spot)** | Take the open spot on a shared sheet | Real operations on testnet |
| **My purchase**, after you take the spot | Follow each step, take money back, confirm the pickup, see who holds the money | Real operations on testnet |
| **[What if something goes wrong?](https://nestramarket.vercel.app/#/what-if)** | Make the purchase fail and watch the money return | Real operations on testnet |
| **[Cut](https://nestramarket.vercel.app/#/cut)** | See how your parts fit on a sheet, and share the plan with a link | Calculated by the page |
| **[Inspire](https://nestramarket.vercel.app/#/inspire)** | What you could make with any material of the market, a size or an offcut: the finished thing, the cuts and the steps. You can say what it is for, or ask | The page checks that every idea fits. The pictures are 3D examples we made. AI answers need a key in the server |
| **[Explore](https://nestramarket.vercel.app/#/explore), [Bulk](https://nestramarket.vercel.app/#/bulk) and posting offcuts** | What a marketplace of materials would look like | Simulated, and it says so on the screen |
| An extra: **[buy with your AI agent](https://nestramarket.vercel.app/#/agent)** | Give your agent a limit and let it watch for the last spot. You find what it bought, and you confirm | Real operations on testnet. The practice agent is played by the page |

It works in Spanish and English and is designed for a phone 360 pixels wide. If the test network is down, the page says so and offers [the same visit as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot).

## 7. Who it is for

**First:** Architecture, Industrial Design and Graphic Design students, and technical schools. They need one part of a sheet, by a certain date.

**Then:** small workshops, sign shops, makers and small shops, who buy all year round and in larger amounts. As our [business model](business-model.md) shows, students alone are not enough.

**It is not for** someone who needs the material today, who already buys in bulk, or who wants home delivery.

## 8. Why Stellar

The question is who holds the money of people who do not know each other, while the price is still changing. With a normal transfer somebody has to, and everybody else has to trust them. Here a contract does, with rules that nobody can change, us included.

- **USDC**, so the price does not move while the group fills up.
- **Low network fees**, so a 14 dollar part can be paid to three receivers.
- **Accounts opened with a fingerprint or face**, so nobody installs a wallet or writes down secret words.
- **Allowances and x402**, so an AI agent can take a spot, within a limit its person signed or with its own money.
- **Public operations**, so every payment and refund can be checked.

More in [Architecture](architecture.md).

## 9. What is new

Group buying on Stellar exists. [SorobanPool](https://github.com/SorobanPool/sorobanpool-contracts) pools orders for whole units, and the price falls with the quantity. In [Kajora Pools](https://github.com/gsmart2k/kajora-pools) several people buy equal shares of one item, at a fixed price. [SplitOrbit](https://github.com/3371403449/splitorbit) unlocks group discounts, with each buyer paying the organiser directly. The [README](../README.md#what-is-new) compares them in a table, and names four more.

In NESTRA **one unit can belong to several people**. Each spot has its own owner, its own weight in the price and its own cutting cost, and the unit joins the larger group only when all of them have paid. The last person to arrive lowers the price for people they never met.

As an extra, an AI agent can take the spot. Paying with x402 normally pays the seller at once: here the money stays protected until a person picks up the goods. And a person can give their agent a limit with one touch, for one shop and until a date, without ever handing over the money.

We have not found another Stellar project that joins the two things: a shared item, with parts of different sizes, that counts as one unit of a larger order whose price is still falling. If you know one, please open an issue.

## 10. How it earns money

4% from the buyer and 4% from the seller, only when a purchase goes through. The buyer always sees one final price. Why a shop would say yes, who brings the buyers, what it costs to run and where sharing does **not** save money are in the [business model](business-model.md).

## 11. What we know and what we assume

| We know | How |
|---|---|
| Sharing a sheet saved 5% to 35% in the cases we calculated, with the sheet at least 90% full. For acrylic, the price of the cutting is still to be confirmed | Prices published by Argentine shops, read on 23 December 2026 |
| It does not pay off for small pieces of cheap board, nor for large ones if the sheet is a quarter empty | The same calculation |
| Some people already do this by hand: in Austin two members agreed to split sheets of acrylic, and in Vancouver a group shared the delivery of whole sheets | [Two public threads](business-model.md#who-does-this-by-hand-today) |
| The whole purchase works on Stellar testnet | [Transactions](transactions.md) and the tests |

| We assume, and have not tested yet | How we will find out |
|---|---|
| Other people have the same problem as Lucía | Interviews about their last purchase, not about our idea |
| A shop that sells only whole sheets accepts 4% and being paid at the pickup | Asking three shops in Resistencia |
| A workshop will cut parts for several people from one sheet | Showing a real cutting plan to three workshops |
| Strangers will deposit money together | The first real purchase |

**We have no users, interviews or real purchases to show yet**, and we would rather say so here than have you find out.

## 12. Where it stands today

- The contracts are published on Stellar testnet. Nothing is on mainnet.
- It has **not been audited**. No real money until an external audit.
- What is unfinished is in [Known limits](../README.md#known-limits), and what comes next in the [roadmap](roadmap.md).

## 13. Team

**Lucía Paz**, design and product. **Facundo Ayala**, engineering and business. Resistencia, Chaco, Argentina.
