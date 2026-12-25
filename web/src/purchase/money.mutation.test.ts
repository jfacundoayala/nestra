import { expect, test } from 'vitest'
import { money, show } from './money'

test('more than seven decimals are cut, not rounded', () => {
  expect(money('1.23456789')).toBe(12_345_678n)
  expect(money('0.00000019')).toBe(1n)
})

test('half a cent rounds up, a little less rounds down', () => {
  expect(show(50_000n, '.')).toBe('0.01')
  expect(show(49_999n, '.')).toBe('0.00')
  expect(show(49_800n, ',')).toBe('0,00')
  expect(show(149_999n, '.')).toBe('0.01')
  expect(show(150_000n, '.')).toBe('0.02')
})
