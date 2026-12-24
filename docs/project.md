# The project, from start to finish

Everything about NESTRA in one place. For the architecture, contract rules, security model and real-versus-simulated breakdown in the same document, read the [technical overview](technical-overview.md). Shorter documents go deeper into each part, and are linked along the way.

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

**Buy what you need. Better prices. Less waste.** NESTRA lets several people share one sheet of material, and a contract on Stellar holds their money until each one picks up their piece.

The name comes from *nesting*, the craft of fitting parts on a sheet so that little is wasted. A *nest* is also where different things come together, and in Spanish NESTRA sounds like *nuestra*, "ours".

## 2. The problem

You need one piece, but the shop sells the whole sheet. You have three options, and each one costs you something.

| What people do | What they lose |
|---|---|
| Buy a single cut piece | They pay more per centimeter |
| Buy the whole sheet | The rest ends up stored behind a door |
| Organize a group chat | One person pays first and then chases the others for the money |

It happened to Lucía in her first year of Industrial Design. Her team built VÉRTICE, a workstation you can carry with one hand. The leftover pieces she found were too small, so she bought a whole eucalyptus plank about three meters long. She also bought a can of paint for the front of one drawer. A lot of both was left over.

The hard part is not the discount. It is finding people who need the same material, fitting their pieces on one sheet, collecting the money and deciding who holds it. That is the work NESTRA does.

## 3. The solution

1. **It gathers** orders until the price goes down.
2. **It divides** one unit among several people.
3. **It protects the money.** Nobody in the group holds it, and neither do we.

| Who | Today | With NESTRA |
|---|---|---|
| Buyer | Overpays or is left with waste | Pays only for their piece, and knows from the start the most it can cost |
| Shop | Several promises by message | One sale, with the money already deposited |
| Workshop | Three separate small jobs | One full sheet with one cutting plan |

## 4. One purchase, step by step

This is the example in the demo. People, shops and prices are made up; the transactions are real, on the Stellar test network.

Each sheet costs 42 USDC if the group buys 3 or more, and 39 if it buys 5 or more.

1. A sign shop and a small business order 2 sheets each. That makes 4.
2. Sarah and Mike share another sheet. One spot is still open.
3. Emily finds it. Her piece, 460 × 304 mm, fits exactly. She deposits her limit: 20.00.
4. The sheet is full, so it counts. **Now there are 5 sheets, and the price drops for the five people in the group order**, from 43.68 to 40.56 per sheet with our fee.
5. The group order closes. Emily's piece costs 14.68 and she gets 5.32 back. Cut on its own it would have cost 22.00.
6. The shop says the goods are ready.
7. Emily picks up her piece and confirms, and the shop and the workshop get paid for it. If she forgets, they can be paid when the time to report a problem ends.

**Where Emily's 14.68 goes:** 5.99 to the shop, 7.56 to the workshop and 1.13 to NESTRA.

**Why the shared sheet waits for everyone.** Half a sheet cannot be bought. The contract counts it only when all of its spots are paid, so nobody can be left paying for an empty one.

## 5. When something goes wrong

| What happens | What the contract does |
|---|---|
| The group does not reach the minimum | Everyone gets all their money back |
| The shared sheet does not fill up | The people sharing it get all their money back |
| The shop does not have the goods ready in time | Everyone gets all their money back |
| The cut is wrong, or there is another problem | The buyer reports it before confirming. Only that buyer's money is frozen. An arbiter, named before anyone pays, decides whether to refund the buyer or pay the shop |
| The arbiter does not answer | The buyer gets the money back. [We tried it](transactions.md#nobody-answers-a-complaint) |
| A buyer does not confirm or report a problem | When the time to report a problem ends, anyone can trigger the payment to the shop |
| The workshop's account cannot receive money | The shop is still paid, and the workshop's money is held for it |

You can cause several of these yourself in the demo, and report a problem from **My order**. The arbiter has no screen yet. See the [test guide](test-guide.md).

## 6. The parts of the site

| Part | What it is for | Real or simulated |
|---|---|---|
| **[The last spot](https://nestramarket.vercel.app/#/last-spot)** | Take the open spot on a shared sheet | Real transactions on testnet |
| **My order**, after you take the spot | Follow each step, get money back, confirm the pickup, see who holds the money | Real transactions on testnet |
| **[What if something goes wrong?](https://nestramarket.vercel.app/#/what-if)** | Make the order fail and watch the money come back | Real transactions on testnet |
| **[Cut](https://nestramarket.vercel.app/#/cut)** | See how your pieces fit on a sheet, and share the plan with a link | Calculated by the page |
| **[Inspire](https://nestramarket.vercel.app/#/inspire)** | A chat about what you could make with any posted material, a size you need or a leftover piece. It shows the finished object, the cuts and the steps | The page checks that every idea fits. The pictures are 3D examples we made. AI answers need an API key on the server |
| **[Shops with open sheets](https://nestramarket.vercel.app/#/explore)** | Seven made-up shops that sell wood, ceramic tile, marble, acrylic, cardboard and paint. In each one 2, 3 or 4 people are filling a sheet, a box or a bucket. You take a spot, see your price and watch it fill up | Simulated, and it says so on the screen. The sums are the same as the contract's |
| **[Explore](https://nestramarket.vercel.app/#/explore), [Bulk](https://nestramarket.vercel.app/#/bulk) and posting leftover pieces** | What a materials marketplace would look like | Simulated, and it says so on the screen |
| An extra: **[buy with your AI agent](https://nestramarket.vercel.app/#/agent)** | Give your agent a limit and let it watch for the last spot. You find what it bought, and you confirm the pickup | Real transactions on testnet. The page runs the practice agent |

It works in Spanish and English and is designed for a phone 360 pixels wide. If the test network is down, the page says so and offers [the same demo as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot).

## 7. Who it is for

Anyone who needs part of a sheet and not the whole sheet. We would reach them in three steps:

1. **Try it** with 10 Industrial Design students at UNNE, in Resistencia. They need one piece, and a class needs it by the same date.
2. **Fill the sheets** with the rest of their school, technical schools, artists and makers.
3. **Keep it going** with furniture workshops, sign shops and small businesses, which buy whole sheets.

Students alone would not pay for the work, and workshops alone would not fill the shared sheets. [What each group brings](business-model.md#who-it-is-for-and-what-each-group-brings).

**It is not for** someone who needs the material today, who already buys in bulk, who can share with friends a sheet that is cut for free, or who wants home delivery.

## 8. Why Stellar

The question is who holds the money of people who do not know each other, while the price is still changing. With a normal transfer somebody has to, and everybody else has to trust them. Here a contract does, with rules that nobody can change, us included.

- **USDC**, so every amount stays in dollars while the group fills up.
- **Low network fees**, so the payment for a 14-dollar piece can be split among three recipients.
- **Accounts opened with a fingerprint or face**, so nobody installs a wallet or writes down secret words.
- **Allowances and x402**, so an AI agent can take a spot, within a limit its user signed or with its own money. x402 is here so the agent can take a spot in the testnet demo when the buyer is not looking. It is not a generic paid-API paywall. If the agent names its user as the owner, only that person can confirm the pickup.
- **Public transactions**, so every payment and refund can be checked.

More in [Architecture](architecture.md).

## 9. What is new

Group buying on Stellar already exists. In the public designs we read, people group orders for whole units, or buy equal shares of one item. The [README](../README.md#what-is-new) and the [technical overview](technical-overview.md#what-is-new) show what we found and what NESTRA does. We do not publish a named competitor list.

In NESTRA **one unit can belong to several people**. Each spot has its own owner, its own share of the price and its own cutting cost, and the unit joins the larger group only when all of them have paid. The last person to arrive lowers the price for people they never met.

As an extra, an AI agent can take the spot. A group-buy spot can fill while the buyer is not watching their phone, and the last person to join lowers the price for everyone. With x402 that buyer's agent can take the spot in the testnet demo and pay the deposit in test USDC. It is not a generic paid-API paywall. An x402 payment normally reaches the seller right away. Here the money stays protected until a person picks up the goods. A person can also give their agent a limit with one touch, for one shop and until a set date, without ever handing over the money. That limit does not use x402. Stellar enforces the amount and the date. If the agent names its user as the owner, only that person can confirm the pickup or report a problem. The shop is paid then, or when the time to report a problem ends.

We have not found another Stellar project that combines these two things: a shared item, with parts of different sizes, that counts as one unit of a larger order whose price is still falling. If you know one, please open an issue.

## 10. How it earns money

4% from the buyer and 4% from the seller, only when an order is paid. The buyer always sees one final price. Why a shop would say yes, who brings the buyers, what it costs to run and where sharing does **not** save money are in the [business model](business-model.md).

## 11. What we know and what we assume

| We know | How |
|---|---|
| Sharing a sheet would save 18% to 41% in the three cases we calculated, with the sheet at least 94% full. For acrylic, the cutting price is still to be confirmed | Prices published by Argentine shops, read on 23 December 2026 |
| It does not pay off for small pieces of cheap board, nor for large ones if the sheet is a quarter empty | The same calculation |
| Some people already do this by hand: in Austin and Vancouver, members of shared workshops agreed to split sheets of acrylic. Other attempts found nobody | [Public threads](business-model.md#who-does-this-by-hand-today) |
| In our own school, Industrial Design students already [pooled their money to buy leftover fabric](https://medios.unne.edu.ar/2025/09/19/con-insumos-locales-estudiantes-de-diseno-industrial-confeccionaron-sus-delantales-de-trabajo-y-suenan-con-una-cooperativa). It was denim, not board, and they knew each other | The university's news site, September 2025 |
| The whole purchase works on Stellar testnet | [Transactions](transactions.md) and the tests |

| We assume, and have not tested yet | How we will find out |
|---|---|
| Other people have the same problem as Lucía | Interviews about their last purchase, not about our idea |
| A shop that sells only whole sheets will accept our 4% fee and being paid at pickup | Asking three shops in Resistencia |
| A workshop will cut pieces for several people from one sheet | Showing a real cutting plan to three workshops |
| Strangers will deposit money together | The first real purchase |

**We have no users, interviews or real purchases to show yet**, and we would rather say so here than have you find out.

## 12. Where it stands today

- The contracts are published on Stellar testnet. Nothing is on mainnet.
- It has **not been audited**. No real money until an external audit.
- What is unfinished is in [Known limits](technical-overview.md#known-limits), and what comes next in the [roadmap](roadmap.md).

## 13. Team

**Lucía Paz and Juan Facundo Ayala have built NESTRA together since day one.** Lucía brought the idea from her own purchase and her creativity from the start. She leads design, product and the visual identity. Juan Facundo leads engineering, product and business. Resistencia, Chaco, Argentina.
