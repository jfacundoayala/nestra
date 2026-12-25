import { expect, test } from 'vitest'
import { coverage, fits, GAP, pack, problemOf, type Placed } from './pack'

const at = (x: number, y: number, w = 100, h = 100, piece = 0): Placed => ({ x, y, w, h, piece })

test('two pieces exactly one gap apart fit, one millimetre closer they do not, in every direction', () => {
  // side by side, either order
  expect(fits([at(10, 10), at(110 + GAP, 10)])).toBe(true)
  expect(fits([at(110 + GAP, 10), at(10, 10)])).toBe(true)
  expect(problemOf([at(10, 10), at(110 + GAP - 1, 10)])).toBe('overlap')
  expect(problemOf([at(110 + GAP - 1, 10), at(10, 10)])).toBe('overlap')
  // one over the other, either order
  expect(fits([at(10, 10), at(10, 110 + GAP)])).toBe(true)
  expect(fits([at(10, 110 + GAP), at(10, 10)])).toBe(true)
  expect(problemOf([at(10, 10), at(10, 110 + GAP - 1)])).toBe('overlap')
  expect(problemOf([at(10, 110 + GAP - 1), at(10, 10)])).toBe('overlap')
})

test('pieces closer than the gap but not on top of each other still count as overlap', () => {
  expect(problemOf([at(10, 10), at(111, 10)])).toBe('overlap')
  expect(problemOf([at(111, 10), at(10, 10)])).toBe('overlap')
  expect(problemOf([at(10, 10), at(10, 111)])).toBe('overlap')
  expect(problemOf([at(10, 111), at(10, 10)])).toBe('overlap')
})

test('up to ten copies of a piece are accepted, eleven are refused', () => {
  expect(pack([{ w: 50, h: 50, count: 10 }], false)).toHaveLength(10)
  expect(pack([{ w: 50, h: 50, count: 11 }], false)).toBeNull()
})

test('one wrong piece among good ones refuses the whole plan', () => {
  expect(pack([{ w: 50, h: 50, count: 1 }, { w: 0, h: 50, count: 1 }], false)).toBeNull()
  expect(pack([{ w: 50, h: 50, count: 1 }, { w: 50.5, h: 50, count: 1 }], false)).toBeNull()
})

test('coverage starts from nothing and is exact', () => {
  expect(coverage([])).toBe(0)
  expect(coverage([{ w: 600, h: 400 }])).toBe(25)
})
