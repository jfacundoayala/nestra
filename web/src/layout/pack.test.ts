import { expect, test } from 'vitest'
import { PIECES } from '../purchase/demo'
import { around, asOne, coverage, fits, pack } from './pack'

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
