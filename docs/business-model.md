# Business model

**NESTRA fills a sheet with orders from several people. It earns 4% from the buyer and 4% from the seller, only when the purchase goes through.**

| Who | What they gain | What they pay |
|---|---|---|
| Buyer | Pays for a part and not for the whole sheet | 4%, already inside the price they see |
| Shop | Sells a full sheet, with the money already deposited | 4% of what it receives |
| Workshop | All the cuts of a sheet in one job | 4% of what it receives |

If the group does not fill up, the shop does not deliver or the money is returned, NESTRA earns nothing.

## What people really save

In each row the loose piece and the full sheet come from the same shop. The price includes cutting and our 4%. Delivery is not included.

| Material | Shared by | Loose piece | With NESTRA | Saves |
|---|---|---:|---:|---:|
| Melamine 18 mm, 180 × 90 cm | 3 pieces from a 183 × 275 sheet | ARS 48,015 | **ARS 37,926** | **21%** |
| The same piece, when that sheet is one of 10 in a group | The same 3 people, with the shop's price from 10 sheets | ARS 48,015 | **ARS 34,569** | **28%** |
| MDF 5.5 mm, 100 × 90 cm | 6 people, pieces of different sizes from a 183 × 260 sheet. They save 6% to 32%, and this is the largest | ARS 17,450 | **ARS 11,827** | **32%** |
| MDF 18 mm, 180 × 90 cm | 3 pieces from a 183 × 275 sheet | ARS 44,062 | **ARS 35,164** | **20%** |
| Melamine 18 mm, whole sheets | 10 sheets among several workshops | ARS 96,839 | **ARS 90,641** | **6%** |
| Acrylic 3 mm, 59 × 59 cm | 4 of the 6 people on a 122 × 244 sheet | ARS 49,500 | **ARS 32,026** | **35%** |
| Acrylic 3 mm, 119 × 59 cm | The other 2 people on that same sheet | ARS 63,450 | **ARS 60,165** | **5%** |

The first two rows are what is new in NESTRA: a sheet shared by three people counts as one unit of a larger order, and the seven extra points come only from that.

`python scripts/prices.py` repeats the sums, checks that the pieces fit on the sheet and stops if one of them saves less than our minimum. GitHub runs it on every change.

**What these numbers assume**

- They are not prices from our city. The timber shops we checked there do not publish theirs.
- Each piece pays for two saw passes, at the most expensive of the three rates we found for ordinary board.
- **For acrylic, the cutting is still to be confirmed.** San Francisco charges ARS 4,083.39 a pass for glossy, hard or delicate boards. At that rate the four small pieces would save 27%, not 35%, and the two large ones would cost 1% more than loose. By our own rule we would not list that sheet. Besides, two people who halve the same shop's 120 × 60 cm piece pay about the same as with us.
- A sheet accepts up to 6 people.
- Sheets are 90% to 97% full. That is what changes the result the most, as the next table shows.
- The people, the cutting plans and the group of 10 sheets are made up. The prices are not.

**If the sheet is not that full.** The first piece of each sheet would save:

| Material | As planned | 85% full | 75% full |
|---|---:|---:|---:|
| Acrylic 3 mm, 59 × 59 cm | 35% | 29% | 21% |
| MDF 5.5 mm, 100 × 90 cm | 32% | 30% | 24% |
| MDF 18 mm, 180 × 90 cm | 20% | 11% | 0% |
| Melamine 18 mm, 180 × 90 cm | 21% | 12% | 1% |

The dearer a material is by the piece, the more waste it can stand. Thick board in large pieces stands almost none. A purchase whose plan is not full enough is not listed.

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
| Melamine 18 mm: one sheet of 183 × 275, and each one from 10 | 96,839 and 87,155.10 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126563/melamina-blanca-18-mm-183-x-275-cm/1126563) |
| One saw pass | 2,094.03 | [San Francisco](https://sanfrancisco-tienda.ar/catalogue/servicio-de-corte_6) |
| One saw pass, glossy, hard or delicate boards | 4,083.39 | [San Francisco](https://sanfrancisco-tienda.ar/catalogue/servicio-de-cortes-especiales_7/) |

## Where it does not work

Cutting a small piece costs almost as much as cutting a large one, so for small pieces of cheap board the cut eats the saving.

| Case | Result |
|---|---|
| MDF 5.5 mm, 58 × 70 cm, on the sheet above | Saves 1.9%, below our minimum |
| Reams of paper | Below our minimum in our first sums. The Bulk screen uses them only as a made-up example |

That gives us our listing rule: **a purchase should be offered only if each buyer saves at least 4%, everything included.** GitHub checks it for everything the page lists, with the cutting rate for ordinary board. The contract cannot, because it does not know the price of the loose piece.

It also gives us the order in which to grow: expensive materials first, then medium and large pieces of board.

## Why would a shop say yes?

It is a fair question. A shop that already sells the same pieces loose earns more that way: the 6 pieces of acrylic bring ARS 324,900 one by one, and ARS 205,200 through NESTRA, or 229,323 if it also does the cutting.

So the first shop is **not** the one that sells pieces. It is the one that sells whole sheets and today turns away the person who needs a part. For that shop:

- It is a sale it was not making, of a full sheet, with the money already deposited.
- No leftover board to store and no loose cut to price.
- It does not chase anyone: if the group does not fill up, it has cut nothing.

**No shop has confirmed this yet.** It is the first thing the pilot has to find out.

## Who does this by hand today

People already share sheets, or group their orders, without us. These two public threads are from makers' spaces:

- In Austin, in 2023, a member needs [half a sheet of acrylic](https://yo.asmbly.org/t/local-acrylic-supplier/9038) and asks who else is in. Another one answers that they will take the other half.
- In Vancouver, in 2024, a member [organises a group order of plywood](https://talk.vanhack.ca/t/baltic-birch-plywood-group-buy/15471), because the delivery is what makes a single sheet expensive. The 140 dollars of delivery are divided among all the sheets.

They show that the need exists, and that today somebody has to volunteer to collect the orders, do the sums and arrange the pickup. They do **not** show that people would pay 4% for it, that they would do it with strangers, or that the same happens in Resistencia. That is for the interviews and the pilot.

## Who brings the buyers

Each open sheet has a button to share it, with a link, a WhatsApp message and a QR code. The person who joined first has a reason to use it: the sheet is not bought until it is full, and the price drops for them too. In a school, one link in a class group may be enough. We have not measured it.

**How do strangers end up on the same sheet?** By leaving them few places to be. We would start with one school, one material, one pickup point and one closing day a week, so that everybody who needs MDF that week is looking at the same sheet. If fewer than half of the sheets fill up, the idea does not work this way, and we would try fixed sizes or a longer wait.

If we had to pay for it, there is not much room: one sheet of MDF 5.5 mm leaves ARS 3,696 among 6 people, about **ARS 616 for each buyer**. Advertising does not fit in that number. Sharing, schools and large orders do.

## What it costs to run

| What | Cost on the test network |
|---|---:|
| Emily's whole purchase, five operations | 0.035 XLM |
| An agent's order with x402, four operations | 0.127 XLM |

They are the fees of the [operations we published](transactions.md), without opening accounts, and `node scripts/fees.mjs` asks Stellar for them again. With XLM at 0.115 dollars (CoinGecko, 23 December 2026), a whole purchase costs the network less than half a cent. The real network can charge something else. Hosting, support, the arbiter and an audit are not estimated yet.

## What NESTRA keeps

| Purchase | NESTRA charges | Left after estimated sales taxes |
|---|---:|---:|
| One sheet of MDF 5.5 mm | ARS 4,738 | ARS 3,696 |
| One sheet of acrylic | ARS 19,110 | ARS 14,907 |
| 10 sheets of melamine board | ARS 69,724 | ARS 54,391 |

The estimate takes 21% VAT and 5.61% turnover tax out of the fee. An accountant still has to confirm it. Income tax, currency exchange, advertising and complaints are not included.

**The shared sheet attracts people. Bulk orders keep the business alive.** One order of 10 melamine sheets leaves about as much as 15 shared sheets of MDF.

**One exception.** Handing over an offcut, which is a simulation today, has a fixed contribution of 2.00 USDC: 1.50 for the owner and 0.50 for NESTRA. That is 25% of the contribution, far above our 4% + 4%. We have not tested whether people accept it, and it may change.

## Our fee, compared

| Who | Charges | For |
|---|---:|---|
| [Holdfy](https://holdfyai.com.br/) | 4.5%, or R$ 197 a month + 2.5% | Protected payments in Brazil |
| [SorobanPool](https://github.com/SorobanPool/sorobanpool-contracts) | 1.5% from the supplier | Group buying of whole units |
| **NESTRA** | **4% + 4%** | Finding the people, planning the sheet, protecting the payment and ordering the pickup |

## The weak points

| Risk | How we would notice | What we would do |
|---|---|---|
| Shops do not accept 4% | Two out of three say no | Try 6% from the buyer and 2% from the seller |
| Shops dislike waiting to be paid | They ask for part of it in advance | Shorter deadlines, or a deposit for the material |
| Sheets do not fill up | Less than half are completed | One material and one closing day per week |
| Loose pieces are already cheap | Similar price to ours | More expensive materials, or whole sheets in groups |
| Shops prefer to sell loose pieces | They say no after seeing the sums above | Start with shops that sell only whole sheets |
| The shop raises its price to cover its 4% | The same sheet is dearer on NESTRA. The saving on melamine would fall from 6.4% to 2.5% | Charge the shop less, and compare with its published price before listing |
| Turning pesos into USDC is expensive | [Anclap](https://api.anclap.com/transfer24/info) charges 1% to come in and 2% to go out, and it delivers digital pesos, which still have to be exchanged | Look for a better rate before the pilot |

The thresholds are starting points for deciding, not measurements.

## The law

In Argentina, someone who buys at a distance has 10 days to change their mind ([Civil and Commercial Code](https://servicios.infoleg.gob.ar/infolegInternet/anexos/235000-239999/235975/texact.htm), article 1110). Goods made to measure are an exception (article 1116), which would cover a cut piece but not a whole sheet. This is our own reading: a lawyer has to review it before real money is involved.
