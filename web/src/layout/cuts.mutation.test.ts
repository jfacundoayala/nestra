import { expect, test } from 'vitest'
import { money } from '../purchase/money'
import { fewest, passes, passPrice } from './cuts'
import { pack } from './pack'

function* seeded(seed: number) { let s = seed >>> 0; for (;;) { s = (s * 1664525 + 1013904223) >>> 0; yield s / 2 ** 32 } }
const SETS = (() => { const r = seeded(20261225); const next = () => r.next().value as number; const out: { w: number; h: number; count: number }[][] = []
  for (let i = 0; i < 60; i++) { const kinds = 1 + Math.floor(next() * 3); out.push(Array.from({ length: kinds }, () => ({ w: 40 + Math.floor(next() * 560), h: 40 + Math.floor(next() * 380), count: 1 + Math.floor(next() * 3) }))) }
  return out })()
/** Passes found today for 60 fixed sets: [fewest with turn, fewest without turn, plain pack without turn, order picked]. */
const KNOWN = [[9,9,9,"01"],[12,12,12,"012"],[5,5,5,"0"],[5,5,5,"0"],[6,6,6,"0"],[8,8,8,"01"],[11,11,11,"012"],[4,4,4,"0"],[11,11,13,"021"],[9,9,10,"10"],[8,8,8,"01"],[10,10,10,"01"],[10,10,10,"01"],[11,11,12,"10"],[10,10,10,"012"],[8,8,9,"10"],[8,8,8,"01"],[5,5,5,"0"],[4,4,4,"0"],[9,9,9,"01"],[11,11,11,"012"],[-1,-1,-1,""],[6,6,6,"0"],[5,5,5,"0"],[7,7,8,"10"],[10,10,10,"012"],[7,7,8,"10"],[6,6,6,"0"],[8,8,8,"01"],[9,9,9,"01"],[13,13,14,"210"],[4,4,4,"0"],[13,13,13,"012"],[9,9,9,"01"],[13,14,-1,"120"],[4,4,4,"0"],[5,5,5,"0"],[4,4,4,"0"],[9,9,9,"01"],[10,10,10,"01"],[5,5,5,"0"],[-1,-1,-1,""],[5,5,5,"0"],[6,6,6,"0"],[6,6,6,"01"],[13,13,15,"210"],[5,5,5,"0"],[10,10,10,"01"],[7,7,-1,"10"],[10,10,10,"012"],[8,8,8,"012"],[6,6,6,"0"],[9,9,9,"01"],[12,12,13,"210"],[5,5,5,"0"],[12,12,12,"012"],[12,12,-1,"201"],[7,7,7,"0"],[5,5,5,"0"],[6,6,6,"0"]] as const

test('the fewest passes and the order chosen stay the same for 60 fixed sets of pieces', () => {
  SETS.forEach((s, i) => {
    const a = fewest(s, true); const b = fewest(s, false); const p = pack(s, false)
    expect([a ? a.passes : -1, b ? b.passes : -1, p ? (passes(p) ?? -2) : -1, a ? a.pieces.map((x) => s.indexOf(x)).join('') : ''], 'set ' + i).toEqual(KNOWN[i])
  })
})

test('a lone piece needs one trim on each free side', () => {
  expect(passes([{ x: 10, y: 10, w: 100, h: 100, piece: 0 }])).toBe(4)
  expect(passes([{ x: 0, y: 0, w: 100, h: 100, piece: 0 }])).toBe(2)
  expect(passes([{ x: 0, y: 0, w: 1200, h: 800, piece: 0 }])).toBe(0)
  // one millimetre from the corner is already something to trim
  expect(passes([{ x: 1, y: 1, w: 100, h: 100, piece: 0 }])).toBe(4)
})

test('pieces at different heights are trimmed from the edge of their own part', () => {
  const placed = [{ x: 10, y: 10, w: 100, h: 100, piece: 0 }, { x: 120, y: 300, w: 100, h: 100, piece: 1 }]
  expect(passes(placed)).toBe(7)
})

test('a pass price is up to three digits and two decimals, and at most 100', () => {
  expect(passPrice('5')).toBe(money('5'))
  expect(passPrice('100')).toBe(money('100'))
  expect(passPrice('0.55')).toBe(money('0.55'))
  expect(passPrice('0.5')).toBe(money('0.5'))
  expect(passPrice('.5')).toBe(money('0.5'))
  expect(passPrice('.55')).toBe(money('0.55'))
  for (const bad of ['', '.', '1.', '0.555', '.555', '1000', '0100', '0050.5', '100.01', '1,5', '-1', 'abc']) expect(passPrice(bad), JSON.stringify(bad)).toBeUndefined()
})

test('pieces that touch with no gap between them are cut apart along that line', () => {
  expect(passes([{ x: 0, y: 0, w: 100, h: 100, piece: 0 }, { x: 100, y: 0, w: 100, h: 100, piece: 1 }, { x: 0, y: 100, w: 200, h: 100, piece: 2 }], { w: 300, h: 300 })).toBe(4)
})
