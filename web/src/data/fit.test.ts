import { expect, test } from 'vitest'
import { fits, GAP, SHEET, type Piece } from '../layout/pack'
import { EMILY, PIECES } from '../purchase/demo'
import { fitFor, fitOf, letterOf, spotOf } from './fit'
import { allOffers, type Offer } from './offers'
import { ROWS } from './shops'

const offer = (id: string) => allOffers([]).find((one) => one.id === id)!
const one = (w: number, h: number, count = 1): Piece[] => [{ w, h, count }]
const state = (pieces: Piece[], id: string, arrived?: number[]) => fitOf(pieces, offer(id), arrived)?.state

test('N3: the last spot takes a piece of its own size, straight, and exactly where the spot is', () => {
  const { x, y, w, h } = PIECES[EMILY]!
  expect(fitOf(one(460, 304), offer('last-spot'))).toEqual({ state: 'fits', placed: [{ x, y, w, h, piece: 0 }] })
  expect(state(one(200, 100), 'last-spot')).toBe('fits')
})

test('N3: a piece that only goes in the other way round says so', () => {
  expect(state(one(304, 460), 'last-spot')).toBe('turned')
  // The thirds of the MDF sheet are 386 × 780.
  expect(spotOf(offer('mdf-three'))!.spot).toMatchObject({ w: 386, h: 780 })
  expect(state(one(460, 304), 'mdf-three')).toBe('turned')
  // Two pieces that go in only when both are turned.
  expect(state(one(300, 200, 2), 'last-spot')).toBe('turned')
})

test('N3: what is proven not to go in is "no", and enough surface is not enough', () => {
  expect(state(one(461, 304), 'last-spot')).toBe('no')
  // 133 000 mm² in a spot of 139 840 mm², but longer than the spot.
  expect(700 * 190).toBeLessThan(460 * 304)
  expect(state(one(700, 190), 'last-spot')).toBe('no')
  // More surface than the spot has.
  expect(state(one(300, 250, 2), 'last-spot')).toBe('no')
  expect(state(PIECES.map(({ w, h }) => ({ w, h, count: 1 })), 'mdf-two')).toBe('no')
})

test('N3: when our search finds no layout and nothing proves there is none, it needs checking', () => {
  // Each one goes in and the surface is enough, yet our search places only one.
  expect(250 * 250 * 2).toBeLessThan(460 * 304)
  const found = fitOf(one(250, 250, 2), offer('last-spot'))
  expect(found).toEqual({ state: 'check' })
  // The same two go one over the other in a third of the sheet.
  expect(state(one(250, 250, 2), 'mdf-three')).toBe('fits')
})

test('N3: only a flat free place is looked at: not tiles, a group order, a full sheet or a spot already taken', () => {
  for (const id of ['tiles-four', 'tiles-three', 'tile-mural', 'theater-set']) expect(spotOf(offer(id)), id).toBeUndefined()
  expect(spotOf(offer('last-spot'), [], 'deposited')).toBeUndefined()
  expect(fitOf(one(100, 100), offer('last-spot'), [], 'deposited')).toBeUndefined()
  // Both open thirds taken: there is no place left.
  expect(spotOf(offer('mdf-three'), [1, 2])).toBeUndefined()
  // With one taken by the person, it is still their place.
  expect(spotOf(offer('mdf-three'), [1])!.spot).toEqual(ROWS.find(({ id }) => id === 'mdf-three')!.spots[1]!.parts[0])
  expect(fitOf([], offer('last-spot'))).toBeUndefined()
})

test('N3: an offcut is free up to its edges', () => {
  expect(fitOf(one(300, 200), offer('eucalyptus'))).toEqual({ state: 'fits', placed: [{ x: 0, y: 0, w: 300, h: 200, piece: 0 }] })
  expect(state(one(200, 300), 'eucalyptus')).toBe('turned')
  expect(state(one(301, 200), 'eucalyptus')).toBe('no')
  // Two pieces keep the space of the saw between them.
  expect(fitOf(one(145, 200, 2), offer('eucalyptus'))!.placed!.map(({ x }) => x)).toEqual([0, 145 + GAP])
  expect(state(one(146, 200, 2), 'eucalyptus')).toBe('check')
})

test('N3: every layout it gives is right by the rule of the contract, on every open sheet', () => {
  const sets: Piece[][] = [one(100, 100), one(300, 200), one(200, 300), one(150, 100, 4), [{ w: 250, h: 120, count: 2 }, { w: 90, h: 400, count: 1 }]]
  let seen = 0
  for (const each of allOffers([])) {
    const free = spotOf(each)
    if (!free || each.kind === 'offcut') continue
    // The open place itself is right on its sheet.
    expect(fits([...free.others, { ...free.spot, piece: 99 }], free.sheet), each.id).toBe(true)
    for (const pieces of sets) {
      const found = fitOf(pieces, each)!
      expect(!!found.placed, each.id).toBe(found.state === 'fits' || found.state === 'turned')
      if (!found.placed) continue
      seen++
      expect(fits([...free.others, ...found.placed], free.sheet), each.id).toBe(true)
      for (const { x, y, w, h } of found.placed) {
        expect(x >= free.spot.x && y >= free.spot.y && x + w <= free.spot.x + free.spot.w && y + h <= free.spot.y + free.spot.h, each.id).toBe(true)
      }
      // Straight means nothing was turned.
      if (found.state === 'fits') for (const { w, h, piece } of found.placed) expect([w, h]).toEqual([pieces[piece]!.w, pieces[piece]!.h])
    }
  }
  expect(seen).toBeGreaterThan(20)
  expect(spotOf(offer('last-spot'))!.sheet).toBe(SHEET)
})

test('N3: a plan from Cut is only looked at on its own material, with its spare piece', () => {
  const plan = { material: 'mdf', pieces: one(300, 200), turn: false }
  expect(fitFor(plan, offer('last-spot'))?.state).toBe('fits')
  expect(fitFor(plan, offer('eucalyptus'))).toBeUndefined()
  expect(fitFor({ ...plan, material: 'eucalyptus' }, offer('eucalyptus'))?.state).toBe('fits')
  // The spare one counts: with it there is no room left.
  const spare = { ...plan, spare: { w: 400, h: 300 } }
  expect(fitFor(spare, offer('last-spot'))?.state).toBe('no')
  expect([0, 1].map((piece) => letterOf(spare, piece))).toEqual(['A', 'R'])
  expect(letterOf(plan, 0)).toBe('A')
  const none: Offer = { ...offer('last-spot'), material: 'acrylic' }
  expect(fitFor(plan, none)).toBeUndefined()
})
