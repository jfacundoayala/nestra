import { expect, test } from 'vitest'
import { PIECES } from '../purchase/demo'
import { money, show } from '../purchase/money'
import { fewest, orders, PASS_EXAMPLE, passCost, passes, passPrice } from './cuts'
import { fits, GAP, pack, problemOf, SHEET, type Piece, type Placed } from './pack'

const at = (x: number, y: number, w: number, h: number, piece = 0): Placed => ({ x, y, w, h, piece })

test('N4: the plan of the demo takes 7 passes', () => {
  // Four sides, one between A and the other two, one under A and one between B and C.
  expect(passes(PIECES, SHEET)).toBe(7)
})

test('N4: what is left on each side of a piece comes off with one pass', () => {
  expect(passes([at(10, 10, 1180, 780)], SHEET)).toBe(4)
  expect(passes([at(0, 0, 1200, 800)], SHEET)).toBe(0)
  expect(passes([at(0, 0, 1200, 500)], SHEET)).toBe(1)
  expect(passes([], SHEET)).toBe(0)
})

test('N4: two pieces side by side take one pass more than the four sides', () => {
  const pair = [at(10, 10, 585, 780), at(605, 10, 585, 780, 1)]
  expect(fits(pair, SHEET)).toBe(true)
  expect(passes(pair, SHEET)).toBe(5)
  // The same two one over the other, on a sheet turned.
  expect(passes([at(10, 10, 780, 585), at(10, 605, 780, 585, 1)], { w: 800, h: 1200 })).toBe(5)
})

test('N4: more room than the saw needs costs one more pass', () => {
  const pair = (x: number) => [at(10, 10, 500, 780), at(x, 10, 500, 780, 1)]
  expect(passes(pair(510 + GAP), SHEET)).toBe(5)
  expect(passes(pair(510 + GAP + 1), SHEET)).toBe(passes(pair(510 + GAP), SHEET)! + 1)
})

test('N4: a plan no straight cut can start is not counted', () => {
  const sheet = { w: 320, h: 320 }
  const wheel = [at(10, 10, 200, 90), at(220, 10, 90, 200, 1), at(110, 220, 200, 90, 2), at(10, 110, 90, 200, 3)]
  expect(fits(wheel, sheet)).toBe(true)
  expect(passes(wheel, sheet)).toBeNull()
  // The same wheel next to a piece that can be cut off: the part that cannot be counted hides nothing.
  expect(passes([...wheel, at(320, 10, 100, 300, 4)], { w: 430, h: 320 })).toBeNull()
})

test('N4: the contract takes a pinwheel on the sheet of the demo, and straight cuts cannot make it', () => {
  // Four pieces turn around a fifth. Every line across the sheet goes through one of them.
  const pinwheel = [at(10, 10, 390, 190), at(410, 10, 200, 390, 1), at(220, 410, 390, 200, 2), at(10, 220, 200, 390, 3), at(220, 210, 180, 190, 4)]
  expect(problemOf(pinwheel)).toBeUndefined()
  expect(passes(pinwheel)).toBeNull()
  // Without one of the arms there is a line to start with.
  for (const arm of [0, 1, 2, 3]) expect(passes(pinwheel.filter((_, i) => i !== arm))).not.toBeNull()
})

test('N4: the smaller of the two directions is the one counted', () => {
  // Four equal pieces in a square: a cross, with the four sides.
  const square = [at(10, 10, 100, 100), at(120, 10, 100, 100, 1), at(10, 120, 100, 100, 2), at(120, 120, 100, 100, 3)]
  expect(passes(square, { w: 230, h: 230 })).toBe(4 + 1 + 2)
})

const SOME: Piece[] = [{ w: 300, h: 200, count: 2 }, { w: 690, h: 760, count: 1 }, { w: 150, h: 500, count: 3 }, { w: 460, h: 100, count: 1 }]
const sorted = (pieces: Piece[]) => pieces.map((p) => JSON.stringify(p)).sort()

test('N4: the other orders have the same pieces', () => {
  const all = orders(SOME)
  expect(all).toHaveLength(5)
  expect(all[0]).toEqual(SOME)
  for (const order of all) expect(sorted(order)).toEqual(sorted(SOME))
  expect(SOME[0]).toEqual({ w: 300, h: 200, count: 2 })
})

test('N4: the order with the fewest passes fits and never takes more than the one entered', () => {
  const sheet = { w: 1830, h: 2600 }
  for (const turn of [false, true]) {
    for (const pieces of [SOME, [...SOME].reverse(), PIECES.map(({ w, h }) => ({ w, h, count: 1 }))]) {
      const found = fewest(pieces, turn, sheet)!
      const entered = passes(pack(pieces, turn, sheet)!, sheet)
      expect(fits(found.placed, sheet)).toBe(true)
      expect(sorted(found.pieces)).toEqual(sorted(pieces))
      expect(found.passes).toBe(passes(found.placed, sheet))
      if (entered !== null) expect(found.passes).toBeLessThanOrEqual(entered)
      // Taking the order found leaves nothing better to offer.
      expect(fewest(found.pieces, turn, sheet)?.passes).toBe(found.passes)
    }
  }
  // An order that takes fewer passes than the one entered is the one found.
  const more = [{ w: 300, h: 100, count: 1 }, { w: 300, h: 500, count: 1 }, { w: 700, h: 100, count: 1 }]
  expect(passes(pack(more, false, SHEET)!, SHEET)).toBe(8)
  expect(fewest(more, false, SHEET)).toMatchObject({ passes: 7, pieces: [more[1], more[2], more[0]] })
  // The entered order can give a plan that cannot be counted while another one can. And sometimes none can.
  const wheel = [{ w: 400, h: 300, count: 1 }, { w: 400, h: 200, count: 1 }, { w: 400, h: 600, count: 1 }, { w: 400, h: 500, count: 1 }]
  expect(passes(pack(wheel, true, SHEET)!, SHEET)).toBeNull()
  expect(fewest(wheel, true, SHEET)?.passes).toBe(8)
  expect(fewest(fewest(wheel, true, SHEET)!.pieces, true, SHEET)?.passes).toBe(8)
  const stuck = [{ w: 200, h: 700, count: 1 }, { w: 200, h: 400, count: 1 }, { w: 700, h: 300, count: 1 }, { w: 500, h: 100, count: 1 }, { w: 400, h: 400, count: 1 }]
  expect(passes(pack(stuck, false, SHEET)!, SHEET)).toBeNull()
  expect(fewest(stuck, false, SHEET)).toBeUndefined()
  // Nothing to offer when no order fits.
  expect(fewest([{ w: 1300, h: 900, count: 1 }], true, SHEET)).toBeUndefined()
  // With one order as good as another, the one entered stays.
  const demo = PIECES.map(({ w, h }) => ({ w, h, count: 1 }))
  expect(fewest(demo, false, SHEET)).toEqual({ pieces: demo, placed: PIECES, passes: 7 })
})

test('N4: the cost is the passes at the price typed, with the service included', () => {
  expect(show(passCost(passPrice(PASS_EXAMPLE)!, 7), ',')).toBe('3,64')
  expect(show(passCost(money('1'), 7), ',')).toBe('7,28')
  expect(passCost(money('1'), 0)).toBe(0n)
  expect(passPrice('0')).toBe(0n)
  expect(passPrice('100')).toBe(money('100'))
  // A number field keeps ".5" as typed.
  expect(passPrice('.5')).toBe(money('0.50'))
  for (const bad of ['', '-1', 'abc', '1e2', '0.505', '100.01', '1000', '.', '.505', '5.']) expect(passPrice(bad)).toBeUndefined()
  // What the workshop charges once is added before the service, and only once.
  expect(show(passCost(money('1'), 7, money('3')), ',')).toBe('10,40')
  expect(passCost(money('1'), 7, 0n)).toBe(passCost(money('1'), 7))
})
