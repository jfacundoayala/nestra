import { expect, test } from 'vitest'
import { PIECES } from '../purchase/demo'
import { passes } from './cuts'
import { around, asOne, coverage, fits, pack, problemOf } from './pack'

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
test('a piece with a side of zero, or more than 40 pieces, is refused the same way as the contract', () => {
  expect(problemOf([{ x: 10, y: 10, w: 0, h: 200, piece: 0 }])).toBe('mismatch')
  expect(problemOf([{ x: 10, y: 10, w: 200, h: 0, piece: 0 }])).toBe('mismatch')
  expect(problemOf(Array.from({ length: 41 }, (_, piece) => ({ x: 10, y: 10, w: 20, h: 20, piece })))).toBe('mismatch')
  expect(problemOf([])).toBe('mismatch')
})
test('the five-piece pinwheel fits the sheet and cannot be cut with straight side-to-side passes', () => {
  const pinwheel = [
    { x: 10, y: 10, w: 390, h: 190, piece: 0 },
    { x: 410, y: 10, w: 200, h: 390, piece: 1 },
    { x: 220, y: 410, w: 390, h: 200, piece: 2 },
    { x: 10, y: 220, w: 200, h: 390, piece: 3 },
    { x: 220, y: 210, w: 180, h: 190, piece: 4 },
  ]
  expect(problemOf(pinwheel, { w: 1200, h: 800 })).toBeUndefined()
  expect(passes(pinwheel, { w: 1200, h: 800 })).toBeNull()
})
test('the pieces of one person are drawn as one place when they fill it', () => {
  const [a, b, c] = PIECES
  // The two on the right of the demo are one above the other.
  const place = asOne([b!, c!], [a!])
  expect(place).toEqual([{ ...around([b!, c!]), piece: b!.piece }])
  expect(place[0]).toMatchObject({ w: 460, h: 770 })
  expect(fits([a!, ...place])).toBe(true)
  expect(asOne([a!], [b!, c!])).toEqual([a])
})
test('they stay apart, and in one colour, when they do not fill that place or somebody else is in the middle', () => {
  const at = (x: number, y: number, piece: number, w = 300, h = 300) => ({ x, y, w, h, piece })
  // In a corner each: half of the rectangle around them is not theirs.
  expect(asOne([at(10, 10, 0), at(320, 320, 2)], [])).toEqual([at(10, 10, 0), at(320, 320, 0)])
  // They almost touch, with a strip of somebody else between them.
  const near = [at(10, 10, 0), at(340, 10, 2)]
  expect(asOne(near, [])).toHaveLength(1)
  expect(asOne(near, [at(320, 10, 1, 10)])).toEqual([at(10, 10, 0), at(340, 10, 0)])
})
