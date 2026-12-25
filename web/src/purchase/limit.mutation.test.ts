import { expect, test } from 'vitest'
import { colorOf, cutsOf } from './limit'

test('colours turn every three orders, the newest first', () => {
  expect([0, 1, 2, 3, 4].map((i) => colorOf([1, 2, 3, 4, 5], i))).toEqual([1, 0, 2, 1, 0])
})

test('an order that spent nothing draws nothing, one that spent one unit does', () => {
  expect(cutsOf(5n, [{ limit: 0n }, { limit: 5n }])).toEqual([{ start: 0n, size: 5n, color: 0 }])
  expect(cutsOf(1n, [{ limit: 1n }])).toEqual([{ start: 0n, size: 1n, color: 0 }])
})

test('what older orders spent is one piece at the start, with the colour after the oldest', () => {
  expect(cutsOf(1n, [])).toEqual([{ start: 0n, size: 1n, color: 0 }])
  expect(cutsOf(7n, [{ limit: 3n }, { limit: 2n }])).toEqual([{ start: 0n, size: 2n, color: 2 }, { start: 2n, size: 2n, color: 0 }, { start: 4n, size: 3n, color: 1 }])
})
