"""The savings shown in the README, the home page and docs/business-model.md.

    python scripts/prices.py

Prices published by Mayorista de Acrílicos and Sodimac (Argentina), read on
23 December 2026, in pesos. It stops if the pieces do not fit on the sheet, if
any buyer saves less than our minimum or if the home page shows another number.
"""
from pathlib import Path

CUT = 2094.03  # one saw pass, tax included: the most expensive of the three rates we found
PASSES = 2     # per piece
FEE = 0.04     # on each side
GAP = 10       # mm between pieces, and to the edge
MINIMUM = 0.04 # our rule: a purchase is offered only if every buyer saves this much


def used_area(width, height, pieces):
    """Square metres of the pieces (x, y, width, height, in mm). Fails if they do not fit."""
    for i, (x, y, w, h) in enumerate(pieces):
        assert x >= GAP and y >= GAP and x + w + GAP <= width and y + h + GAP <= height, f'{pieces[i]} is off the sheet'
        for X, Y, W, H in pieces[:i]:
            assert x + w + GAP <= X or X + W + GAP <= x or y + h + GAP <= Y or Y + H + GAP <= y, 'two pieces overlap'
    return sum(w * h for *_, w, h in pieces) / 1e6


PAGE = (Path(__file__).parent.parent / 'web/src/data/savings.ts').read_text(encoding='utf-8')


def price(sheet_price, share, cut=CUT):
    """What one person pays: their part of the sheet, their cuts and the fee."""
    return (sheet_price * share + PASSES * cut) * (1 + FEE)


def shared(name, sheet_price, width, height, pieces, loose):
    """One piece for each person. `loose` is what the shop charges for a piece of that size. Returns the area used."""
    used = used_area(width, height, pieces)
    sheet = width * height / 1e6
    print(f'\n{name}: sheet {sheet_price:,}, {len(pieces)} pieces, {used / sheet:.0%} full')
    for *_, w, h in pieces:
        ours, alone = price(sheet_price, w * h / 1e6 / used), loose(w, h)
        assert ours <= alone * (1 - MINIMUM), 'this piece saves less than our rule asks'
        print(f'  {w / 10:g} x {h / 10:g} cm: loose {alone:,.0f}, with NESTRA {ours:,.0f}, saves {1 - ours / alone:.1%}')
    # The home page shows the first piece of each sheet, the one that saves the most, and says so.
    *_, w, h = pieces[0]
    ours, alone = price(sheet_price, w * h / 1e6 / used), loose(w, h)
    assert f'alone: {alone:_.0f}, nestra: {ours:_.0f}' in PAGE, f'web/src/data/savings.ts does not say {alone:_.0f} and {ours:_.0f}'
    for full in (0.85, 0.75):
        print(f'  the first piece, on a sheet only {full:.0%} full: saves {1 - price(sheet_price, w * h / 1e6 / (sheet * full)) / alone:.1%}')
    print(f'  NESTRA charges {(sheet_price + PASSES * CUT * len(pieces)) * 2 * FEE:,.0f}')
    return used


# The shop sells acrylic in fixed sizes: a 59 x 59 comes out of its 60 x 60, and a 119 x 59 out of its 120 x 60.
ACRYLIC = {590: 49_500, 1190: 63_450}
acrylic = shared('Acrylic 3 mm', 213_750, 1220, 2440, [(x, 10 + 600 * i, 590, 590) for i in (0, 1) for x in (10, 610)] + [(10, 10 + 600 * i, 1190, 590) for i in (2, 3)], lambda w, h: ACRYLIC[w])
DELICATE = 4083.39 # what the shop with our cutting price charges for hard or delicate boards
for w in ACRYLIC:
    print(f'  at the price for delicate boards, {w / 10:g} x 59 cm: saves {1 - price(213_750, w * 590 / 1e6 / acrylic, DELICATE) / ACRYLIC[w]:.1%}')
mdf = shared('MDF 5.5 mm', 34_099, 1830, 2600, [
    (10, 1530, 1000, 900), (1020, 1530, 780, 900), (10, 10, 900, 800),
    (920, 10, 880, 800), (10, 820, 1150, 700), (1170, 820, 630, 700),
], lambda w, h: 19_389 * w * h / 1e6)
shared('MDF 18 mm', 88_869, 1830, 2750, [(10, 10 + 910 * i, 1800, 900) for i in range(3)], lambda w, h: 27_199 * w * h / 1e6)


# What NESTRA adds: that shared sheet, bought as one more unit of an order of 10. The shop publishes both prices.
BOARD, BOARD_FROM_10 = 96_839, 87_155.10
thirds = [(10, 10 + 910 * i, 1800, 900) for i in range(3)]
melamine = shared('Melamine board 18 mm', BOARD, 1830, 2750, thirds, lambda w, h: 29_639 * w * h / 1e6)
part = 1.8 * 0.9 / melamine
alone, grouped = 29_639 * 1.8 * 0.9, price(BOARD_FROM_10, part)
print(f'  the same piece, if the sheet is one of 10 in a group: {grouped:,.0f}, saves {1 - grouped / alone:.1%}')
assert f'grouped: {grouped:_.0f}' in PAGE, f'web/src/data/savings.ts does not say {grouped:_.0f}'

# Why the rule exists: a slightly smaller piece on that sheet of MDF 5.5 mm would not reach it.
small = 0.58 * 0.70
ours, alone = price(34_099, small / mdf), 19_389 * small
print(f'\nNot offered, MDF 5.5 mm, 58 x 70 cm: loose {alone:,.0f}, with NESTRA {ours:,.0f}, saves {1 - ours / alone:.1%}')

whole = BOARD_FROM_10 * (1 + FEE)
print(f'\nMelamine board 18 mm, 10 whole sheets in a group: one sheet {BOARD:,}, with NESTRA {whole:,.0f}, saves {1 - whole / BOARD:.1%}')
print(f'  NESTRA charges {BOARD_FROM_10 * 10 * 2 * FEE:,.0f}')
