import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { CaseTold } from '../purchase/cases'
import { EMILY_DEPOSIT, MIKE_DEPOSIT, SARAH_DEPOSIT } from '../purchase/demo'

const net = vi.hoisted(() => ({
  /** How many more times claim answers less than the whole deposit, for each account. */
  early: 0, claims: [] as [string, number][], sent: [] as string[], balance: 5n,
}))
const CAST = ['emily', 'sarah', 'mike', 'sign-shop', 'maker']
const DEPOSIT: Record<string, bigint> = { sarah: SARAH_DEPOSIT, mike: MIKE_DEPOSIT }
vi.mock('./visit', () => ({ setUp: async () => ({ hash: 'start', value: 12 }) }))
vi.mock('./client', () => {
  const same = (value: unknown) => value
  return {
    address: same, i128: same, u32: same, net: { nestra: 'nestra', demo: 'demo', usdc: 'usdc' },
    read: async (me: string, { method, args }: { method: string; args: unknown[] }) => {
      if (method === 'get_stage') return { cast: CAST }
      if (method === 'balance') return net.balance
      if (method === 'settle') return undefined
      const who = args[1] === me ? 'me' : String(args[1])
      net.claims.push([who, Date.now()])
      if (net.early > 0) { net.early--; return 1n }
      return who === 'me' ? EMILY_DEPOSIT : DEPOSIT[who] ?? 3n
    },
    send: async (_: unknown, { method, args }: { method: string; args: unknown[] }) => {
      const who = method === 'claim' ? String(args[1]).length > 20 ? 'me' : String(args[1]) : method
      net.sent.push(method === 'claim' ? 'claim ' + who : method)
      return { hash: 'h-' + (method === 'claim' ? who : method), value: method === 'claim' ? (who === 'me' ? EMILY_DEPOSIT : DEPOSIT[who] ?? 3n) : undefined }
    },
  }
})
const { runCase } = await import('./cases')

beforeEach(() => { vi.useFakeTimers(); Object.assign(net, { early: 0, claims: [], sent: [], balance: 5n }) })
afterEach(() => { vi.useRealTimers() })

async function play(which: 'NoDelivery' | 'NobodyCame') {
  const told: CaseTold[] = []
  const end = runCase(which, (one) => { told.push(one) }).then(() => 'done', (error: Error) => error.message)
  await vi.advanceTimersByTimeAsync(200_000)
  return { told, end: await end }
}

test('nobody delivered: Emily gets her whole deposit back, then everybody else, and the demo gets its USDC', async () => {
  const { told, end } = await play('NoDelivery')
  expect(end).toBe('done')
  expect(told).toEqual([{ hash: 'start', purchase: 12 }, {}, { hash: 'h-me', amount: EMILY_DEPOSIT }])
  expect(net.sent).toEqual(['claim me', 'claim sarah', 'claim mike', 'claim sign-shop', 'claim maker', 'transfer', 'tidy'])
})

test('nobody came: the purchase is settled and Sarah and Mike get their deposits, then the shop and the maker', async () => {
  const { told, end } = await play('NobodyCame')
  expect(end).toBe('done')
  expect(told).toEqual([{ hash: 'start', purchase: 12 }, { hash: 'h-settle' }, { hash: 'h-sarah', amount: SARAH_DEPOSIT }, { hash: 'h-mike', amount: MIKE_DEPOSIT }])
  expect(net.sent).toEqual(['settle', 'claim sarah', 'claim mike', 'claim sign-shop', 'claim maker', 'transfer', 'tidy'])
})

test('a claim is sent only when it would give the whole deposit, asking every 2 seconds', async () => {
  net.early = 2
  const { end } = await play('NoDelivery')
  expect(end).toBe('done')
  const mine = net.claims.filter(([who]) => who === 'me').map(([, at]) => at)
  expect(mine.length).toBe(3)
  expect(mine.slice(1).map((at, i) => at - mine[i]!)).toEqual([2000, 2000])
  expect(net.sent[0]).toBe('claim me')
})

test('it asks for a minute and then gives up', async () => {
  net.early = 1000
  const { end } = await play('NoDelivery')
  expect(end).toMatch(/^claim: 1 for now$/)
  expect(net.claims.filter(([who]) => who === 'me')).toHaveLength(31)
  expect(net.sent).toEqual([])
})
