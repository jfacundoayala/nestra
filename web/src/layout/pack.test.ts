import { expect, test } from 'vitest'
import { PIECES } from '../purchase/demo'
import { coverage, fits, pack } from './pack'

const DEMO = [{ w: 690, h: 760, count: 1 }, { w: 460, h: 456, count: 1 }, { w: 460, h: 304, count: 1 }]

test('the three pieces of the demo fit and cover 91 % of the sheet', () => {
  expect(pack(DEMO, false)).toEqual(PIECES)
  expect(coverage(PIECES).toFixed(2)).toBe('91.04')
})
test('two pieces on top of each other do not fit', () => {
  const [a, b, c] = PIECES
  expect(fits([a!, b!, { ...c!, y: c!.y - 1 }])).toBe(false)
  expect(fits([a!, { ...b!, x: 741 }])).toBe(false)
})
test('a piece can fit only when turned', () => {
  const tall = [{ w: 700, h: 1100, count: 1 }]
  expect(pack(tall, false)).toBeNull()
  expect(pack(tall, true)).toHaveLength(1)
})
test('sizes that make no sense are refused', () => {
  for (const bad of [{ w: 0, h: 5, count: 1 }, { w: 5, h: 1.5, count: 1 }, { w: 5, h: 5, count: 11 }])
    expect(pack([bad], true)).toBeNull()
})
