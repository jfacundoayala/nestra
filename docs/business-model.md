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
| Acrylic 3 mm, 59 × 59 cm | 8 pieces from a 122 × 244 sheet | ARS 49,500 | **ARS 32,143** | **35%** |
| MDF 5.5 mm, 100 × 90 cm | 6 pieces of different sizes from a 183 × 260 sheet | ARS 17,450 | **ARS 11,827** | **32%** |
| MDF 18 mm, 180 × 90 cm | 3 pieces from a 183 × 275 sheet | ARS 44,062 | **ARS 35,164** | **20%** |
| Melamine board 18 mm, whole sheets | 10 sheets among several workshops | ARS 96,839 | **ARS 90,641** | **6%** |

Prices were published online by [Mayorista de Acrílicos](https://www.mayoristadeacrilicos.com/productos/acrilico-cristal-3mm) and Sodimac, and read on 23 December 2026.

`python scripts/prices.py` repeats the sums and checks that the pieces fit on the sheet.

**What these numbers assume**

- They are not prices from our city. The timber shops we checked there do not publish theirs.
- Each piece pays for two saw passes, at the most expensive of the three rates we found. For acrylic we used the same rate, still to be confirmed.
- Sheets are 90% to 97% full. A sheet with more waste saves less.
- The people and the cutting plans are made up. The prices are not.

## Where it does not work

Cutting a small piece costs almost as much as cutting a large one, so for small pieces of cheap board the cut eats the saving.

| Case | Result |
|---|---|
| MDF 3 mm, 40 × 60 cm | ARS 5,933 with NESTRA, ARS 3,597 loose in another shop. **It loses money** |
| MDF 5.5 mm, 58 × 70 cm | Saves 1.9%, below our minimum |
| Reams of paper | Saves 1.8%, below our minimum |

That gives us our listing rule: **a purchase should be offered only if each buyer saves at least 4%, everything included.** It is a rule of the business. The code does not enforce it yet.

It also gives us the order in which to grow: expensive materials first, then medium and large pieces of board.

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
| Turning pesos into USDC is expensive | It takes about half of what we keep, at the rates we found | Look for a better rate before the pilot |

The thresholds are starting points for deciding, not measurements.

## The law

In Argentina, someone who buys at a distance has 10 days to change their mind ([Civil and Commercial Code](https://servicios.infoleg.gob.ar/infolegInternet/anexos/235000-239999/235975/texact.htm), article 1110). Goods made to measure are an exception (article 1116), which would cover a cut piece but not a whole sheet. This is our own reading: a lawyer has to review it before real money is involved.
