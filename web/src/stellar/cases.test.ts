import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { CaseTold } from '../purchase/cases'
import { EMILY_DEPOSIT, EMILY_REFUND } from '../purchase/demo'

/** The refund of the purchase that fails, with a small network. The real one is in e2e/chain.spec.ts (W5 and W12). */
const chain = vi.hoisted(() => ({ from: 0, sent: [] as string[], /** How long the network takes to confirm. */ confirms: 0, /** What asking for the refund answers, by the milliseconds since the start. */ claim: (_: number): bigint | Promise<bigint> => 0n }))
vi.mock('./client', () => ({
  address: (value: string) => value, i128: (value: bigint) => value, u32: (value: number) => value, net: { nestra: 'nestra', demo: 'demo', usdc: 'usdc' },
  read: async (_: string, { method }: { method: string }) => {
    if (method === 'get_stage') return { cast: ['workshop', 'sarah', 'mike', 'sign shop', 'maker'] }
    return method === 'claim' ? chain.claim(Date.now() - chain.from) : 0n
  },
  send: async (_: object, { method }: { method: string }) => { chain.sent.push(method); await new Promise((done) => setTimeout(done, chain.confirms)); return { hash: method, value: EMILY_DEPOSIT } },
}))
vi.mock('./visit', () => ({ setUp: async () => ({ hash: 'prepare', value: 8 }) }))
const { runCase } = await import('./cases')

beforeEach(() => { vi.useFakeTimers(); Object.assign(chain, { from: Date.now(), sent: [], confirms: 0 }) })
afterEach(() => { vi.useRealTimers() })
/** What was told and what was said to be under way, with the moment of each. */
let line: [string, number][]
async function play(forMs = 100_000) {
  const told: CaseTold[] = []
  line = []
  const at = (what: string) => { line.push([what, Date.now() - chain.from]) }
  let took = 0
  const end = runCase('NoDelivery', (one) => { told.push(one); at('told') }, at).then(() => 'done', (error: Error) => error.message).finally(() => { took = Date.now() - chain.from })
  await vi.advanceTimersByTimeAsync(forMs)
  return { told, end: await end, took }
}
/** The network took the question and never answered: the page gives up on it after 15 seconds. */
const nothing = () => new Promise<bigint>((_, lost) => setTimeout(() => lost(new Error('no answer')), 15_000))

test('W5: until the deadline passes it only asks, and it does not take the part that already comes back', async () => {
  chain.claim = (ms) => (ms < 15_000 ? EMILY_REFUND : EMILY_DEPOSIT)
  const { told, end, took } = await play()
  expect([end, told]).toEqual(['done', [{ hash: 'prepare', purchase: 8 }, {}, { hash: 'claim', amount: EMILY_DEPOSIT }]])
  expect(took).toBeGreaterThanOrEqual(15_000)
  expect(took).toBeLessThan(18_000)
})

test('the deadline is told when it passes, and the refund is under way from then until the network confirms it', async () => {
  chain.claim = (ms) => (ms < 15_000 ? EMILY_REFUND : EMILY_DEPOSIT)
  chain.confirms = 6000
  await play()
  const [paid, late, taking, back] = line.map(([what, ms]) => [what, Math.floor(ms / 1000)])
  expect([paid, late, taking]).toEqual([['told', 0], ['told', 16], ['doingBack', 16]])
  expect(back).toEqual(['told', 22])
})

test('W12: if the network freezes while it waits for the deadline, it says so in about a minute', async () => {
  chain.claim = nothing
  const { told, end, took } = await play()
  expect([end, told.length, chain.sent]).toEqual(['no answer', 1, []])
  expect(took).toBeLessThan(75_000)
})

test('W12: a phone that was put away during the deadline still gets the refund', async () => {
  let slept = false
  chain.claim = (ms) => {
    if (slept) return ms > 95_000 ? EMILY_DEPOSIT : Promise.reject(new Error('no network yet'))
    slept = true
    vi.setSystemTime(Date.now() + 90_000)
    return Promise.reject(new Error('lost'))
  }
  expect((await play()).end).toBe('done')
})
