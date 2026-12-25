import { expect, test, vi } from 'vitest'
import { EMILY, MOST_EACH, snapshot, STOCK, TIERS } from '../purchase/demo'
import { money } from '../purchase/money'
import { heard, NOT_DEMO, simulatedSeen } from '../purchase/seller'
import type { Step } from '../store'

/** What the contract answers. The real one is in e2e/chain.spec.ts. */
const contract = vi.hoisted(() => ({ campaign: {} as object, down: false, asked: [] as string[] }))
vi.mock('./client', () => ({
  u32: (value: number) => value, net: { nestra: 'nestra', demo: 'demo' },
  read: async (_: string, { method }: { method: string }) => {
    contract.asked.push(method)
    if (contract.down) throw new Error('the network did not answer')
    return contract.campaign
  },
}))
const { readSeller } = await import('./seller')

const [CLOSES, DELIVER_BY, REVIEW_UNTIL] = [1000n, 1100n, 1300n]
/** A purchase of the demo as `get` gives it, at one step of the visit. */
function campaign(step: Step) {
  const { status, ready, emilyIn, states, returned } = simulatedSeen(step)
  const { orders, seats } = snapshot(true)
  const position = (i: number) => ({ returned: returned[i]!, state: states[i]! })
  return {
    supplier: 'demo', workshop: 'workshop', stock: STOCK, max_per_buyer: MOST_EACH,
    tiers: TIERS.map(({ minUnits, price }) => ({ min_qty: minUnits, unit_price: price })),
    status: status === 'Open' ? ['Open'] : ['Settled', TIERS[1]!.price],
    deadline: CLOSES, delivery_secs: DELIVER_BY - CLOSES, deliver_by: status === 'Open' ? 0n : DELIVER_BY, review_until: ready ? REVIEW_UNTIL : 0n,
    orders: orders.map(({ units, deposit }, i) => ({ buyer: `order ${i}`, qty: units, max_price: deposit / BigInt(units), ...position(i) })),
    shared: [{ seats: seats.map(({ weight, work, deposit }, i) => {
      const taken = i !== EMILY || emilyIn
      return { plan: { reserved: null, weight: Number(weight), work }, buyer: taken ? `seat ${i}` : null, limit: taken ? deposit : 0n, ...position(orders.length + i) }
    }) }],
  }
}
const seller = (step: Step, change: object = {}, seconds = 1050) => {
  Object.assign(contract, { campaign: { ...campaign(step), ...change }, down: false })
  return readSeller(7, seconds * 1000)
}

test('what the contract says is what the simulation shows at each step', async () => {
  for (const step of ['none', 'deposited', 'closed', 'refunded', 'ready', 'reported', 'picked'] as const) {
    expect(await seller(step), step).toEqual({
      ...simulatedSeen(step), shop: 'demo', workshop: 'workshop', deadline: 1000,
      deliverBy: ['none', 'deposited'].includes(step) ? 0 : 1100, reviewUntil: ['ready', 'reported', 'picked'].includes(step) ? 1300 : 0,
    })
  }
  // It only ever asks. Nothing is sent.
  expect(new Set(contract.asked)).toEqual(new Set(['get']))
})

test('a purchase that is not the one of the demo is not shown with the numbers of the demo', async () => {
  const { tiers, orders, shared } = campaign('closed')
  const seats = shared[0]!.seats
  const others: [string, object][] = [
    ['another shop', { supplier: 'somebody' }],
    ['no workshop', { workshop: null }],
    ['more sheets', { stock: 6 }],
    ['more for each buyer', { max_per_buyer: 3 }],
    ['another price', { tiers: [tiers[0], { ...tiers[1]!, unit_price: money('38') }] }],
    ['another order', { orders: [orders[0], { ...orders[1]!, qty: 1 }] }],
    ['another split of the sheet', { shared: [{ seats: seats.map((seat, i) => (i ? seat : { ...seat, plan: { ...seat.plan, weight: 50 } })) }] }],
    ['another price for the cutting', { shared: [{ seats: seats.map((seat, i) => (i ? seat : { ...seat, plan: { ...seat.plan, work: money('20') } })) }] }],
    ['another deposit', { shared: [{ seats: seats.map((seat, i) => (i ? seat : { ...seat, limit: money('60') })) }] }],
    ['a spot nobody took', { shared: [{ seats: seats.map((seat, i) => (i ? seat : { ...seat, buyer: null, limit: 0n })) }] }],
    ['no shared sheet', { shared: [] }],
    ['a state we do not know', { status: ['Paused'] }],
  ]
  for (const [why, change] of others) await expect(seller('closed', change), why).rejects.toThrow('not the one of the demo')
  // The screen tells this apart from a network that did not answer.
  await expect(seller('closed', { stock: 6 })).rejects.toMatchObject({ name: NOT_DEMO })
  expect(heard({ error: await seller('closed', { stock: 6 }).catch((error: unknown) => error) }).trouble).toBe('sellerNotDemo')
})

test('a shop that never said ready in time is paid nothing', async () => {
  expect((await seller('refunded', {}, 1099)).status).toBe('Settled')
  expect((await seller('refunded', {}, 1100)).status).toBe('Failed')
  // Once it said ready, that date does not count any more.
  expect((await seller('ready', {}, 5000)).status).toBe('Settled')
  expect((await seller('deposited', {}, 5000)).status).toBe('Open')
})

test('a network that does not answer is not an answer', async () => {
  contract.down = true
  await expect(readSeller(7)).rejects.toThrow('did not answer')
  expect(heard({ error: await readSeller(7).catch((error: unknown) => error) }).trouble).toBe('notAnswered')
})
