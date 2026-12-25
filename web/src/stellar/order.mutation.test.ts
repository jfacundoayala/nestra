import { StrKey } from '@stellar/stellar-sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EMILY } from '../purchase/demo'

const contract = (n: number) => StrKey.encodeContract(new Uint8Array(32).fill(n) as Buffer)
const person = contract(30)
const s = vi.hoisted(() => ({
  orderFails: undefined as Error | undefined, claimFails: undefined as Error | undefined, waiting: 0n,
  shared: 0, seat: 2, supplier: 'demo', buyer: '', returned: 0n, state: 0, withLimit: [] as string[],
}))
const errors = vi.hoisted(() => ({ NoAnswer: class NoAnswer extends Error {} }))
vi.mock('./account', () => ({ sendAs: async () => '' }))
vi.mock('./contract', () => ({ orderArg: (value: unknown) => value }))
vi.mock('./client', () => {
  const same = (value: unknown) => value
  return {
    ...errors, net: { gate: 'gate', nestra: 'nestra', permit: 'permit', demo: 'demo' }, address: same, u32: same, fund: async () => {},
    read: async (_: string, { contract, method }: { contract: string; method: string }) => {
      if (method === 'get_order') {
        if (s.orderFails) throw s.orderFails
        return { purchase: 0, shared: s.shared, seat: s.seat, limit: 100n, owner: person, refund: person, at: contract }
      }
      if (method === 'address_of') return s.buyer
      if (method === 'claim') { if (s.claimFails) throw s.claimFails; return s.waiting }
      if (method === 'get_orders') return s.withLimit
      const seats = Array.from({ length: 3 }, () => ({ buyer: 'nobody', limit: 100n, returned: 0n, state: 0 }))
      seats[s.seat] = { buyer: s.buyer, limit: 100n, returned: s.returned, state: s.state }
      const shared = [{ seats: [...seats] }, { seats: [...seats] }]
      return { supplier: s.supplier, review_until: 0n, shared }
    },
  }
})
const { closeOrder, readAgentOrder } = await import('./order')

let n = 40
/** A new order each time, because how it was paid is kept once known. */
const fresh = () => { const at = contract(n++); s.buyer = at; return at }
beforeEach(() => Object.assign(s, { orderFails: undefined, claimFails: undefined, waiting: 0n, shared: 0, seat: EMILY, supplier: 'demo', returned: 0n, state: 0, withLimit: [] }))
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

test('a link that is not a contract address is not an order', async () => {
  await expect(readAgentOrder('not-an-address')).rejects.toThrow('not an address')
})

test('a contract that does not answer is not a mailbox; any other failure is the network', async () => {
  s.orderFails = new errors.NoAnswer('no')
  await expect(readAgentOrder(fresh())).rejects.toThrow('not a mailbox')
  s.orderFails = new Error('network down')
  await expect(readAgentOrder(fresh())).rejects.toThrow('network down')
})

test('only the spot of Emily in the first shared sheet of the demo shop is the drawn purchase', async () => {
  expect((await readAgentOrder(fresh())).fromDemo).toBe(true)
  s.supplier = 'other-shop'
  expect((await readAgentOrder(fresh())).fromDemo).toBe(false)
  s.supplier = 'demo'
  s.shared = 1
  expect((await readAgentOrder(fresh())).fromDemo).toBe(false)
  s.shared = 0
  s.seat = 1
  expect((await readAgentOrder(fresh())).fromDemo).toBe(false)
})

test('when the contract says there is nothing to claim, nothing is counted as coming back', async () => {
  s.claimFails = new errors.NoAnswer('nothing')
  s.returned = 99n
  expect((await readAgentOrder(fresh())).moment).toBe('waiting')
})

test('with 19 orders in the list it still has room, so one not in it was paid with the agent money', async () => {
  const at = fresh()
  s.withLimit = Array<string>(19).fill('other')
  expect((await readAgentOrder(at)).route).toBe('own')
})

test('how an order was paid is kept once it is known', async () => {
  const at = fresh()
  s.withLimit = [at]
  expect((await readAgentOrder(at)).route).toBe('limit')
  s.withLimit = []
  expect((await readAgentOrder(at)).route).toBe('limit')
})

test('closing an order waits two minutes at most and never asks to pay', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout')
  const asked: string[] = []
  vi.stubGlobal('fetch', async (url: string) => { asked.push(url); return new Response('') })
  await closeOrder({ purchase: 3, owner: 'o', refund: 'r' })
  expect(timeout).toHaveBeenCalledWith(120_000)
  expect(asked).toEqual(['/api/agents/order?purchase=3&owner=o&refund=r&receipt=1'])
})
