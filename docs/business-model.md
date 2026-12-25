# Business model

**NESTRA organizes purchases that several people make together, so that nobody wastes material or money. It can be one sheet for four people or ten sheets for several workshops. It earns 4% from the buyer and 4% from the seller, only when an order is paid.**

| Who | What they gain | What they pay |
|---|---|---|
| Buyer | Pays for a piece and not for the whole sheet | 4%, already inside the price they see |
| Shop | Sells a full sheet, with the money already deposited | 4% of what it receives |
| Workshop | All the cuts of a sheet in one job | 4% of what it receives |

If the group does not fill up, the shop does not deliver or the money is returned, NESTRA earns nothing.

## Who it is for, and what each group brings

**Anyone who needs less material than shops sell at a time.** That is wide on purpose, because the same contract works for all of them. What changes is the job each group does in the business.

| Step | Who | Our first goal | What they need from us | What they bring |
|---|---|---|---|---|
| **1. Try it** | Industrial Design students at UNNE, Resistencia, starting with one class | **10 people**, out of [364](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf) in 2025 | One piece before a deadline | Proof. We assume a class has the same assignment on the same date |
| **2. Fill the sheets** | The rest of the school: Architecture (3,443) and Graphic Design (1,646). Then technical schools, artists and makers | **One full sheet a week.** The school has [5,453 students](https://www.unne.edu.ar/wp-content/uploads/Estudiantes2025.pdf), counting the first group | Pieces and spots | Full sheets. About ARS 793 for each person on a sheet of MDF 5.5 mm and 1,772 on one of melamine |
| **3. Keep it going** | Furniture workshops, sign shops and small businesses | **One order of 10 sheets.** There were 93 registered furniture companies in Chaco, [2020 data](http://biblioteca.cfi.org.ar/wp-content/uploads/sites/2/2025/01/informe-final-obra-oferta-y-demanda-de-habilidades-digitales-ex-2022-00136476-cfi-gesdc-1.pdf) | Whole sheets, at the price for ten | Income. About ARS 54,391 for each order of 10 melamine sheets |

**Why only 10 people at first.** Most of the people who hear about something new do not try it. Ten people fill two sheets of 4 and start a third. That is enough for us to learn whether strangers share a sheet, whether they come back and what goes wrong. It proves the idea, it does not pay for it. If we cannot find 10 in a school of thousands, we should stop and change something.

**Why they need each other.** Without the first two groups there is nobody to fill a sheet. Without the third there is not enough money. NESTRA keeps the same share of any purchase. It is about ARS 6,241 of every ARS 100,000 of material at the shop's price, after estimated sales taxes. To be left with ARS 406,400 a month, [the legal minimum wage](https://www.boletinoficial.gob.ar/detalleAviso/primera/346775/20260902) in December 2026, people would have to buy about ARS 6.5 million a month through NESTRA. One mix gets there with 4 orders of 10 melamine sheets, 8 shared sheets of melamine, 15 of MDF, 4 of acrylic and 3 buckets of paint. The paint is an idea we have not tested. With cheap board alone it would take 129 sheets of MDF 5.5 mm, so the mix matters.

**Who it is not for:** someone who needs the piece today, someone who already buys in quantity, and a group of friends who can get a sheet cut at no charge.

The student and company counts are public. They say how many people exist, not how many would buy. The first goals are our own numbers, and how often each group buys is our assumption.

## What people really save

These are calculations and not savings measured with real users. In each row, the piece bought alone and the full sheet come from the same shop. The price includes cutting and our 4%. Delivery is not included. For the three board cases a quarter of a full sheet would cost 17.5% to 41% less than the same piece cut alone. With the cut at ARS 2,500 that one seller quoted by chat the range is 15% to 37%. No shop has agreed to these prices or to our fee.

| Material | Shared by | Bought alone | With NESTRA | You save |
|---|---|---:|---:|---:|
| Melamine 18 mm, 136 × 90 cm | 4 pieces from a 183 × 275 sheet | ARS 36,278 | **ARS 29,534** | **18.6%** |
| The same piece, when that sheet is one of 10 in a group | The same 4 people, with the shop's price for 10 or more sheets | ARS 36,278 | **ARS 27,016** | **25.5%** |
| MDF 5.5 mm, 128.5 × 90 cm | 4 pieces from a 183 × 260 sheet | ARS 22,423 | **ARS 13,221** | **41.0%** |
| MDF 18 mm, 136 × 90 cm | 4 pieces from a 183 × 275 sheet | ARS 33,292 | **ARS 27,462** | **17.5%** |
| Melamine 18 mm, whole sheets | 10 sheets among several workshops | ARS 96,839 | **ARS 90,641** | **6%** |
| Acrylic 3 mm, 59 × 59 cm | 4 of the 6 people on a 122 × 244 sheet | ARS 49,500 | **ARS 32,026** | **35%** |
| Acrylic 3 mm, 119 × 59 cm | The other 2 people on that same sheet | ARS 63,450 | **ARS 60,165** | **5%** |

The first two rows are what is new in NESTRA: a sheet shared by four people counts as one unit of a larger order, and the seven extra percentage points come only from that.

`python scripts/prices.py` repeats the calculations, checks that the pieces fit on the sheet and stops if one of them saves less than our minimum. GitHub runs it on every change.

**What these numbers assume**

- They are not prices from our city. The lumberyards we checked there do not publish theirs.
- Each piece pays for two cuts, at the most expensive of the three published rates we found for ordinary board. One seller quoted more by chat. [What changes at that rate](#the-weak-points).
- **For acrylic, the cutting price is still to be confirmed.** San Francisco charges ARS 4,083.39 per cut for glossy, hard or delicate boards. At that rate the four small pieces would save 27%, not 35%, and the two large ones would cost 1% more than bought alone. By our own rule we would not list that sheet. Also, two people who buy one 120 × 60 cm piece from the acrylic shop and cut it in half pay about the same as with us.
- We start with sheets for 4 people, because fewer spots fill up sooner. The contract allows 2 to 6, and the acrylic example has 6.
- Sheets are 94% to 97% full. That is what changes the result the most, as the next table shows.
- The people, the cutting plans and the group of 10 sheets are made up. The prices are not.

**If the sheet is not that full.** For each sheet, the first piece listed in the table above would save:

| Material | As planned | 85% full | 75% full |
|---|---:|---:|---:|
| Acrylic 3 mm, 59 × 59 cm | 35% | 29% | 21% |
| MDF 5.5 mm, 128.5 × 90 cm | 41% | 35% | 29% |
| MDF 18 mm, 136 × 90 cm | 17.5% | 7.5% | costs 3% more |
| Melamine 18 mm, 136 × 90 cm | 18.6% | 8.6% | costs 2% more |

The more a material costs when bought by the piece, the more waste its sheet can have and still save money. Thick board in large pieces leaves room for almost none. We do not list a sheet whose plan is not full enough.

### If the shop sells only whole sheets

The tables above compare with shops that already sell cut pieces. The first shop we look for does not. There the other choice is to buy the whole sheet alone.

| Material and your part | The whole sheet alone | Your part with NESTRA | You pay | You take | Each m² of the whole sheet | Each m² of your part |
|---|---:|---:|---:|---:|---:|---:|
| MDF 5.5 mm, 128.5 × 90 cm | ARS 34,099 | **ARS 13,221** | 61% less | 24% of the sheet | ARS 7,167 | ARS 11,432 |
| MDF 18 mm, 136 × 90 cm | ARS 88,869 | **ARS 27,462** | 69% less | 24% of the sheet | ARS 17,659 | ARS 22,436 |
| Melamine 18 mm, 136 × 90 cm | ARS 96,839 | **ARS 29,534** | 70% less | 24% of the sheet | ARS 19,243 | ARS 24,129 |
| Acrylic 3 mm, 59 × 59 cm | ARS 213,750 | **ARS 32,026** | 85% less | 12% of the sheet | ARS 71,805 | ARS 92,002 |
| Acrylic 3 mm, 119 × 59 cm | ARS 213,750 | **ARS 60,165** | 72% less | 24% of the sheet | ARS 71,805 | ARS 85,693 |

**This is not a saving like the ones above.** You pay less because you take less. With MDF 5.5 mm you pay 61% less and you take one of the four pieces, about a quarter of the sheet. Per square metre your part costs more than the whole sheet, in every row. Your part includes its two cuts and our 4%, and the whole sheet comes uncut. What you gain is that you do not pay for the 3.60 m² you did not need, and you do not have to store them.

These are the same published prices and the same made-up cutting plans. For acrylic the cutting price is still to be confirmed. `python scripts/prices.py` prints each number and stops if this table says something else.

### Where each price comes from

Published online and read on 23 December 2026, in pesos.

| What | Price | Source |
|---|---:|---|
| Acrylic 3 mm: sheet of 122 × 244, and pieces of 60 × 60 and 120 × 60 | 213,750, 49,500 and 63,450 | [Mayorista de Acrílicos](https://www.mayoristadeacrilicos.com/productos/acrilico-cristal-3mm) |
| MDF 5.5 mm: sheet of 183 × 260 | 34,099 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126210/mdf-55-mm-183-x-260-cm/1126210) |
| MDF 5.5 mm: cut to size, per m² | 19,389 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126237/mdf-crudo-55-mm-x-m2/1126237/) |
| MDF 18 mm: sheet of 183 × 275 | 88,869 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1750704/mdf-18-mm-183-x-275-cm/1750704) |
| MDF 18 mm: cut to size, per m² | 27,199 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126350/mdf-crudo-18-mm-x-m2/1126350/) |
| Melamine 18 mm: cut to size, per m² | 29,639 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/112658X/melamina-blanca-18-mm-x-m2/112658X/) |
| Melamine 18 mm: one sheet of 183 × 275, and each sheet when you buy 10 or more | 96,839 and 87,155.10 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126563/melamina-blanca-18-mm-183-x-275-cm/1126563) |
| One cut | 2,094.03 | [San Francisco](https://sanfrancisco-tienda.ar/catalogue/servicio-de-corte_6) |
| One cut, on glossy, hard or delicate boards | 4,083.39 | [San Francisco](https://sanfrancisco-tienda.ar/catalogue/servicio-de-cortes-especiales_7/) |

## What you gain is more than the discount

The price difference is only one of six costs. Someone who buys a whole sheet to get one piece pays all six. One spot on a shared sheet removes each of them. Three are sums anyone can repeat. Three are what the design avoids and nobody has measured them yet. Nobody has saved any of this through NESTRA, because nobody has bought through NESTRA.

**The numbers of the demo.** They are test USDC and made-up prices. They show the mechanism and they are not shop prices.

| | Amount | What it includes | Where to check |
|---|---:|---|---|
| Emily's spot on the shared sheet | 14.68 | 16% of a sheet at 39.00, which is 6.24, plus 7.88 of preparation and cutting, plus our 4%. To the last decimal 14.6848 | [`the_last_place_completes_the_sheet_and_lowers_everyones_price`](../contracts/nestra/src/test.rs#L602) |
| One whole sheet | 43.68 | One uncut sheet at 42.00 plus our 4%. It is the price per sheet of the group order before the shared sheet fills. The demo has no price for one sheet bought outside a group | The same test |
| The same piece cut on its own | 22.00 | A made-up shop price for the cut piece. It is in the page and not in the contract | `EMILY_ALONE` in [`web/src/purchase/demo.ts`](../web/src/purchase/demo.ts) |

So Emily pays 29.00 less than for the whole sheet, which is 66% less. She pays 7.32 less than for the piece cut on its own, which is 33% less. Her piece is 460 × 304 mm on a 1200 × 800 mm sheet. That is 0.14 m² of 0.96 m², about 15% of the sheet. She pays 16% of its price because the three pieces cover 91% of the sheet and the three buyers share the rest. Alone she would keep about 85% of the sheet, 0.82 m², that she did not need.

The step from 43.68 to 40.56 per sheet explains part of it. Without that step her spot would cost 15.18 and not 14.68.

| What it costs | The economic term | Alone with the whole sheet | With one spot | Calculated or not |
|---|---|---|---|---|
| **Money** | Outlay | 43.68 for an uncut sheet | 14.68 with cutting and our fee | **Calculated.** 29.00 less, 66% |
| **Money tied up** | Opportunity cost, tied-up capital | 29.00 more goes into material you may never use. That money cannot pay for another material, a tool or the next project | You keep the 29.00 | **Calculated** as an amount. What a buyer would do with it is **not measured** |
| **Space** | Storage cost | About 85% of the sheet stays at home. In the demo that is 0.82 m². In the [MDF 5.5 mm case](#if-the-shop-sells-only-whole-sheets) it is 3.60 m² | You take only your piece | The area is **calculated.** What storing it costs is **not measured** |
| **Transport** | Transport cost | A whole sheet can be 1.83 × 2.75 m. It is bigger than a door and does not fit in a car | A cut piece is carried by hand | **Not measured.** In Lucía's purchase transport added about 29% to the wood |
| **Time** | Search and logistics cost | You look for a shop that cuts or for a workshop, and you make more than one trip | One pickup at one place | **Not measured.** The pickup in the demo is simulated |
| **Waste** | Depreciation of the leftover, capital that is lost | The leftover can end up thrown away. Time, humidity, rain or heat can ruin it until it cannot be used. That is money invested that ends in the bin | You have no leftover | **Not measured.** Nobody has checked a leftover over time |

**What we do not say.**

- This is not a discount per square metre. Per square metre your part costs more than the whole sheet, in every case we calculated. You pay less because you take less. [The table](#if-the-shop-sells-only-whole-sheets).
- A leftover is not always lost. It can be used later, sold or given away. Someone with room, transport and a use for the rest does better with the whole sheet. NESTRA is [not for them](#who-it-is-for-and-what-each-group-brings).
- Sharing has a cost of its own. The wait can be up to 11 days and a sheet may not fill. [The weak points](#the-weak-points).
- Delivery to your home at a lower cost is a possibility. It depends on an agreement with a shop. There is no shop agreement and no delivery today.

**The real case.** Lucía bought a 0.90 × 2.40 m board of 15 mm eucalyptus for VÉRTICE, her team's first-year project. As she recalls it, without receipts, the wood cost about ARS 70,000 and transport to a lumberyard far from home about ARS 20,000. So transport added about 29% to the price of the wood. Close to half of the board was left over and it is still at her home. Nobody has measured it. Split by area, about ARS 35,000 of the wood is in the part she did not use. That is not money lost, because the leftover can still be used.

**What three classmates said.** On 24 December 2026 Lucía asked three classmates about their last purchase. One wrote, in our translation, "I had to buy the whole board" and "the material is at my home, with no use". One threw away the small pieces of cardboard that were left. One ran short of material. As Lucía tells it, the three had trouble finding pieces of the size they needed, and the three told her in conversation that they would use NESTRA and that it would be useful to them. That is a stated intention. It is not a purchase and not a measured willingness to pay, and no written record of that sentence is in this repository yet. [Field notes](field-notes.md#what-they-said-about-nestra).

## Where it does not work

Cutting a small piece costs almost as much as cutting a large one, so for small pieces of cheap board the cutting cost cancels out the savings.

| Case | Result |
|---|---|
| MDF 5.5 mm, a small piece of 50 × 60 cm from the same kind of sheet | Costs 14% more than bought alone |
| Reams of paper | Below our minimum in our first calculations. The Bulk screen uses them only as a made-up example |

| Friends who organize themselves, near a shop that cuts at no charge | They can pay less without us. One large store in Resistencia lists [a sheet of MDF 5.5 mm at ARS 33,900](https://www.easy.com.ar/1-placa-fibrofacil-crudo-5-5mm--m-/p), about the same as the sheet in our table. If the cutting cost nothing, that is ARS 8,475 for each of four people, against 13,221 with us. But somebody has to find the other three, pay first and bring home a sheet of 2.60 × 1.83 m. We still have to ask whether that store cuts, and how much it charges |

That last row is our strongest competitor: a group chat and a cheap sheet. NESTRA makes sense when the people do not know each other, when nobody wants to be the one who pays first, or when the material is expensive or hard to cut.

That gives us our listing rule: **a group order should be offered only if each buyer saves at least 4%, everything included.** GitHub checks it for everything the page lists, with the cutting rate for ordinary board. The contract cannot check it, because it does not know the price of a single piece.

It also gives us the order in which to grow: expensive materials first, then medium and large pieces of board.

## Why would a shop say yes?

It is a fair question. A shop that already sells the same pieces one at a time earns more that way: the 6 pieces of acrylic bring in ARS 324,900 one by one, and ARS 205,200 through NESTRA, or 229,323 if it also does the cutting.

So the first shop is **not** the one that sells pieces. It is the one that sells whole sheets and today turns away the person who needs one piece. That person would pay for [a quarter of the sheet and not for all of it](#if-the-shop-sells-only-whole-sheets). For that shop:

- It is a sale it was not making, of a full sheet, with the money already deposited.
- No leftover pieces to store and no single piece to price.
- It does not chase anyone: if the group does not fill up, it has cut nothing.

**No shop has confirmed this yet.** It is the first thing the pilot has to find out.

### What sellers answered by chat

Before NESTRA existed Lucía asked sellers of online listings by chat as a buyer. We do not name them.

| Seller | What it answered |
|---|---|
| One seller | It does not cut. It sells whole boards only |
| Another seller | ARS 2,500 for each cut, on a 16 mm pine board it quoted at ARS 55,000 |

**The limits.** These are two chat answers about pine boards. A third chat, about MDF, gave only the size of the full sheet and said nothing about cutting. They are not written quotes and they are not a survey of the city. Two of the chats do not show the year. The answers about pine do not give the size of the board. We do not know if the price per cut includes tax or drops with many cuts. Nobody asked these sellers about NESTRA and none of them agreed to anything. At ARS 2,500 a cut costs 19% more than the published rate in our tables. [What that changes](#the-weak-points). More in [the field notes](field-notes.md#sellers-by-chat).

### Where we start

**Our decision for now.** NESTRA starts only with shops that sell and cut in the same place, or with a workshop very near. That keeps transport, cost and time low.

The reason is Lucía's own purchase. As she recalls it, transport was about ARS 20,000 on top of about ARS 70,000 of wood. Our savings tables leave delivery out. A sheet that travels far between a shop and a workshop could cost more than what sharing saves.

A shop that sells whole sheets and does not cut can still be a first shop if a workshop is very near. This is a decision of ours. It is not an agreement with any shop.

## Who does this by hand today

People already share sheets, or group their orders, without us. These public threads are from people who make things:

| Where | What happened |
|---|---|
| Austin, [2025](https://yo.asmbly.org/t/14462) and [2023](https://yo.asmbly.org/t/local-acrylic-supplier/9038) | Twice, a member of a shared workshop needed only part of a sheet of acrylic and asked who wanted the rest. Both times somebody said yes |
| Vancouver, [2021](https://talk.vanhack.ca/t/acrylic-sheet-group-buy/11538) | A project used 60% of a sheet. Another member took the other 40%, with the delivery split in proportion |
| Vancouver, [2024](https://talk.vanhack.ca/t/baltic-birch-plywood-group-buy/15471) | One person organized a group order of plywood and divided the 140-dollar delivery cost among all the sheets |
| Vancouver, [2025](https://talk.vanhack.ca/t/baltic-birch-plywood-group-buy-2025/16354) | The same person tried again. Two people were interested, the delivery was too expensive for so few sheets, and somebody offered to pick them up. The thread does not say whether they bought |
| Glowforge forum, [2021](https://community.glowforge.com/t/split-cost-of-gold-mirror-cast-acrylic-1-8/90736) | Someone looked for a person to split a sheet of mirror acrylic. Nobody joined |
| Resistencia, [2025](https://medios.unne.edu.ar/2025/09/19/con-insumos-locales-estudiantes-de-diseno-industrial-confeccionaron-sus-delantales-de-trabajo-y-suenan-con-una-cooperativa) | First-year Industrial Design students at UNNE pooled their money to buy leftover denim for their work aprons, and began to talk about a cooperative for materials |

And in Buenos Aires, [a lumberyard states it as a condition of sale](https://ventremaderas.com/producto/servicio-de-corte-hasta-20-piezas): it cuts what you ask for, but the sheet is sold whole, and you take the leftovers.

They show that the need exists, that somebody has to volunteer to organize it, and that the hard part is finding enough people. They do **not** show that people would pay 4% for it, that they would do it with strangers, or that it would work with boards in Resistencia. That is for more conversations and the pilot. The first three conversations are in [the field notes](field-notes.md).

## Who brings the buyers

Each open sheet has a button to share it, with a link, a WhatsApp message and a QR code. The person who joined first has a reason to use it: the sheet is not bought until it is full, and the price drops for them too. In a school, one link in a class group may be enough. We have not measured it.

**How do strangers end up on the same sheet?** By giving them only a few sheets to choose from. We would start with one school, one material, one pickup point and one day a week when orders close, so that everybody who needs MDF that week is looking at the same sheet. If fewer than half of the sheets fill up, the idea does not work this way, and we would try fixed sizes or a longer wait.

If we had to pay to find buyers, we could not spend much: one sheet of MDF 5.5 mm leaves us ARS 3,173 from 4 buyers, about **ARS 793 for each buyer**. That is not enough for advertising. It is enough for sharing, schools and large orders.

## What it costs to run

| What | Cost on the test network |
|---|---:|
| Emily's whole purchase, five transactions | 0.035 XLM |
| An agent's order with x402, four transactions | 0.127 XLM |

These are the fees of the [transactions we published](transactions.md), not counting the cost of opening accounts, and `node scripts/fees.mjs` asks Stellar for them again. With XLM at 0.115 dollars (CoinGecko, 23 December 2026), a whole purchase costs the network less than half a cent. The real network may charge a different amount. Hosting, support, the arbiter and an audit have not been estimated yet.

## What NESTRA keeps

| Purchase | NESTRA charges | Left after estimated sales taxes |
|---|---:|---:|
| One sheet of MDF 5.5 mm, for 4 people | ARS 4,068 | ARS 3,173 |
| One sheet of melamine, for 4 people | ARS 9,087 | ARS 7,089 |
| One bucket of 20 liters of paint, for 4 people. An idea to test, without the pot | ARS 17,109 | ARS 13,346 |
| One sheet of acrylic, for 6 people | ARS 19,110 | ARS 14,908 |
| 10 sheets of melamine board | ARS 69,724 | ARS 54,391 |

The estimate takes 21% VAT and 5.61% turnover tax out of the fee. An accountant still has to confirm it. Income tax, currency exchange, advertising and complaints are not included.

**What we earn follows the money that moves, not the material.** A cheap sheet leaves little and an expensive material or a large order leaves much more. One order of 10 melamine sheets leaves about as much as 17 shared sheets of MDF. So the shared sheet attracts people, and expensive materials and bulk orders keep the business alive.

**One exception.** Passing on a leftover piece, which is a simulation today, has a fixed contribution of 2.00 USDC: 1.50 for the person who offers it and 0.50 for NESTRA. That is 25% of the contribution, far above our 4% + 4%. We have not tested whether people accept it, and it may change.

### An idea to test: paint by the liter

The same thing happens with paint. Lucía needed paint for one drawer front and had to buy a whole can. A shop could open one bucket for four people and give each one their part in a closed pot.

| White latex paint, same brand and shop | Published price | Per liter |
|---|---:|---:|
| 1 liter | ARS 20,184 | ARS 20,184 |
| 4 liters | ARS 62,477 | ARS 15,619 |
| 20 liters | ARS 213,862 | ARS 10,693 |

Prices from [Daria Pinturerías](https://www.dariapinturerias.com.ar/productos/albalatex-mate), read on 24 December 2026.

Someone who needs 5 liters pays ARS 82,661 alone for a 4-liter can and a 1-liter can. With a share of a 20-liter bucket that person would pay ARS 55,604 with our fee and before the pot. That is 33% less. The buyer still saves our 4% minimum if the pot and the work of filling it cost less than ARS 22,837. This helps people who paint a room. With 1 liter each the saving is about 20% before the pot. Someone who needs less than a liter, like Lucía, is not covered yet.

**What we do not know.** Whether a shop is allowed to sell paint from a bucket it has opened, what a pot costs, and whether paint with a custom color can be shared. In the demo this is one made-up shop. We would ask a paint shop before offering it.

## Our fee, compared

| Who | Charges | For |
|---|---:|---|
| A service for protected payments in Brazil | 4.5%, or R$ 197 a month + 2.5% | Holding the money until delivery |
| A group-buying project on Stellar | 1.5% from the supplier | Grouping orders for whole units |
| **NESTRA** | **4% + 4%** | Finding the people, planning the sheet, protecting the payment and organizing the pickup |

## The weak points

| Risk | How we would notice | What we would do |
|---|---|---|
| Shops do not accept 4% | Two out of three say no | Try 6% from the buyer and 2% from the seller |
| Shops dislike waiting to be paid | They ask for part of it in advance | Shorter deadlines, or a deposit for the material |
| Sheets do not fill up | Less than half are completed | One material and one day a week when orders close. Start with 4 spots and try 3 if they do not fill. With 4 spots, more than half of the sheets fill up only if each spot has about an 85% chance of being taken. That gives 52%. At 80% a sheet with 4 fills up 41% of the time and one with 6, 26%. With 3 spots 80% is enough and gives 51% |
| The wait is too long: up to 11 days, 4 until the order closes and 7 for the shop | More than 2 in 10 people need the piece sooner | Show the pickup day before the deposit, and agree on cutting within 48 hours |
| Workshops and the shop go on without us | A workshop buys once and does not come back, but the shop keeps selling to it | Charge less from the second order on, or a monthly fee to the shop |
| The shop copies the idea with a form and a group chat | It announces its own shared sheets | More than one shop, and buyers who come through their school and not through the shop |
| A cut comes out wrong and nobody agrees who pays | More than 1 complaint for every 20 pieces | A one-page agreement: the shop replaces it, and takes a photo before saying the goods are ready |
| Single pieces are already cheap | Their price is similar to ours | More expensive materials, or whole sheets in groups |
| Shops prefer to sell single pieces | They say no after seeing the numbers above | Start with shops that sell only whole sheets and that cut in the same place or have a workshop very near. [Where we start](#where-we-start) |
| The shop raises its price to cover its 4% | The same sheet costs more on NESTRA. The savings on melamine would fall from 6.4% to 2.5% | Charge the shop less, and compare with its published price before listing |
| In an order of 10 sheets the shop receives ARS 83,669 for a sheet that it lists at 96,839. That is 13.6% less. Of that, 10 points are the discount it already publishes for 10 or more sheets and 3.6 are our 4% | The shop says its price for 10 is for one buyer and not for a group | Ask before listing a group order. At the price for one sheet each buyer would pay our 4% on top and save nothing, so we would not list it |
| A cut costs more than the published rate we use | One seller quoted ARS 2,500 per cut by chat, against the ARS 2,094.03 in our tables. At 2,500 MDF 5.5 mm would save 37.3% and not 41.0%. Melamine 18 mm would save 16.3% and not 18.6%. MDF 18 mm would save 15.0% and not 17.5%. All three stay over our 4% minimum | Ask each shop for its rate and apply the 4% rule with that rate before listing. The headline figures stay on published prices. `python scripts/prices.py` prints this as a labelled extra |
| Leftover is not everyone's problem | Of the three classmates Lucía asked, one ran short of material and one buys extra in case of mistakes | Ask about the last purchase before explaining the idea. Do not assume every leftover can be avoided. [Field notes](field-notes.md) |
| Turning pesos into USDC is expensive | [Anclap](https://api.anclap.com/transfer24/info) charges 1% to deposit and 2% to withdraw, and it delivers digital pesos, which still have to be exchanged | In this first version people pay in USDC, so nobody pays for an exchange inside NESTRA. Look for a better rate before [taking pesos](roadmap.md#stages) |

The thresholds are starting points for deciding, not measurements.

## The law

In Argentina, someone who buys online or by phone has 10 days to change their mind ([Civil and Commercial Code](https://servicios.infoleg.gob.ar/infolegInternet/anexos/235000-239999/235975/texact.htm), article 1110). Custom-made goods are an exception (article 1116), which would cover a cut piece but not a whole sheet.

Two more rules matter before real money is involved. NESTRA may have to answer together with the shop for a defective product, because the law makes the whole sales chain responsible to the consumer ([Law 24,240](https://www.argentina.gob.ar/normativa/nacional/638/actualizacion), article 40). And a workshop may not be able to deduct a payment in USDC, because payments over ARS 1,000 have to go through a bank or another authorized method ([Law 25,345](https://www.argentina.gob.ar/normativa/nacional/norma-65015/actualizacion)).

This is our own reading: a lawyer and an accountant have to review it first.
