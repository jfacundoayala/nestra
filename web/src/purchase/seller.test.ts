import { expect, test } from 'vitest'
import type { Step } from '../store'
import { EMILY_DEAL } from './demo'
import { money, type Money } from './money'
import { EMILY_AT, emilyUndone, heard, NOT_DEMO, sellerSide, simulatedSeen, whole, type Seen, type Side } from './seller'
import { DISPUTED, PAID } from './states'

const at = (step: Step) => sellerSide(simulatedSeen(step))
const VISIT: Step[] = ['none', 'deposited', 'closed', 'refunded', 'ready', 'reported', 'picked']
const EVERY: Step[] = [...VISIT, 'undone', 'returned']
const sums = (...texts: string[]) => texts.map(money)
const total = (amounts: Money[]) => amounts.reduce((sum, one) => sum + one, 0n)
const parts = ({ shop, workshop, nestra }: Side, of: 'due' | 'paid' | 'onHold') => [shop[of], workshop[of], nestra[of]]

test('the program holds the money before anybody cuts, and nothing once everyone is paid', () => {
  expect(VISIT.map((step) => at(step).held)).toEqual(sums('264.72', '284.72', '284.72', '279.4048', '279.4048', '279.4048', '0'))
  // When it closes: what the buyers pay, and the change that goes back to them.
  const closed = at('closed')
  expect([closed.held - closed.change, closed.change]).toEqual(sums('243.36', '41.36'))
  expect(at('picked').change).toBe(0n)
})

test('the last spot is one more sheet for the shop, and work for the workshop', () => {
  expect(parts(at('none'), 'due')).toEqual(sums('161.28', '0', '13.44'))
  for (const step of ['deposited', 'closed', 'refunded', 'ready'] as const) {
    expect(parts(at(step), 'due'), step).toEqual(sums('187.2', '37.44', '18.72'))
    expect(parts(at(step), 'paid'), step).toEqual(sums('0', '0', '0'))
  }
  expect(parts(at('picked'), 'paid')).toEqual(sums('187.2', '37.44', '18.72'))
  expect(parts(at('picked'), 'due')).toEqual(sums('0', '0', '0'))
  expect(at('none').units).toBe(4)
  expect(at('deposited').units).toBe(5)
})

test('each buyer pays what the contract works out for them', () => {
  const deals = at('deposited').positions.map(({ deal }) => [deal!.cost, deal!.shop, deal!.workshop, deal!.nestra])
  expect(deals).toEqual([
    sums('81.12', '74.88', '0', '6.24'), sums('81.12', '74.88', '0', '6.24'),
    sums('44.928', '22.464', '19.008', '3.456'), sums('21.5072', '8.9856', '10.8672', '1.6544'), sums('14.6848', '5.9904', '7.5648', '1.1296'),
  ])
  expect(at('deposited').positions[EMILY_AT]!.deal).toEqual(EMILY_DEAL)
  // Until the shared sheet is full, its three parts are not sold.
  expect(at('none').positions.map(({ deposit, deal }) => [deposit, !!deal])).toEqual([[money('87.36'), true], [money('87.36'), true], [money('58'), false], [money('32'), false], [0n, false]])
})

test('every deposit is somewhere at every step: held, back with its buyer or paid', () => {
  for (const step of EVERY) {
    const side = at(step)
    const deposits = total(side.positions.map((one) => one.deposit))
    expect(side.held + total(side.positions.map((one) => one.returned)) + total(parts(side, 'paid')), step).toBe(deposits)
    // What is held is the change plus what nobody collected yet.
    expect(side.change + total(parts(side, 'due')) + total(parts(side, 'onHold')), step).toBe(side.held)
  }
})

test('a problem puts only that part on hold', () => {
  const side = at('reported')
  expect(parts(side, 'onHold')).toEqual([EMILY_DEAL.shop, EMILY_DEAL.workshop, EMILY_DEAL.nestra])
  expect(total(parts(side, 'onHold'))).toBe(money('14.6848'))
  expect(parts(side, 'due')).toEqual(sums('181.2096', '29.8752', '17.5904'))
  expect(side.positions.map((one) => one.state === DISPUTED)).toEqual([false, false, false, false, true])
})

test('the screen names each moment of the sale', () => {
  expect(EVERY.map((step) => at(step).moment)).toEqual(['open', 'full', 'closed', 'closed', 'ready', 'reported', 'paid', 'undone', 'undone'])
})

test('on Stellar one part can be paid before the others', () => {
  const seen = simulatedSeen('ready')
  seen.states[EMILY_AT] = PAID
  const side = sellerSide(seen)
  expect(side.moment).toBe('part')
  expect(parts(side, 'paid')).toEqual([EMILY_DEAL.shop, EMILY_DEAL.workshop, EMILY_DEAL.nestra])
  expect(side.held).toBe(money('264.72'))
  expect(whole(side.shop)).toBe(money('187.2'))
})

test('a part that came undone pays nobody, and the others are still paid', () => {
  const side = sellerSide(emilyUndone(simulatedSeen('reported')))
  expect(side.positions[EMILY_AT]!.deal).toBeUndefined()
  expect(parts(side, 'onHold')).toEqual(sums('0', '0', '0'))
  expect(parts(side, 'due')).toEqual(sums('181.2096', '29.8752', '17.5904'))
  expect(side.moment).toBe('ready')
  // Her 14.6848 is now change, on its way back to her.
  expect(side.change).toBe(money('36.0448') + money('14.6848'))
})

test('a purchase that came undone pays nobody at all', () => {
  for (const step of ['undone', 'returned'] as const) {
    const side = at(step)
    expect([side.shop, side.workshop, side.nestra].map(whole), step).toEqual(sums('0', '0', '0'))
    expect(side.held, step).toBe(side.change)
  }
  expect([at('undone').held, at('returned').held]).toEqual(sums('284.72', '264.72'))
})

test('a read that fails leaves no numbers of the read before, and says why', () => {
  const good = heard({ chain: simulatedSeen('closed') })
  expect(good).toEqual({ chain: simulatedSeen('closed'), reading: false })
  // The step went on and the network did not answer: nothing of the old answer is kept.
  const failed = heard<Seen>({ error: new Error('the network did not answer') })
  expect(failed).toEqual({ reading: false, trouble: 'notAnswered' })
  expect('chain' in failed).toBe(false)
  // Stellar did answer, with a purchase that is not ours to show.
  expect(heard<Seen>({ error: Object.assign(new Error('another'), { name: NOT_DEMO }) })).toEqual({ reading: false, trouble: 'sellerNotDemo' })
  expect(heard<Seen>({ error: 'offline' }).trouble).toBe('notAnswered')
})
