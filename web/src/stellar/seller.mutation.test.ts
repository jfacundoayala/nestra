import { expect, test, vi } from 'vitest'
import { EMILY, MOST_EACH, snapshot, STOCK, TIERS } from '../purchase/demo'
import { simulatedSeen } from '../purchase/seller'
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

test('a closed purchase is late from the very second it should have been delivered, not half a second before', async () => {
  Object.assign(contract, { campaign: campaign('closed'), down: false })
  expect((await readSeller(7, Number(DELIVER_BY) * 1000 - 500)).status).toBe('Settled')
  expect((await readSeller(7, Number(DELIVER_BY) * 1000)).status).toBe('Failed')
})
