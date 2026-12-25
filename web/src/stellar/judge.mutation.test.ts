import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EMILY_DEAL, EMILY_DEPOSIT, EMILY_REFUND, snapshot } from '../purchase/demo'
import type { JudgeTold } from '../purchase/judge'
import { withFee } from '../purchase/money'

/** The same small network as judge.test.ts, with a clock on each answer. */
const chain = vi.hoisted(() => ({
  balance: 0n, quote: 0n, limit: 0n, deposit: 0n, refund: 0n, shop: 0n, workshop: 0n, before: 0n, after: 0n,
  /** What was sent, in order. */
  sent: [] as string[],
  /** What goes wrong the next times each thing is sent or asked. */
  fails: {} as Record<string, Error[]>,
  /** After each step that moves money, how many answers still show the balance and the price of before it. */
  behind: 0, late: { balance: 0, quote: 0 }, old: { balance: 0n, quote: 0n },
}))
class Unsure extends Error {}
const asked: [string, number][] = []
const slow = vi.hoisted(() => ({ closed: 0 }))
const trouble = (what: string) => { const error = chain.fails[what]?.shift(); if (error) throw error }
const move = (by: bigint, quote = chain.quote) => {
  chain.old = { balance: chain.balance, quote: chain.quote || quote }
  chain.late = { balance: chain.behind, quote: chain.behind }
  Object.assign(chain, { balance: chain.balance + by, quote })
}
vi.mock('./client', () => ({
  address: (value: string) => value, u32: (value: number) => value, net: { nestra: 'nestra', demo: 'demo', usdc: 'usdc' }, Unsure,
  read: async (_: string, { method, args }: { method: string; args: unknown[] }) => {
    asked.push([method, Date.now()])
    trouble(method)
    if (method === 'balance' || method === 'quote') return chain.late[method]-- > 0 ? chain.old[method] : chain[method]
    if (method === 'get' && args[0] === 8) return { shared: [{ seats: [{ limit: 1n }, { limit: 2n }, { limit: chain.limit }] }] }
    throw new Error(`nobody should ask ${method} of ${args}`)
  },
}))
vi.mock('./visit', () => ({
  setUp: async () => { trouble('prepare'); chain.sent.push('prepare'); move(20_0000000n, chain.before); return { hash: 'prepare', value: 7 } },
  advance: async (_: object, step: string) => {
    if (step === 'closed') { sends.push(Date.now()); if (slow.closed) { vi.setSystemTime(Date.now() + slow.closed); slow.closed = 0; throw new Error('slow') } }
    trouble(step)
    chain.sent.push(step)
    if (step === 'deposited') move(-chain.deposit, chain.after)
    if (step === 'refunded') move(chain.refund)
    return step
  },
  finish: async () => { chain.sent.push('finish') },
}))
vi.mock('./happened', () => ({
  readPurchase: async (_: number, [hash]: string[]) => { trouble('events'); return [{ kind: 'returned', hash }, { kind: 'paid', hash: 'another', supplier: 1n, workshop: 1n }, { kind: 'paid', hash, supplier: chain.shop, workshop: chain.workshop }] },
}))
vi.mock('./cases', () => ({
  runCase: async (which: string, tell: (told: object) => void | Promise<void>) => {
    trouble(which)
    chain.sent.push(which)
    await tell({ hash: which, purchase: 8 })
    void tell({})
    void tell({ hash: 'back', amount: chain.limit })
  },
}))
const { runJudge } = await import('./judge')
const sends: number[] = []

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(chain, {
    balance: 0n, quote: 0n, behind: 0, sent: [], fails: {}, limit: EMILY_DEPOSIT, deposit: EMILY_DEPOSIT, refund: EMILY_REFUND,
    shop: EMILY_DEAL.shop, workshop: EMILY_DEAL.workshop, before: withFee(snapshot(false).price), after: withFee(snapshot(true).price),
  })
})
afterEach(() => { vi.useRealTimers() })
beforeEach(() => { asked.length = 0; sends.length = 0; slow.closed = 0 })

async function play() {
  const told: JudgeTold[] = []
  const end = runJudge((one) => told.push(one)).then(() => 'done', (error: Error) => error.message)
  await vi.advanceTimersByTimeAsync(120_000)
  return { told, end: await end }
}

test('a step is asked again once a second, and given up after 20 seconds', async () => {
  chain.fails = { closed: Array.from({ length: 200 }, () => new Error('down')) }
  const { end } = await play()
  expect(end).toBe('down')
  const gaps = sends.slice(1).map((at, i) => at - sends[i]!)
  expect(new Set(gaps)).toEqual(new Set([1000]))
  // From 0 to 20,000 ms.
  expect(sends).toHaveLength(21)
})

test('an answer that used up the patience ends the run, and a phone that was put away does not', async () => {
  slow.closed = 20_000
  expect((await play()).end).toBe('slow')
  slow.closed = 600_000
  expect((await play()).end).toBe('done')
})

test('a balance that does not show the step yet is asked again a second later, not at once', async () => {
  chain.behind = 2
  expect((await play()).end).toBe('done')
  const balances = asked.filter(([method]) => method === 'balance').map(([, at]) => at)
  const gaps = balances.slice(1).map((at, i) => at - balances[i]!)
  expect(gaps.filter((gap) => gap > 0).every((gap) => gap >= 1000)).toBe(true)
  expect(gaps.every((gap) => gap === 0 || gap >= 1000)).toBe(true)
  expect(gaps.filter((gap) => gap >= 1000).length).toBeGreaterThan(0)
})

test('an empty balance before the demo lends the money is not told as what it gave', async () => {
  chain.behind = 1
  const first = chain.balance
  expect(first).toBe(0n)
  const { told } = await play()
  expect(told[0]!.money).toEqual({ amount: 20_0000000n })
})
