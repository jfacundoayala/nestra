import { expect, test } from 'vitest'
import { EMILY, EMILY_DEAL, EMILY_REFUND, snapshot } from './demo'
import { money, show, withFee } from './money'
import { unitPrice } from './prices'

/** Same numbers as the_last_place_completes_the_sheet_and_lowers_everyones_price in the contract. */
test('A1: Emily takes the last spot and the price drops for everyone', () => {
  const [before, after] = [snapshot(false), snapshot(true)]
  expect([before.units, after.units]).toEqual([4, 5])
  expect(before.orders.map((o) => o.deal.cost)).toEqual([money('87.36'), money('87.36')])
  expect(after.orders.map((o) => o.deal.cost)).toEqual([money('81.12'), money('81.12')])
  expect(after.seats.map((s) => s.deal.cost)).toEqual([money('44.928'), money('21.5072'), money('14.6848')])
  expect(EMILY_REFUND).toBe(money('5.3152'))
})
test('A2: what each one receives adds up to what the buyers pay', () => {
  const { orders, seats } = snapshot(true)
  const deals = [...orders, ...seats].map((x) => x.deal)
  const sum = (key: 'cost' | 'shop' | 'workshop' | 'nestra') => deals.reduce((s, d) => s + d[key], 0n)
  expect([sum('shop'), sum('workshop'), sum('nestra')]).toEqual([money('187.2'), money('37.44'), money('18.72')])
  expect(sum('shop') + sum('workshop') + sum('nestra')).toBe(sum('cost'))
  expect(after(EMILY)).toEqual(EMILY_DEAL)
  function after(i: number) { return seats[i]!.deal }
})
test('no price below the first tier', () => {
  const tiers = [{ minUnits: 3, price: 42n }, { minUnits: 5, price: 39n }]
  expect([2, 3, 4, 5, 9].map((n) => unitPrice(tiers, n))).toEqual([null, 42n, 42n, 39n, 39n])
})
test('the buyer pays rounded up and the screen shows cents', () => {
  expect(withFee(1n)).toBe(2n)
  expect([show(money('14.6848'), ','), show(money('5.3152'), '.'), show(money('19.999'), ',')]).toEqual(['14,68', '5.32', '20,00'])
})
