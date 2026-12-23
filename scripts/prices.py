"""The savings shown in the README, the home page and docs/business-model.md.

    python scripts/prices.py

Prices published by Mayorista de Acrílicos and Sodimac (Argentina), read on
23 December 2026, in pesos. It also checks that the pieces fit on the sheet.
"""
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


def shared(name, sheet_price, width, height, pieces, loose):
    """Each one pays for the area they use, their cuts and the fee. Returns the area used."""
    used = used_area(width, height, pieces)
    print(f'\n{name}: sheet {sheet_price:,}, {len(pieces)} pieces, {used / (width * height / 1e6):.0%} full')
    for *_, w, h in pieces:
        area = w * h / 1e6
        ours, alone = (sheet_price * area / used + PASSES * CUT) * (1 + FEE), loose(area)
        assert ours <= alone * (1 - MINIMUM), 'this piece saves less than our rule asks'
        print(f'  {w / 10:g} x {h / 10:g} cm: loose {alone:,.0f}, with NESTRA {ours:,.0f}, saves {1 - ours / alone:.1%}')
    print(f'  NESTRA charges {(sheet_price + PASSES * CUT * len(pieces)) * 2 * FEE:,.0f}')
    return used


shared('Acrylic 3 mm', 213_750, 1220, 2440, [(x, 10 + 600 * i, 590, 590) for i in range(4) for x in (10, 610)], lambda area: 49_500)
mdf = shared('MDF 5.5 mm', 34_099, 1830, 2600, [
    (10, 10, 900, 800), (920, 10, 880, 800), (10, 820, 1150, 700),
    (1170, 820, 630, 700), (10, 1530, 1000, 900), (1020, 1530, 780, 900),
], lambda area: 19_389 * area)
shared('MDF 18 mm', 88_869, 1830, 2750, [(10, 10 + 910 * i, 1800, 900) for i in range(3)], lambda area: 27_199 * area)

# Why the rule exists: a slightly smaller piece on that sheet of MDF 5.5 mm would not reach it.
small = 0.58 * 0.70
ours, alone = (34_099 * small / mdf + PASSES * CUT) * (1 + FEE), 19_389 * small
print(f'\nNot offered, MDF 5.5 mm, 58 x 70 cm: loose {alone:,.0f}, with NESTRA {ours:,.0f}, saves {1 - ours / alone:.1%}')

group = 87_155.10 * (1 + FEE)
print(f'\nMelamine board 18 mm, 10 sheets in a group: one sheet 96,839, with NESTRA {group:,.0f}, saves {1 - group / 96_839:.1%}')
print(f'  NESTRA charges {871_551 * 2 * FEE:,.0f}')
