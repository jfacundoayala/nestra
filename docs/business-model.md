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
| Acrylic 3 mm, 59 × 59 cm | 6 people, 8 pieces from a 122 × 244 sheet: two of them take two | ARS 49,500 | **ARS 32,143** | **35%** |
| MDF 5.5 mm, 100 × 90 cm | 6 people, pieces of different sizes from a 183 × 260 sheet. They save 6% to 32%, and this is the largest | ARS 17,450 | **ARS 11,827** | **32%** |
| MDF 18 mm, 180 × 90 cm | 3 pieces from a 183 × 275 sheet | ARS 44,062 | **ARS 35,164** | **20%** |
| Melamine board 18 mm, whole sheets | 10 sheets among several workshops | ARS 96,839 | **ARS 90,641** | **6%** |

`python scripts/prices.py` repeats the sums, checks that the pieces fit on the sheet and stops if one of them saves less than our minimum.

**What these numbers assume**

- They are not prices from our city. The timber shops we checked there do not publish theirs.
- Each piece pays for two saw passes, at the most expensive of the three rates we found for ordinary board.
- **For acrylic, the cutting is still to be confirmed.** The same shop charges ARS 4,083.39 a pass for glossy, hard or delicate boards. At that rate acrylic would save 27%, not 35%.
- A sheet accepts up to 6 people. Whoever needs two pieces takes them as one spot, at the same price per piece.
- Sheets are 90% to 97% full. A sheet with more waste saves less.
- The people and the cutting plans are made up. The prices are not.

### Where each price comes from

Published online and read on 23 December 2026, in pesos.

| What | Price | Source |
|---|---:|---|
| Acrylic 3 mm: sheet of 122 × 244, and piece of 60 × 60 | 213,750 and 49,500 | [Mayorista de Acrílicos](https://www.mayoristadeacrilicos.com/productos/acrilico-cristal-3mm) |
| MDF 5.5 mm: sheet of 183 × 260 | 34,099 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126210/mdf-55-mm-183-x-260-cm/1126210) |
| MDF 5.5 mm: cut to size, per m² | 19,389 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126237/mdf-crudo-55-mm-x-m2/1126237/) |
| MDF 18 mm: sheet of 183 × 275 | 88,869 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1750704/mdf-18-mm-183-x-275-cm/1750704) |
| MDF 18 mm: cut to size, per m² | 27,199 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126350/mdf-crudo-18-mm-x-m2/1126350/) |
| Melamine board 18 mm: one sheet, and each one from 10 | 96,839 and 87,155.10 | [Sodimac](https://www.sodimac.com.ar/sodimac-ar/product/1126563/melamina-blanca-18-mm-183-x-275-cm/1126563) |
| One saw pass | 2,094.03 | [San Francisco](https://sanfrancisco-tienda.ar/catalogue/servicio-de-corte_6) |

## Where it does not work

Cutting a small piece costs almost as much as cutting a large one, so for small pieces of cheap board the cut eats the saving.

| Case | Result |
|---|---|
| MDF 5.5 mm, 58 × 70 cm, on the sheet above | Saves 1.9%, below our minimum |
| Reams of paper | Below our minimum in our first sums. The Bulk screen uses them only as a made-up example |

That gives us our listing rule: **a purchase should be offered only if each buyer saves at least 4%, everything included.** It is a rule of the business. The code does not enforce it yet.

It also gives us the order in which to grow: expensive materials first, then medium and large pieces of board.

## Why would a shop say yes?

It is a fair question. A shop that already sells the same pieces loose earns more that way: the 8 pieces of acrylic bring ARS 396,000 one by one, and ARS 205,200 through NESTRA, or 237,364 if it also does the cutting.

So the first shop is **not** the one that sells pieces. It is the one that sells whole sheets and today turns away the person who needs a part. For that shop:

- It is a sale it was not making, of a full sheet, with the money already deposited.
- No leftover board to store and no loose cut to price.
- It does not chase anyone: if the group does not fill up, it has cut nothing.

**No shop has confirmed this yet.** It is the first thing the pilot has to find out.

## Who brings the buyers

Each open sheet has a button to share it, with a link, a WhatsApp message and a QR code. The person who joined first has a reason to use it: the sheet is not bought until it is full, and the price drops for them too. In a school, one link in a class group may be enough. We have not measured it.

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
| One sheet of acrylic | ARS 19,780 | ARS 15,430 |
| 10 sheets of melamine board | ARS 69,724 | ARS 54,391 |

The estimate takes 21% VAT and 5.61% turnover tax out of the fee. An accountant still has to confirm it. Income tax, currency exchange, advertising and complaints are not included.

**The shared sheet attracts people. Bulk orders keep the business alive.** One order of 10 melamine sheets leaves about as much as 15 shared sheets of MDF.

**One exception.** Handing over an offcut, which is a simulation today, has a fixed contribution of 2.00 USDC: 1.50 for the owner and 0.50 for NESTRA. That is 25% of the contribution, far above our 4% + 4%. We have not tested whether people accept it, and it may change.

## Our fee, compared

| Who | Charges | For |
|---|---:|---|
| [Holdfy](https://www.holdfy.com) | 4.5% | Protected payments in Brazil |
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
