import { expect, test } from 'vitest'
import { fits } from '../layout/pack'
import { allOffers, listed, MATERIALS, type Offer } from './offers'
import { aloneOf, costOf, cutsNear, lessOf, mineOf, NEAR, openSpots, PAINT, peopleOf, pieceIn, placedOf, ROWS, savedSpots, SHOPS, usedOf, type Shop } from './shops'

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
    expect(SHOPS.some(({ id }) => id === row.shop) && (row.material === PAINT || MATERIALS.some(({ id }) => id === row.material)), row.id).toBe(true)
    expect([2, 3, 4]).toContain(row.spots.length)
    expect(openSpots(row).length, row.id).toBeGreaterThan(0)
    expect(openSpots(row).length, row.id).toBeLessThan(row.spots.length)
    // The first sheet a shop shows is one for 4 people, if it has one.
    if (row.spots.length === 4) expect(ROWS.find((one) => one.shop === row.shop)!.spots.length, row.shop).toBe(4)
    // The open spots of one sheet measure the same, so it does not matter which one is yours.
    expect(new Set(openSpots(row).map((spot) => JSON.stringify(pieceIn(row, spot)))).size, row.id).toBe(1)
  }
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
    if (row.cut > 0n && !row.litres) expect(SHOPS.find(({ id }) => id === row.shop)!.cut.where, row.id).not.toBe('none')
  }
})

test('N6: an offer whose cutting is far from its shop is not listed, and the ones close by and from people are', () => {
  const shop = (id: string, cut: Shop['cut']): Shop => ({ id, name: id, sells: ['', ''], cut, km: 1 })
  const shops = [shop('far', { where: 'near', metres: NEAR + 1 }), shop('edge', { where: 'near', metres: NEAR }), shop('same', { where: 'same' }), shop('none', { where: 'none' })]
  const offer = (id: string, from?: string): Offer => ({ id, kind: 'offcut', look: 'wood', material: 'mdf', tag: 'forSale', shop: from })
  const all = [offer('a', 'far'), offer('b', 'edge'), offer('c', 'same'), offer('d', 'none'), offer('e'), offer('f', 'unknown')]
  expect(listed(all, shops).map(({ id }) => id)).toEqual(['b', 'c', 'd', 'e'])
  // None of the example shops is far, so everything we had is still there.
  expect(allOffers([])).toHaveLength(5 + ROWS.length)
  expect(listed(allOffers([]))).toEqual(allOffers([]))
})
