import { expect, test } from 'vitest'
import { EMILY_DEAL } from '../purchase/demo'
import { money } from '../purchase/money'
import { options, TRIP_MAX, tripOf } from './compare'
import { allOffers } from './offers'
import { costOf, mineOf, openSpots, SHOPS } from './shops'

test('N5: the trip is nothing, a sum with up to two decimals, or wrong', () => {
  expect(tripOf('')).toBeUndefined()
  expect(tripOf('12')).toBe(money('12'))
  expect(tripOf('12.5')).toBe(money('12.50'))
  expect(tripOf('0')).toBe(0n)
  // A number field keeps ".5" as typed.
  expect(tripOf('.5')).toBe(money('0.50'))
  expect(tripOf('.05')).toBe(money('0.05'))
  expect(tripOf(String(TRIP_MAX))).toBe(money('1000'))
  for (const wrong of ['12.345', '-1', 'abc', '1001', '1000.01', '1e2', ' 5', '5.', '.', '.505']) expect(tripOf(wrong), wrong).toBe('bad')
})

test('N5: one option for each open sheet and the last spot, with the price of the page and in the order of Explore', () => {
  const found = options([], {}, 'none')
  const offers = allOffers([]).filter((offer) => offer.shop && offer.kind !== 'group')
  expect(found.map(({ offer }) => offer.id)).toEqual(offers.map(({ id }) => id))
  expect(found.length).toBeGreaterThan(10)
  for (const { offer, cost, missing, shop } of found) {
    expect(shop, offer.id).toBe(SHOPS.find(({ id }) => id === offer.shop))
    if (offer.row) {
      expect(cost, offer.id).toBe(costOf(offer.row, mineOf(offer.row)))
      expect(missing, offer.id).toBe(openSpots(offer.row).length)
    } else {
      expect(offer.kind).toBe('spot')
      expect(cost).toBe(EMILY_DEAL.cost)
      expect(missing).toBe(1)
    }
  }
})

test('N5: a person who takes a spot is one less to wait for, and the last spot taken needs nobody', () => {
  const missing = (id: string, taken = {}, step: 'none' | 'deposited' = 'none') => options([], taken, step).find(({ offer }) => offer.id === id)!.missing
  expect(missing('mdf-three')).toBe(2)
  expect(missing('mdf-three', { 'mdf-three': [1] })).toBe(1)
  expect(missing('mdf-two', { 'mdf-three': [1] })).toBe(1)
  expect(missing('last-spot')).toBe(1)
  expect(missing('last-spot', {}, 'deposited')).toBe(0)
})

test('N5: what a person posted is not a shop offer, and no option is marked as better than another', () => {
  const posts = [{ id: 'mine', material: 'mdf', w: 300, h: 200, sale: true, price: '5', place: 'home' }]
  expect(options(posts, {}, 'none')).toEqual(options([], {}, 'none'))
  for (const option of options([], {}, 'none')) expect(Object.keys(option).sort()).toEqual(['cost', 'missing', 'offer', 'shop'])
})
