import { expect, test } from 'vitest'
import { cutsOf } from './limit'

const orders = (...limits: bigint[]) => limits.map((limit) => ({ limit }))

test('G19: each purchase of this permission is one piece of its real size', () => {
  expect(cutsOf(50n, orders(50n))).toEqual([{ start: 0n, size: 50n, color: 0 }])
  expect(cutsOf(45n, orders(20n, 25n))).toEqual([{ start: 0n, size: 25n, color: 0 }, { start: 25n, size: 20n, color: 1 }])
})

test('G19: what an earlier permission bought is not cut from the new one, and nothing spent is missing', () => {
  expect(cutsOf(20n, orders(20n, 20n))).toEqual([{ start: 0n, size: 20n, color: 1 }])
  expect(cutsOf(0n, orders(20n))).toEqual([])
  expect(cutsOf(50n, orders(20n, 20n)).map((cut) => cut.size)).toEqual([10n, 20n, 20n])
})
