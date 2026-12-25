import { Keypair } from '@stellar/stellar-sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import { EMILY, EMILY_DEPOSIT } from '../purchase/demo'
import type { Visit } from '../store'

const s = vi.hoisted(() => ({ pot: 0n, bought: 0, id: undefined as number | undefined, fees: {} as Record<string, bigint>, asAccount: [] as unknown[][], sent: [] as unknown[], readFails: false }))
vi.mock('./account', () => ({
  createAccount: async () => ({ address: 'emily', credential: '' }),
  findAccount: async () => ({ address: 'emily', credential: '' }),
  sendAs: async (...args: unknown[]) => { s.asAccount.push(args); return 'by-fingerprint' },
}))
vi.mock('./find', () => ({ findPurchase: async () => s.id }))
vi.mock('./turn', () => ({ sendInTurn: async () => ({ hash: 'prepared', value: 7 }) }))
vi.mock('./contract', () => ({ pay: (from: string, to: string, amount: bigint) => ({ method: 'transfer', args: [from, to, amount] }) }))
vi.mock('./client', () => {
  const same = (value: unknown) => value
  return {
    address: same, u32: same, i128: same, variant: same, net: { nestra: 'nestra', demo: 'demo', usdc: 'usdc' },
    fund: async () => {}, buyUsdc: async () => { s.bought++ },
    chargedFor: async (hash: string) => s.fees[hash]!,
    read: async (_: string, { method, args }: { method: string; args: unknown[] }) => {
      if (method === 'balance') return args[0] === 'demo' ? s.pot : 1n
      throw new Error('asked ' + method)
    },
    send: async (_: unknown, call: unknown) => { s.sent.push(call); return { hash: 'sent' } },
  }
})
const { advance, networkCost, openKnown, prepare } = await import('./visit')

const LOW_POT = 1_500_0000000n
let visit: Visit
beforeEach(() => {
  Object.assign(s, { pot: 0n, bought: 0, id: undefined, fees: {}, asAccount: [], sent: [] })
  visit = { nestra: 'nestra', demo: 'demo', secret: Keypair.random().secret(), account: { address: 'emily', credential: '' }, id: 7, links: {} }
})

test('the demo buys more USDC only below 1,500', async () => {
  s.pot = LOW_POT
  await prepare(visit)
  expect(s.bought).toBe(0)
  s.pot = LOW_POT - 1n
  await prepare(visit)
  expect(s.bought).toBe(1)
})

test('an account without a purchase is at the start, and one with a purchase is read', async () => {
  expect((await openKnown(visit, () => {})).step).toBe('none')
  s.id = 3
  await expect(openKnown(visit, () => {})).rejects.toThrow('asked get')
})

test('the network cost is the sum of what each step cost, and nothing without steps', async () => {
  expect(await networkCost(visit)).toBe(0n)
  s.fees = { a: 3n, b: 4n }
  expect(await networkCost({ ...visit, links: { deposited: 'a', closed: 'b' } as never })).toBe(7n)
})

test('paying in needs her fingerprint and moves exactly her deposit into seat 2 of the first sheet', async () => {
  expect(await advance(visit, 'deposited')).toBe('by-fingerprint')
  const [, , call, { money }] = s.asAccount[0] as [unknown, unknown, { method: string; args: unknown[] }, { money: unknown }]
  expect(call).toMatchObject({ method: 'take', args: [7, 0, EMILY, 'emily', EMILY_DEPOSIT] })
  expect(money).toEqual({ method: 'transfer', args: ['emily', 'nestra', EMILY_DEPOSIT] })
})

test('reporting needs her fingerprint and moves no money; closing does not need it', async () => {
  await advance(visit, 'reported')
  expect((s.asAccount[0]![3] as { money?: unknown }).money).toBeUndefined()
  expect(await advance(visit, 'closed')).toBe('sent')
  expect(s.asAccount).toHaveLength(1)
  // Without an account, the key of the browser sends everything.
  expect(await advance({ ...visit, account: undefined }, 'deposited')).toBe('sent')
  expect(s.asAccount).toHaveLength(1)
})
