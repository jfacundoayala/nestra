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

# What a part costs per square metre in shops that publish both prices. Read from 23 to 25 December 2026.
# (whole sheet, its m2, a part, its m2)
print('\nA part against the whole sheet, for each m2:')
more = []
for name, whole, sheet, part, piece in (
        ('MDF 5.5 mm', 34_099, 1.83 * 2.60, 19_389, 1), ('Acrylic 2 mm in pieces of 40', 126_324, 1.2 * 2.4, 16_534, .16),
        ('Acrylic 3 mm in pieces of 60', 213_750, 1.22 * 2.44, 49_500, .36), ('MDF 18 mm', 88_869, 1.83 * 2.75, 27_199, 1),
        ('Melamine 18 mm', BOARD, 1.83 * 2.75, 29_639, 1), ('Aluminium 1 mm', 80_021, 2, 14_560, .25),
        ('Acrylic 2 mm, half', 126_324, 1.2 * 2.4, 81_503, 1.44), ('Foamed PVC 3 mm', 35_500.28, 1.22 * 2.44, 11_833.43, 1.22 * .8),
        ('Acrylic 3 mm in pieces of 120', 213_750, 1.22 * 2.44, 63_450, .72)):
    each, loose = whole / sheet, part / piece
    more.append(loose / each - 1)
    print(f'  {name}: {each:,.0f} in the whole sheet, {loose:,.0f} as a part, {more[-1]:.0%} more. The same money from {each / loose:.0%} of the sheet')
    if piece != .72:  # the smaller of the two acrylic sizes is in the table and this one only in the README
        written(name.split(' in ')[0].split(',')[0], f'{each:,.0f}', f'{loose:,.0f}', f'{more[-1]:.0%}', f'{each / loose:.0%}')
# The same question in more shops, read on 25 December 2026. For each shop, the smallest and the biggest gap we found.
# The two prices come from the same shop, the same thickness and the same kind of price. Under 1% counts as the same.
# (shop, what, whole sheet, its m2, a part, its m2)
HERE = (
    ('Mayorista de Acrílicos', 'acrylic 3 mm, 122 x 122', 213_750, 1.22 * 2.44, 113_400, 1.22 * 1.22),
    ('Mayorista de Acrílicos', 'acrylic 3 mm, 30 x 30', 213_750, 1.22 * 2.44, 17_100, .09),
    ('Alumina Argentina', 'aluminium 1 mm, 100 x 100', 80_021, 2, 51_984, 1),
    ('San Francisco', 'raw MDF 18 mm, half', 94_453.27, 1.83 * 2.75, 52_421.57, .91 * 2.75),
    ('Maderas Baumann', 'white melamine 18 mm, half', 137_353.15, 1.83 * 2.60, 70_596.53, 1.83 * 1.30),
    ('Maderas Baumann', 'white Fibroplus 3 mm, an eighth', 56_278.16, 1.83 * 2.60, 9_446.26, .64 * .91),
    ('Sur Maderas', 'raw MDF 9 mm, half', 55_660, 1.83 * 2.75, 36_179, 1.83 * 2.75 / 2),
    ('Sur Maderas', 'raw MDF 9 mm, cut to size, cuts included', 55_660, 1.83 * 2.75, 26_110, 1),
    ('SF Acrílicos', 'acrylic 15 mm, 50 x 50', 3_426_551.61, 1.22 * 2.44, 243_980.10, .25),
    ('SF Acrílicos', 'acrylic 4 mm, 50 x 50', 310_063.49, 1.22 * 2.44, 50_047.20, .25),
    ('Casa Laser', 'gold mirror acrylic 2 mm, 30 x 30', 182_000, 1.22 * 2.44, 12_500, .09),
    ('Dosé', 'acrylic 3 mm, 120 x 60', 221_590, 1.22 * 2.44, 80_990, .72),
    ('Dosé', 'acrylic 4 mm, 120 x 60', 298_590, 1.22 * 2.44, 117_090, .72),
    ('Litoral Serigrafía', 'acrylic 2 mm, 50 x 50 against 100 x 200', 170_438.92, 2, 22_723.05, .25),
    ('Litoral Serigrafía', 'acrylic 2 mm, 50 x 50 against 122 x 244', 210_521.60, 1.22 * 2.44, 22_723.05, .25),
    ('Acrimev', 'acrylic 3 mm, by m2', 252_719.53, 1.22 * 2.44, 132_762.79, 1),
    ('Acrimev', 'acrylic 4 mm, by m2', 334_687.57, 1.22 * 2.44, 182_556.20, 1),
    ('PoliStore', 'solid polycarbonate 3 mm, 61 x 122', 346_184.99, 3.05 * 2.05, 44_299.99, .61 * 1.22),
    ('Mercado Techos', 'twin-wall polycarbonate 4 mm, a quarter', 150_290, 5.80 * 2.10, 39_451, 1.45 * 2.10),
    ('Mercado Techos', 'solid polycarbonate 4 mm, 100 x 305', 501_610, 3.05 * 2.05, 263_345, 3.05),
    ('Deco Plas', 'twin-wall polycarbonate 4 mm, half', 220_000, 5.80 * 2.10, 110_000, 2.90 * 2.10),
    ('Deco Plas', 'twin-wall polycarbonate 4 mm, a quarter', 220_000, 5.80 * 2.10, 70_000, 1.45 * 2.10),
    ('AFL Techos', 'twin-wall polycarbonate 6 mm, a quarter', 233_120, 5.80 * 2.10, 58_280, 1.45 * 2.10),
    ('Glasseny', 'twin-wall polycarbonate 6 mm, half', 240_000, 5.80 * 2.10, 122_000, 2.90 * 2.10),
    ('Glasseny', 'twin-wall polycarbonate 4 mm, three quarters', 155_000, 5.80 * 2.10, 123_000, 4.35 * 2.10),
    ('Curia', 'twin-wall polycarbonate 4 mm, half', 139_420, 5.80 * 2.10, 69_710, 2.90 * 2.10),
    ('Bonpolyc', 'solid polycarbonate 4 mm, 100 x 100', 263_000, 1.22 * 2.44, 119_000, 1),
    ('Bonpolyc', 'solid polycarbonate 4 mm, by m2', 263_000, 1.22 * 2.44, 128_300, 1),
    ('CAPTA', 'polystyrene 1.5 mm, 100 x 60', 46_118, 2, 9_947, .6),
    ('CAPTA', 'polystyrene 0.5 mm, 100 x 60', 16_359, 2, 5_648, .6),
    ('SeriCentro', 'polystyrene 1 mm, 100 x 60', 37_196.96, 2, 10_696.12, .6),
    ('SeriCentro', 'polystyrene 2 mm, 100 x 60', 71_201.04, 2, 21_392.24, .6),
    ('Elea Serimarket', 'polystyrene 1 mm, 100 x 60', 31_400.73, 2, 9_408.98, .6),
    ('Mebac', 'polystyrene 0.8 mm, 100 x 60', 16_312, 2, 6_218, .6))
# The same abroad, each in its own currency.
ABROAD = (
    ('Sodimac Uruguay', 'bamboo 20 mm, 122 x 20', 9_800, 1.22 * 2.44, 789, 1.22 * .20),
    ('Sodimac Uruguay', 'bamboo 20 mm, 20 x 244', 9_800, 1.22 * 2.44, 1_599, .20 * 2.44),
    ('Sodimac Uruguay', 'bamboo 20 mm, 122 x 60', 9_800, 1.22 * 2.44, 2_500, 1.22 * .60),
    ('DVP', 'acrylic 2 mm, 80 x 120', 56_990, 1.22 * 2.44, 20_390, .96),
    ('DVP', 'acrylic 3 mm, 60 x 80', 77_090, 1.22 * 2.44, 15_790, .48),
    ('Sodimac Chile', 'acrylic 2 mm, 40 x 60', 56_990, 1.22 * 2.44, 6_690, .24),
    ('Sodimac Chile', 'acrylic 2 mm, 30 x 40', 56_990, 1.22 * 2.44, 3_490, .12),
    ('The Home Depot', 'raw MDF 3 mm, a quarter', 189, 1.22 * 2.44, 59, .61 * 1.22),
    ('Tudo em Acrílico', 'acrylic 4 mm, 100 x 100', 506.10, 2, 273.21, 1),
    ('Tudo em Acrílico', 'acrylic 4 mm, 50 x 50', 506.10, 2, 69.52, .25),
    ('Alumiangel', 'aluminium 1.2 mm, 100 x 100', 730, 2, 371.53, 1),
    ('Alumiangel', 'aluminium 1.2 mm, 100 x 50', 730, 2, 295.49, .5),
    ('Metacrilato Store', 'acrylic 4 mm, 100 x 100', 267.24, 6, 51.09, 1),
    ('Muchoplastico', 'acrylic 2 mm, 100 x 100', 125.11, 3, 46.14, 1),
    ('Muchoplastico', 'acrylic 2 mm, 50 x 50', 125.11, 3, 11.98, .25),
    ('Carlisle Glass', 'acrylic 6 mm, by m2', 187, 1.22 * 2.44, 92, 1),
    ('Carlisle Glass', 'acrylic 3 mm, by m2', 86, 1.22 * 2.44, 50, 1),
    ('Fyne Boat Kits', 'okoume plywood 18 mm, half', 212, 2.50 * 1.22, 109, 1.24 * 1.22),
    ('Fyne Boat Kits', 'okoume plywood 4 mm, long half', 73, 2.50 * 1.22, 40, 2.50 * .60),
    ('Hamilton Marine', 'okoume plywood 6 mm, half', 168.99, 1, 117.99, 1 / 2),
    ('Hamilton Marine', 'okoume plywood 6 mm, a quarter', 168.99, 1, 71.99, 1 / 4),
    ('Boulter Plywood', 'okoume plywood 12 mm, half', 150, 1, 90, 1 / 2),
    ('Boulter Plywood', 'okoume plywood 4 mm, a quarter', 70, 1, 26, 1 / 4))


def gaps(rows):
    """For each shop, how much more each m2 costs as a part. Below zero the part is cheaper."""
    found = {}
    for shop, what, whole, sheet, part, piece in rows:
        found.setdefault(shop, []).append(part / piece / (whole / sheet) - 1)
        print(f'  {shop}, {what}: {whole / sheet:,.2f} in the whole sheet, {part / piece:,.2f} as a part, {found[shop][-1]:+.1%}')
    return found


def words(gap):
    return 'the same' if abs(gap) < .01 else f'{abs(gap):.0%} {"more" if gap > 0 else "less"}'


print('\nMore shops, a part against the whole sheet for each m2:')
here = gaps(HERE)
new = list(here)
for shop, gap in zip(('Sodimac', '4AXYZ', 'Mayorista de Acrílicos', 'Sodimac', 'Sodimac', 'Alumina Argentina', '4AXYZ', 'Polgraf', 'Mayorista de Acrílicos'), more, strict=True):
    here.setdefault(shop, []).append(gap)  # the nine pairs above, in the same order
for shop in new:
    written(f'| {shop}', f'| {words(min(here[shop]))} | {words(max(here[shop]))} |')
always = sum(min(found) >= .01 for found in here.values())
never = sum(max(found) < .01 for found in here.values())
written(f'In {always} of the {len(here)} shops', f'In {never} shops', f'other {len(here) - always - never} it depends')
pairs = sum(here.values(), [])
dearer, cheaper = sum(gap >= .01 for gap in pairs), sum(gap <= -.01 for gap in pairs)
written(f'{len(pairs)} price pairs', f'more in {dearer} of', f'same in {len(pairs) - dearer - cheaper}.', f'less in {cheaper}.')
top = {shop: max(found) for shop, found in here.items() if shop not in ('Polgraf', 'Alumina Argentina')}
light = [top.pop(shop) for shop in ('PoliStore', 'Mercado Techos', 'Deco Plas', 'AFL Techos', 'Glasseny', 'Curia', 'Bonpolyc', 'CAPTA', 'SeriCentro', 'Elea Serimarket', 'Mebac')]
written(f'In {sum(gap < .10 for gap in light)} of the {len(light)} shops', f'In the {len(top)} shops of boards and acrylic', f'{min(top.values()):.0%} to {max(top.values()):.0%}')
written(f'In {always} of the {len(here)} shops', f'In {never} it', f'in {len(here) - always - never} it depends', lines=README, name='README.md')

print('\nThe same abroad:')
abroad = gaps(ABROAD)
dear = [found for found in abroad.values() if min(found) >= .01]
written(f'{len(dear)} of the {len(abroad)} shops abroad', f'{min(map(min, dear)):.0%} to {max(map(max, dear)):.0%}')

# How often a sheet fills up, if each spot has the same chance of being taken whatever happens with the others.
assert 0.80 ** 4 < 0.5 < 0.85 ** 4 and 0.5 < 0.80 ** 3
print('\nHow often a sheet fills up, by the chance that each spot is taken:')
for spots in (3, 4, 6):
    print(f'  {spots} spots: {0.80 ** spots:.0%} at 80%, {0.85 ** spots:.0%} at 85%. Half of the sheets fill up from {0.5 ** (1 / spots):.0%}')
written('85%', f'{0.85 ** 4:.0%}', f'{0.80 ** 4:.0%}', f'{0.80 ** 6:.0%}', f'{0.80 ** 3:.0%}')

# What is left of the fee after 21% VAT and 5.61% turnover tax, whatever the material.
LEFT = 2 * FEE / 1.21 * (1 - 0.0561)
WAGE = 406_400
print(f'\nOf every 100,000 spent, NESTRA keeps {100_000 * LEFT:,.0f}. For {WAGE:,} a month: {WAGE / LEFT:,.0f} in purchases')
work = PASSES * CUT
kinds = {'10 melamine sheets': BOARD_FROM_10 * 10, 'shared melamine': BOARD + 4 * work, 'shared MDF 5.5 mm': 34_099 + 4 * work, 'shared acrylic': 213_750 + 6 * work}
print(f"  with MDF 5.5 mm alone: {-(-WAGE // (kinds['shared MDF 5.5 mm'] * LEFT)):.0f} shared sheets")
for name, spent in kinds.items():
    print(f'  {name}: charges {spent * 2 * FEE:,.0f}, keeps {spent * LEFT:,.0f}')
month = {'10 melamine sheets': 4, 'shared melamine': 12, 'shared MDF 5.5 mm': 15, 'shared acrylic': 4}
kept = sum(kinds[name] * many for name, many in month.items()) * LEFT
print(f'  for example {month}: keeps {kept:,.0f}')
assert kept >= WAGE
written('4 orders of 10 melamine sheets, 12 shared sheets of melamine, 15 of MDF and 4 of acrylic')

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
