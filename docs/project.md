# The project, from start to finish

The story of NESTRA, from the problem to the team. The [technical overview](technical-overview.md) has the architecture, the rules of the contract, the security model and what is real or simulated.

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

**Buy what you need. Better prices. Less waste.** With NESTRA people buy materials together and each one pays only for the part they need. It is made to save money, time and space. A contract on Stellar holds the money until each one picks up their piece.

The full shared sheet then [counts as one unit of a bigger order](#9-what-is-new). A shared board of wood is our first example. The same contract works for acrylic, stone, glass, metal, fabric or leather.

The name comes from *nesting*, the craft of fitting parts on a sheet so that little is wasted. A *nest* is also where different things come together, and in Spanish NESTRA sounds like *nuestra*, "ours".

## 2. The problem

You need a piece of wood the size of a tray. The board in the shop is bigger than a door. You have three options and each one costs you something.

| What people do | What they lose |
|---|---|
| Buy a single cut piece | They usually [pay more for each square metre](business-model.md#buying-only-a-part-costs-more-per-square-metre) |
| Buy the whole board | They pay for all of it, and the rest ends up stored behind a door |
| Organize a group chat | One person pays first and then chases the others for the money |

It happened to Lucía in her first year of Industrial Design. Her team built VÉRTICE, a workstation you can carry with one hand. The leftover pieces she found were too small, so she bought a whole 0.90 × 2.40 m board of 15 mm eucalyptus. She also bought a can of paint for the front of one drawer. A lot of both was left over.

As we recall it, with no receipts, the wood cost about ARS 70,000 and transport about ARS 50,000. One place sold the board, another one cut it and both were far from home. The 12 cuts were at no charge. Close to half of the board was left over. [Field notes](field-notes.md).

The hard part is not the discount. It is finding people who need the same material, making their parts fit together, collecting the money and deciding who holds it. That is the work NESTRA does.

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

This is the example in the demo. People, shops and prices are made up. The transactions are real, on the Stellar test network.

Each sheet costs 42 USDC if the group buys 3 or more, and 39 if it buys 5 or more.

1. A sign shop and a small business order 2 sheets each. That makes 4.
2. Sarah and Mike share another sheet. One spot is still open.
3. Emily finds it. Her piece, 460 × 304 mm, fits exactly. She deposits her limit: 20.00.
4. The sheet is full, so it counts. **Now there are 5 sheets, and the price drops for the five people in the group order**, from 43.68 to 40.56 per sheet with our fee.
5. The group order closes. Emily's piece costs 14.68 and she gets 5.32 back. Cut on its own it would have cost 22.00.
6. The shop says the goods are ready.
7. Emily picks up her piece and confirms, and the shop and the workshop get paid for it. If she forgets, they can be paid when the time to report a problem ends.

**Where Emily's 14.68 goes.** When she confirms the pickup 13.56 leave the contract, 5.99 to the shop and 7.56 to the workshop. NESTRA's 1.13 is recorded as a fee and stays in the contract until anyone calls `collect_fees`. To the last decimal 13.5552 of the 14.6848 leave and 1.1296 stay, which is why the rounded parts look one cent apart. In the demo the shop is our own Demo contract.

**Why the shared sheet waits for everyone.** The group order buys whole sheets from the shop. The contract counts it only when all of its spots are paid, so nobody can be left paying for an empty one. That is why the last spot can lower the price for everyone. Here it does because the full sheet is number 5 and the cheaper price step starts at 5.

## 5. When something goes wrong

If the group does not reach the minimum, or the shop is late, each buyer can take back all of their money. If only the shared sheet stays open, the people on that sheet can, and the rest of the order goes on. If a cut is wrong the buyer reports it and only that buyer's money is frozen until an arbiter decides.

The money does not move by itself. Somebody has to ask the contract for it, and it can only go to its owner. [Every case, one by one](technical-overview.md#when-something-goes-wrong).

You can cause several of these yourself in the demo, and report a problem from **My order**. The arbiter has no screen yet. See the [judge's guide](test-guide.md).

## 6. The parts of the site

| Part | What it is for | Real or simulated |
|---|---|---|
| **[The last spot](https://nestramarket.vercel.app/#/last-spot)** | Take the open spot on a shared sheet | Real transactions on testnet |
| **My order**, after you take the spot | Follow each step, get money back, confirm the pickup, see who holds the money | Real transactions on testnet |
| **[Watch it run by itself](https://nestramarket.vercel.app/#/judge)** | One tap. A program plays an order that works and one that fails, line by line | Real transactions on testnet |
| **[What if something goes wrong?](https://nestramarket.vercel.app/#/what-if)** | Make the order fail and watch the money come back | Real transactions on testnet |
| **[Try to cheat](https://nestramarket.vercel.app/#/cheat)** | Ask the contract for six things that nobody should get, and read why it refuses | The live contract on testnet answers. Nothing is signed or sent |
| **[Cut](https://nestramarket.vercel.app/#/cut)** | See how your pieces fit on a sheet, and share the plan with a link | Calculated by the page. If you ask, it opens your plan as a real shared sheet on testnet with an example shop |
| **[Inspire](https://nestramarket.vercel.app/#/inspire)** | Choose one of our 18 materials by its picture. It tells you what it is like, how to work with it safely and how not to waste it. Then it shows what you could make, with the cuts and the steps | The page checks that every idea fits. The ideas come from our own list and from an AI and the pictures are 3D examples. [More](inspire.md) |
| **[Shops with open sheets](https://nestramarket.vercel.app/#/explore)** | Eight made-up shops that sell boards, ceramic tile, stone, acrylic, glass, aluminium sheet, foamed PVC, cardboard, fabric, faux leather, tarpaulin and leather. In each one 2, 3 or 4 people are filling a sheet, a slab, a length of fabric or a box. You take a spot, see your price and watch it fill up | Simulated, and it says so on the screen. The sums are the same as the contract's |
| **[Bulk](https://nestramarket.vercel.app/#/bulk)** | Sixteen example group orders, one for each of sixteen materials. A theater set, a tile mural at a school, bags for a design class. When the group reaches 10 units each one costs less. The screen ends with three purchases that other people made together without us | The orders are simulated, and it says so on the screen. The three purchases at the end are real and have no relation with NESTRA |
| **[Explore](https://nestramarket.vercel.app/#/explore) and the Material library** | Open spots, shops and leftover pieces, searched by material, by size and by budget. You can post a leftover of your own | Simulated, and it says so on the screen |
| An extra: **[buy with your AI agent](https://nestramarket.vercel.app/#/agent)** | Give your agent a limit and let it watch for the last spot. You find what it bought, and you confirm the pickup | Real transactions on testnet. The page runs the practice agent |

It works in Spanish and English and is designed for a phone 360 pixels wide. If the test network is down, the page says so and offers [the same demo as a simulation](https://nestramarket.vercel.app/?simulation#/last-spot).

## 7. Who it is for

Anyone who needs less than a shop sells at a time. We would reach them in three steps.

1. **Try it** with 12 students of Industrial Design, Graphic Design and Architecture at UNNE, in Resistencia, Argentina. They need a few pieces, and a class needs them by the same date.
2. **Fill the sheets** with more classes of that school, technical schools, artists and makers.
3. **Keep it going** with furniture workshops, sign shops and small businesses, which buy whole sheets.

The first step is [the pilot](pilot.md). It would come after the hackathon.

Students alone would not pay for the work, and workshops alone would not fill the shared sheets. [What each group brings](business-model.md#who-it-is-for-and-what-each-group-brings).

**It is not for** someone who needs the material today, who already buys in bulk, who can share with friends a sheet that is cut at no charge, or who wants home delivery.

## 8. Why Stellar

Strangers pay before anyone knows if the group will fill up, and the price is still moving. Somebody has to hold that money. With a normal transfer everybody has to trust that person or company. Here a contract holds it, with rules that nobody can change, us included.

Stellar has the pieces this needs. Circle issues USDC on it, an account can open with a fingerprint or a face and the five steps of our published order cost less than half a US cent. **[Why a blockchain, and why Stellar](why-stellar.md)** has the costs, who pays them and what a database could not give.

## 9. What is new

NESTRA is group buying made to **pay less and waste less material**. Group buying is a well-known idea but not such a common one to build. We chose it because it starts from everyday life. Usually everybody in the group gets the same thing.

In NESTRA each person buys the size they need, so one unit can belong to several people. Each spot has its own owner, its own size, its own share of the price and its own cutting cost. The unit joins the larger group only when all of them have paid.

So the person who takes the last spot can lower the price for people they never met. It happens when the full sheet takes the group past one of the shop's price steps. In the demo it does, 43.68 → 40.56 per sheet.

[The rule in the code, its tests and what else we looked at](technical-overview.md#what-is-new).

It is also made to take blockchain to a trade. Payments, wallets and finance are the most common and typical subjects of this hackathon and the base of decentralized finance. NESTRA builds on them. We think blockchain will also reach the real economy through shops, workshops and regions like ours. [Our position](../README.md#blockchain-for-the-real-economy).

As an extra, your own AI agent can take that spot while you are not looking, within a limit you sign. [Agents](agents.md).

## 10. How it earns money

4% from the buyer and 4% from the seller, only when an order is paid. The buyer always sees one final price. Why a shop would say yes, who brings the buyers, what it costs to run and where sharing does **not** save money are in the [business model](business-model.md).

## 11. What we know and what we assume

| We know | How |
|---|---|
| A quarter of a full shared sheet would cost 17.5% to 41% less than the same piece cut alone in the three board cases we calculated, with the sheet 97% full. With the cut at ARS 2,500 that one seller quoted by chat the range is 15% to 37%. It is a calculation and not a measured saving. For acrylic, the cutting price is still to be confirmed | Prices published by Argentine shops, read on 23 December 2026 |
| It does not pay off for small pieces of cheap board, nor for large ones if the sheet is a quarter empty | The same calculation |
| Some people already do this by hand: in Austin and Vancouver, members of shared workshops agreed to split sheets of acrylic. Other attempts found nobody | [Public threads](business-model.md#who-does-this-by-hand-today) |
| In our own school, Industrial Design students already [pooled their money to buy leftover fabric](https://medios.unne.edu.ar/2025/09/19/con-insumos-locales-estudiantes-de-diseno-industrial-confeccionaron-sus-delantales-de-trabajo-y-suenan-con-una-cooperativa) ([saved copy](https://web.archive.org/web/20260819145805/https://medios.unne.edu.ar/2025/09/19/con-insumos-locales-estudiantes-de-diseno-industrial-confeccionaron-sus-delantales-de-trabajo-y-suenan-con-una-cooperativa/)). It was denim, not board, and they knew each other | The university's news site, September 2025 |
| Fabric is already bought this way too. In Olavarría seven textile workers bought it together with help from the municipality. In a rug hooking group one person orders a bolt of linen and cuts it for the others. None of these purchases has any relation with NESTRA | [The sources and their limits](business-model.md#who-does-this-by-hand-today) |
| One fixed order works from deposit to pickup on Stellar testnet | [Transactions](transactions.md) and the tests |

| We assume, and have not tested yet | How we will find out |
|---|---|
| Other people have the same problem as Lucía | More conversations about their last purchase, not about our idea, and outside one class. The first four are in the [field notes](field-notes.md) |
| A shop that sells only whole sheets will accept our 4% fee and being paid at pickup | Asking three shops in Resistencia |
| A workshop will cut pieces for several people from one sheet | Showing a real cutting plan to three workshops |
| Strangers will deposit money together | The first real purchase |

**We have no users and no real purchases yet.** The pilot is how we would get the first ones.

What we do have is small. On 24 December 2026 Lucía talked with four people about buying materials. Three are her teammates and one is outside the team. We keep three of the answers in writing. One had bought MDF and wrote, in our translation, "I had to buy the whole board" and "The material is at my home, with no use." One ran short of material and one buys extra in case of mistakes. The four also told Lucía that they would use NESTRA. That is a stated intention and not a purchase. [What was asked, what was answered and the limits](field-notes.md).

## 12. Where it stands today

- The contracts are published on Stellar testnet. Nothing is on mainnet.
- It has **not been audited**. No real money until an external audit.
- What is unfinished is in [Known limits](technical-overview.md#known-limits), and what comes next in the [roadmap](roadmap.md).

## 13. Team

**Lucía Paz and Juan Facundo Ayala have built NESTRA together since day one.** We are two students from Resistencia, Chaco, Argentina. Lucía studies Industrial Design and Business Administration. She brought the idea from her own purchase and her creativity from the start. She leads design, graphics, product and sales. Juan Facundo studies Law. He leads the engineering and all the technical side and works on product and sales. [Why us](../README.md#team) and [why now](../README.md#why-now-and-why-here).

Lucía prepared the latest version of the identity and we adopted it on 24 December 2026.
