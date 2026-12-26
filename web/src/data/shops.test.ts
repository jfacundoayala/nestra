import { GROUPS } from './groups'
import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { fits } from '../layout/pack'
import { allOffers, calledBy, listed, MATERIALS, openByMaterial, sampleOf, type Offer } from './offers'
import { FORMATS } from './sheets'
import { plain } from './wish'
import { aloneOf, costOf, cutsNear, drawnOf, lessOf, mineOf, missingOf, NEAR, openSpots, peopleOf, pieceIn, placedOf, ROWS, savedSpots, SHOPS, usedOf, type Shop } from './shops'

test('A22: every part is inside its sheet, with room for the saw, and none is on another', () => {
  for (const row of ROWS) expect(fits(placedOf(row), row.sheet), row.id).toBe(true)
})

test('A22: what the people pay covers the sheet and the cutting, no more and no less than the fee', () => {
  for (const row of ROWS) {
    const paid = row.spots.reduce((sum, _, i) => sum + costOf(row, i), 0n)
    const due = ((row.price + row.cut * BigInt(row.spots.length)) * 104n) / 100n
    expect(paid - due, row.id).toBeGreaterThanOrEqual(0n)
    expect(paid - due, row.id).toBeLessThan(10n) // only the rounding
  }
})

test('A22: whoever takes the open spot pays less than for the whole sheet, and we say how much', () => {
  for (const row of ROWS) {
    const mine = mineOf(row)
    expect(lessOf(row, mine), row.id).toBeGreaterThan(30)
    expect(costOf(row, mine) < aloneOf(row)).toBe(true)
    expect(usedOf(row), row.id).toBeGreaterThan(90)
  }
})

test('every shop has open sheets, of 2, 3 or 4 people, with somebody waiting and a material we know', () => {
  for (const shop of SHOPS) expect(allOffers([]).some((offer) => offer.shop === shop.id), shop.id).toBe(true)
  for (const row of ROWS) {
    expect(SHOPS.some(({ id }) => id === row.shop) && MATERIALS.some(({ id }) => id === row.material), row.id).toBe(true)
    expect([2, 3, 4]).toContain(row.spots.length)
    expect(openSpots(row).length, row.id).toBeGreaterThan(0)
    expect(openSpots(row).length, row.id).toBeLessThan(row.spots.length)
    // The first sheet a shop shows is one for 4 people, if it has one.
    if (row.spots.length === 4) expect(ROWS.find((one) => one.shop === row.shop)!.spots.length, row.shop).toBe(4)
    // The open spots of one sheet measure the same, so it does not matter which one is yours.
    expect(new Set(openSpots(row).map((spot) => JSON.stringify(pieceIn(row, spot)))).size, row.id).toBe(1)
  }
})

test('the aluminium and the PVC of the shops are the sheets Cut offers, lying down, and priced between cardboard and acrylic', () => {
  const perM2 = (id: string) => { const { price, sheet } = ROWS.find((row) => row.id === id)!; return Number(price) / 1e7 / ((sheet.w * sheet.h) / 1e6) }
  for (const material of ['aluminium', 'pvc']) {
    const { size } = FORMATS.find(({ id }) => id === material)!
    const rows = ROWS.filter((row) => row.material === material)
    expect(rows).toHaveLength(2)
    for (const { sheet } of rows) expect(sheet).toEqual({ w: size.h, h: size.w })
  }
  expect(perM2('card-four')).toBeLessThan(perM2('pvc-four'))
  expect(perM2('pvc-four')).toBeLessThan(perM2('aluminium-four'))
  expect(perM2('aluminium-four')).toBeLessThan(perM2('acrylic-four'))
  expect(SHOPS.filter(({ id }) => ['papel-y-punto', 'obra-seca'].includes(id)).map(({ sells }) => sells)).toEqual([['Cartón y PVC para maquetas', 'Cardboard and PVC for models'], ['Placas para obra y chapa de aluminio', 'Boards for building and aluminium sheet']])
})

test('the first to arrive is you, and the next ones have a name', () => {
  const row = ROWS.find(({ id }) => id === 'mdf-three')!
  expect(peopleOf(row, [1, 2])).toEqual([{ who: 'Olivia', you: false }, { who: undefined, you: true }, { who: 'Amy', you: false }])
  expect(openSpots(row, [1, 2])).toEqual([])
  expect(mineOf(row, [1, 2])).toBe(1)
})

test('A22: a spot saved wrong is forgotten and the rest stays', () => {
  for (const broken of [undefined, null, 'x', [], { gone: [0] }, { 'mdf-three': 'x' }, { 'mdf-three': [0] }, { 'mdf-three': [9] }, { 'mdf-three': [1, 1] }]) expect(savedSpots(broken)).toEqual({})
  expect(savedSpots({ 'mdf-three': [2, 1], 'mdf-two': [7] })).toEqual({ 'mdf-three': [2, 1] })
})

test('N6: every shop says where its cutting is done and how far it is, and one that charges for cutting has where to cut', () => {
  for (const shop of SHOPS) {
    expect(['same', 'near', 'none'], shop.id).toContain(shop.cut.where)
    if (shop.cut.where === 'near') expect(shop.cut.metres, shop.id).toBeGreaterThan(0)
    expect(shop.km, shop.id).toBeGreaterThan(0)
    expect(cutsNear(shop), shop.id).toBe(true)
  }
  for (const row of ROWS) {
    if (row.cut > 0n) expect(SHOPS.find(({ id }) => id === row.shop)!.cut.where, row.id).not.toBe('none')
  }
})

test('N6: an offer whose cutting is far from its shop is not listed, and the ones close by and from people are', () => {
  const shop = (id: string, cut: Shop['cut']): Shop => ({ id, name: id, sells: ['', ''], cut, km: 1 })
  const shops = [shop('far', { where: 'near', metres: NEAR + 1 }), shop('edge', { where: 'near', metres: NEAR }), shop('same', { where: 'same' }), shop('none', { where: 'none' })]
  const offer = (id: string, from?: string): Offer => ({ id, kind: 'offcut', material: 'mdf', size: { w: 300, h: 200 }, tag: 'forSale', shop: from })
  const all = [offer('a', 'far'), offer('b', 'edge'), offer('c', 'same'), offer('d', 'none'), offer('e'), offer('f', 'unknown')]
  expect(listed(all, shops).map(({ id }) => id)).toEqual(['b', 'c', 'd', 'e'])
  // None of the example shops is far, so everything we had is still there.
  expect(allOffers([])).toHaveLength(6 + GROUPS.length + ROWS.length)
  expect(listed(allOffers([]))).toEqual(allOffers([]))
})

test('every material has the picture of its sample', () => {
  for (const { id } of MATERIALS) expect(existsSync(`public${sampleOf(id)}`), id).toBe(true)
})

test('a material is found by its names in both languages and by the other ones people use', () => {
  for (const [material, names] of [['aluminium', ['aluminio', 'chapa', 'aluminium', 'aluminum']], ['pvc', ['pvc', 'espumado', 'foamed', 'foamex', 'sintra', 'foamboard']], ['marble', ['marmol', 'marble']]] as const)
    for (const name of names) expect(MATERIALS.map(({ id }) => id).filter((id) => plain(calledBy(id)).includes(name)), name).toEqual([material])
  expect(plain(calledBy('pvc'))).toMatch(/foam.*board/)
})

test('what a person posts is drawn as the material it is, and not always as wood', () => {
  const posts = MATERIALS.map(({ id }) => ({ id, material: id, w: 300, h: 200, sale: false, price: '1', place: 'x' }))
  for (const { id } of MATERIALS) expect(allOffers(posts).find((offer) => offer.id === id && offer.ownPlace)!.material).toBe(id)
})

test('Explore counts what is open of each material: its orders and how many of their spots are taken', () => {
  const open = openByMaterial({}, true)
  expect(open.map(({ material, orders, taken, spots }) => `${material} ${orders} ${taken}/${spots}`)).toEqual([
    'mdf 3 4/8', 'plywood 2 4/6', 'melamine 2 4/7', 'eucalyptus 2 5/7', 'fibercement 2 4/6', 'osb 1 1/3', 'aluminium 2 3/6', 'ceramic 2 4/7', 'marble 2 4/6', 'granite 1 2/3',
    'acrylic 2 3/6', 'glass 2 4/6', 'greyboard 1 3/4', 'pvc 2 4/7',
    'denim 2 4/6', 'fauxleather 1 2/4', 'tarp 2 4/7', 'leather 2 4/6',
  ])
  // Every sheet of the shops is counted once, and the one on Stellar with them.
  expect(open.reduce((sum, { orders }) => sum + orders, 0)).toBe(ROWS.length + 1)
  // With the last spot taken that order is full, so it is not open any more.
  expect(openByMaterial({}, false).find(({ material }) => material === 'mdf')).toEqual({ material: 'mdf', orders: 2, taken: 2, spots: 5 })
  // A spot taken in this browser counts, and a sheet that filled up leaves the count.
  expect(openByMaterial({ 'mdf-two': [1] }, false).find(({ material }) => material === 'mdf')).toEqual({ material: 'mdf', orders: 1, taken: 1, spots: 3 })
  expect(openByMaterial({ 'card-four': [3] }, true).some(({ material }) => material === 'greyboard')).toBe(false)
})

test('each person still missing on a sheet has a colour of their own, and it stays while others arrive', () => {
  for (const row of ROWS) {
    const open = openSpots(row)
    // 0, 1, 2… in the order of the open places. styles.css has four colours for them (open-0 to open-3).
    expect(open.map((spot) => missingOf(row, spot)), row.id).toEqual(open.map((_, n) => n))
    expect(open.length, row.id).toBeLessThanOrEqual(4)
    // Somebody takes the first one: the others keep the colour they had.
    expect(openSpots(row, [open[0]!]).map((spot) => missingOf(row, spot)), row.id).toEqual(open.slice(1).map((_, n) => n + 1))
  }
})

test('nobody shares a colour with somebody else on the same sheet', () => {
  // Who joined has the colour of their place on the sheet, and there are six (color-0 to color-5).
  for (const row of ROWS) expect(row.spots.length, row.id).toBeLessThanOrEqual(6)
})

test('an open place is one block, also when it is several tiles', () => {
  for (const row of ROWS) {
    expect(drawnOf(row).map(({ piece }) => piece), row.id).toEqual(row.spots.map((_, spot) => spot))
    expect(fits(drawnOf(row), row.sheet), row.id).toBe(true)
  }
})
