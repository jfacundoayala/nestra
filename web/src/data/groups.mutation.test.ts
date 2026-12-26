import { expect, test } from 'vitest'
import { ENOUGH, GROUPS } from './groups'
import { ROWS } from './shops'

test('from 10 units each one costs exactly 10 % less than one alone', () => {
  expect(ENOUGH).toBe(10)
  for (const group of GROUPS) {
    expect(group.tiers).toHaveLength(1)
    expect(group.tiers[0]!.minUnits).toBe(10)
    // Integer money: 90 % of the price, rounded down, never more.
    const price = group.tiers[0]!.price
    expect(price * 10n <= group.alone * 9n).toBe(true)
    expect((price + 1n) * 10n > group.alone * 9n).toBe(true)
  }
})

test('a box counts every tile of every spot', () => {
  for (const group of GROUPS) {
    const row = ROWS.find(({ material }) => material === group.material)!
    if (!row.box) { expect(group.tiles).toBeUndefined(); continue }
    expect(group.tiles).toBe(row.spots.flatMap(({ parts }) => parts).length)
  }
})

test('the made-up groups keep the units they already ordered', () => {
  expect(Object.fromEntries(GROUPS.map(({ id, joined }) => [id, joined]))).toEqual({
    'tile-mural': 7, 'theater-set': 8, 'design-fair': 9, trophies: 6, 'street-fair': 8, 'city-block': 9, 'house-numbers': 7,
    'plant-boxes': 8, 'photo-show': 6, 'shared-store': 9, 'photo-backdrop': 7, 'pottery-wall': 8,
    'class-bags': 7, 'book-fair': 9, 'bike-bags': 6, 'craft-fair': 8,
  })
})
