"""The savings shown in the README, the home page and docs/business-model.md.

    python scripts/prices.py

Prices published by Mayorista de Acrílicos and Sodimac (Argentina), read on
23 December 2026, and by Daria Pinturerías, read on 24 December. In pesos. It stops if the pieces do not fit on the sheet, if
any buyer saves less than our minimum or if the home page shows another number. It also stops if docs/business-model.md
does not carry the numbers of the whole sheet bought alone, of what the shop receives and of how often a sheet fills up,
or if the README does not carry the whole sheet of MDF 5.5 mm bought alone.

The last print is extra. It repeats the three board cases with a cut at 2,500, which one seller quoted by chat.
That is not a published price, so no headline figure uses it.
"""
from pathlib import Path

CUT = 2094.03  # one saw pass, tax included: the most expensive of the three published rates we found
CHAT_CUT = 2500  # one saw pass as one seller quoted it by chat. Not published. Used only in the last print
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
DOC = (Path(__file__).parent.parent / 'docs/business-model.md').read_text(encoding='utf-8').splitlines()
README = (Path(__file__).parent.parent / 'README.md').read_text(encoding='utf-8').splitlines()


BOARDS = []  # the three board cases of the README, kept for the last print


def written(*numbers, lines=DOC, name='docs/business-model.md'):
    """Fails unless one line of docs/business-model.md, or of the file given, carries all these numbers."""
    assert any(all(n in line for n in numbers) for line in lines), f'no line of {name} says {", ".join(numbers)}'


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
    if 'Acrylic' not in name:
        BOARDS.append((name, sheet_price, w * h / 1e6 / used, alone))
    for full in (0.85, 0.75):
        print(f'  the first piece, on a sheet only {full:.0%} full: saves {1 - price(sheet_price, w * h / 1e6 / (sheet * full)) / alone:.1%}')
    print(f'  NESTRA charges {(sheet_price + PASSES * CUT * len(pieces)) * 2 * FEE:,.0f}')
    # The other choice in a shop that sells only whole sheets: to buy the sheet alone. You pay less because you take less.
    for w, h in dict.fromkeys((w, h) for *_, w, h in pieces):
        piece = w * h / 1e6
        ours = price(sheet_price, piece / used)
        assert ours < sheet_price, 'this part costs as much as the whole sheet'
        assert ours / piece > sheet_price / sheet, 'per square metre this part no longer costs more than the whole sheet'
        print(f'  alone, the whole sheet {sheet_price:,}. Your part, {w / 10:g} x {h / 10:g} cm, {ours:,.0f}: {1 - ours / sheet_price:.1%} less for {piece / sheet:.1%} of the sheet. '
              f'Each m2: {sheet_price / sheet:,.0f} in the whole sheet, {ours / piece:,.0f} in your part. Bought alone, {sheet - piece:.2f} m2 are more than you need')
        written(f'{sheet_price:,}', f'{ours:,.0f}', f'{1 - ours / sheet_price:.0%}', f'{piece / sheet:.0%}', f'{sheet_price / sheet:,.0f}', f'{ours / piece:,.0f}')
        if name == 'MDF 5.5 mm':  # the README and the note under the table repeat this row
            written(f'{1 - ours / sheet_price:.0%}', f'{sheet - piece:.2f}')
            written(f'{sheet_price:,}', f'{ours:,.0f}', f'{1 - ours / sheet_price:.0%}', f'{sheet_price / sheet:,.0f}', f'{ours / piece:,.0f}', f'{sheet - piece:.2f}', lines=README, name='README.md')
    return used


# The shop sells acrylic in fixed sizes: a 59 x 59 comes out of its 60 x 60, and a 119 x 59 out of its 120 x 60.
ACRYLIC = {590: 49_500, 1190: 63_450}
acrylic = shared('Acrylic 3 mm', 213_750, 1220, 2440, [(x, 10 + 600 * i, 590, 590) for i in (0, 1) for x in (10, 610)] + [(10, 10 + 600 * i, 1190, 590) for i in (2, 3)], lambda w, h: ACRYLIC[w])
DELICATE = 4083.39 # what the shop with our cutting price charges for hard or delicate boards
for w in ACRYLIC:
    print(f'  at the price for delicate boards, {w / 10:g} x 59 cm: saves {1 - price(213_750, w * 590 / 1e6 / acrylic, DELICATE) / ACRYLIC[w]:.1%}')


def quarters(width, height):
    """Four equal pieces."""
    w, h = (width - 3 * GAP) // 2, (height - 3 * GAP) // 2
    return [(GAP + x * (w + GAP), GAP + y * (h + GAP), w, h) for y in (0, 1) for x in (0, 1)]


mdf = shared('MDF 5.5 mm', 34_099, 1830, 2600, quarters(1830, 2600), lambda w, h: 19_389 * w * h / 1e6)
shared('MDF 18 mm', 88_869, 1830, 2750, quarters(1830, 2750), lambda w, h: 27_199 * w * h / 1e6)


# What NESTRA adds: that shared sheet, bought as one more unit of an order of 10. The shop publishes both prices.
BOARD, BOARD_FROM_10 = 96_839, 87_155.10
melamine = shared('Melamine board 18 mm', BOARD, 1830, 2750, quarters(1830, 2750), lambda w, h: 29_639 * w * h / 1e6)
part = 1 / 4
alone, grouped = 29_639 * melamine / 4, price(BOARD_FROM_10, part)
print(f'  the same piece, if the sheet is one of 10 in a group: {grouped:,.0f}, saves {1 - grouped / alone:.1%}')
assert f'grouped: {grouped:_.0f}' in PAGE, f'web/src/data/savings.ts does not say {grouped:_.0f}'

# Why the rule exists: a small piece on that sheet of MDF 5.5 mm costs more than bought alone.
small = 0.50 * 0.60
ours, alone = price(34_099, small / mdf), 19_389 * small
print(f'\nNot offered, MDF 5.5 mm, 50 x 60 cm: loose {alone:,.0f}, with NESTRA {ours:,.0f}, saves {1 - ours / alone:.1%}')

whole = BOARD_FROM_10 * (1 + FEE)
print(f'\nMelamine board 18 mm, 10 whole sheets in a group: one sheet {BOARD:,}, with NESTRA {whole:,.0f}, saves {1 - whole / BOARD:.1%}')
print(f'  NESTRA charges {BOARD_FROM_10 * 10 * 2 * FEE:,.0f}')
shop = BOARD_FROM_10 * (1 - FEE)
print(f'  the shop receives {shop:,.0f} for each sheet, {1 - shop / BOARD:.1%} less than its price for one: {1 - BOARD_FROM_10 / BOARD:.1%} is the discount it publishes and {(BOARD_FROM_10 - shop) / BOARD:.1%} is our fee')
written(f'{shop:,.0f}', f'{BOARD:,}', f'{1 - shop / BOARD:.1%}')

# How often a sheet fills up, if each spot has the same chance of being taken whatever happens with the others.
assert 0.80 ** 4 < 0.5 < 0.85 ** 4 and 0.5 < 0.80 ** 3
print('\nHow often a sheet fills up, by the chance that each spot is taken:')
for spots in (3, 4, 6):
    print(f'  {spots} spots: {0.80 ** spots:.0%} at 80%, {0.85 ** spots:.0%} at 85%. Half of the sheets fill up from {0.5 ** (1 / spots):.0%}')
written('85%', f'{0.85 ** 4:.0%}', f'{0.80 ** 4:.0%}', f'{0.80 ** 6:.0%}', f'{0.80 ** 3:.0%}')

# An idea to confirm: one bucket of the same white latex paint for four people. The price of the four pots is missing.
LITRES = {1: 20_184.23, 4: 62_476.81, 20: 213_862.09}
for bucket, each, loose in ((20, 5, LITRES[4] + LITRES[1]), (4, 1, LITRES[1])):
    ours = LITRES[bucket] / 4 * (1 + FEE)
    print(f'\nPaint, {bucket} litres for 4 people: {each} l each, alone {loose:,.0f}, with NESTRA {ours:,.0f} without the pot, saves {1 - ours / loose:.1%}. It pays off if the pot costs less than {(loose * (1 - MINIMUM) - ours) / (1 + FEE):,.0f}')

# What is left of the fee after 21% VAT and 5.61% turnover tax, whatever the material.
LEFT = 2 * FEE / 1.21 * (1 - 0.0561)
WAGE = 406_400
print(f'\nOf every 100,000 spent, NESTRA keeps {100_000 * LEFT:,.0f}. For {WAGE:,} a month: {WAGE / LEFT:,.0f} in purchases')
work = PASSES * CUT
kinds = {'10 melamine sheets': BOARD_FROM_10 * 10, 'shared melamine': BOARD + 4 * work, 'shared MDF 5.5 mm': 34_099 + 4 * work, 'shared acrylic': 213_750 + 6 * work, 'bucket of paint': LITRES[20]}
print(f"  with MDF 5.5 mm alone: {-(-WAGE // (kinds['shared MDF 5.5 mm'] * LEFT)):.0f} shared sheets")
for name, spent in kinds.items():
    print(f'  {name}: charges {spent * 2 * FEE:,.0f}, keeps {spent * LEFT:,.0f}')
month = {'10 melamine sheets': 4, 'shared melamine': 8, 'shared MDF 5.5 mm': 15, 'shared acrylic': 4, 'bucket of paint': 3}
print(f'  for example {month}: keeps {sum(kinds[name] * many for name, many in month.items()) * LEFT:,.0f}')

# EXTRA, NOT A HEADLINE FIGURE. What the three board cases would save if a cut cost what one seller quoted by chat.
# The quote was for pine boards and we do not know if it includes tax. The README and the tables stay on published prices.
print(f'\nSENSITIVITY ONLY, not a published price. The three board cases with a cut at {CHAT_CUT:,} (one quote from a seller by chat) and not {CUT:,}. That cut costs {CHAT_CUT / CUT - 1:.0%} more:')
written(f'{CHAT_CUT:,}', f'{CHAT_CUT / CUT - 1:.0%} more')
at_chat = []
for name, sheet_price, share, alone in BOARDS:
    ours, published = price(sheet_price, share, CHAT_CUT), price(sheet_price, share)
    at_chat += [f'{1 - ours / alone:.1%}', f'{1 - published / alone:.1%}']
    rule = 'still over' if ours <= alone * (1 - MINIMUM) else 'UNDER'
    print(f'  {name}: with NESTRA {ours:,.0f} and not {published:,.0f}, saves {1 - ours / alone:.1%} and not {1 - published / alone:.1%}, {rule} our minimum of {MINIMUM:.0%}')
written(f'{CHAT_CUT:,}', *at_chat)
