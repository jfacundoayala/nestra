import { expect, test } from 'vitest'
import { SAVINGS } from './savings'

// The same figures are checked against the shops' prices by scripts/prices.py.
test('the home page shows the published prices of each case', () => {
  expect(SAVINGS.map(({ id, people, alone, nestra, grouped }) => [id, people, alone, nestra, grouped])).toEqual([
    ['melamine', 4, 36_278, 29_534, 27_016],
    ['mdf-5', 4, 22_423, 13_221, undefined],
    ['mdf-18', 4, 33_292, 27_462, undefined],
    ['acrylic', 6, 49_500, 32_026, undefined],
  ])
})

test('grouped is cheaper than the shared sheet, which is cheaper than alone', () => {
  for (const { alone, nestra, grouped } of SAVINGS) {
    expect(nestra).toBeLessThan(alone)
    if (grouped !== undefined) expect(grouped).toBeLessThan(nestra)
  }
})
