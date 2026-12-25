import { Keypair } from '@stellar/stellar-sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Visit } from '../store'

/** The practice agent when something fails. The real one is in e2e/agent.spec.ts (A19). */
const chain = vi.hoisted(() => ({ fails: [] as Error[], sent: [] as number[], happened: false, closed: [] as number[], spot: 4 }))
const errors = vi.hoisted(() => {
  class NoAnswer extends Error {}
  class Failed extends Error {}
  class Unsure extends Error { constructor(readonly hash: string) { super(hash) } }
  return { NoAnswer, Failed, Unsure }
})
vi.mock('./account', () => ({}))
vi.mock('./order', () => ({ closeOrder: async ({ purchase }: { purchase: number }) => { chain.closed.push(purchase) } }))
vi.mock('./client', () => {
  const same = (value: unknown) => value
  return {
    ...errors, address: same, i128: same, u32: same, net: { usdc: 'usdc', permit: 'permit' }, fund: async () => {},
    read: async () => 900_000_000n,
    happened: async () => chain.happened,
    send: async (_: unknown, { args }: { args: unknown[] }) => {
      chain.sent.push(args[1] as number)
      const error = chain.fails.shift()
      if (error) throw error
      return { hash: `buy-${args[1]}` }
    },
  }
})
const { practiceBuy } = await import('./permit')

const no = (code: number) => new errors.NoAnswer('buy', { cause: `Error(Contract, #${code})` })
let visit: Visit
/** What the page keeps between one tap and the next, also after a reload. */
const buy = () => practiceBuy(visit, (unsure) => { visit = { ...visit, unsure } })
beforeEach(() => {
  Object.assign(chain, { fails: [], sent: [], happened: false, closed: [], spot: 4 })
  visit = { nestra: '', demo: '', secret: Keypair.random().secret(), practice: Keypair.random().secret(), account: { address: 'me', credential: '' }, links: {} }
  vi.stubGlobal('fetch', async () => ({ json: async () => ({ spots: [{ purchase: chain.spot++ }] }) }))
})

test('G12: it buys, and asks for the change', async () => {
  expect(await buy()).toEqual({ hash: 'buy-4', purchase: 4 })
  expect(chain.closed).toEqual([4])
})

test('if someone else took the spot, it goes for the next one', async () => {
  chain.fails = [no(303), new errors.Failed('lost the race')]
  expect(await buy()).toEqual({ hash: 'buy-6', purchase: 6 })
})

test('G11: over the limit it stops at once, and says so', async () => {
  chain.fails = [no(302)]
  await expect(buy()).rejects.toMatchObject({ name: 'OverLimit' })
  expect(chain.sent).toEqual([4])
})

test('two taps are one order', async () => {
  expect(await Promise.all([buy(), buy()])).toEqual([{ hash: 'buy-4', purchase: 4 }, { hash: 'buy-4', purchase: 4 }])
  expect(chain.sent).toEqual([4])
})

test('an answer that got lost is looked for before buying again, also after a reload', async () => {
  chain.fails = [new errors.Unsure('lost')]
  await expect(buy()).rejects.toThrow('lost')
  expect(visit.unsure).toEqual({ hash: 'lost', purchase: 4 })
  // It had got in: that is the order, and there is no second one.
  chain.happened = true
  expect(await buy()).toEqual({ hash: 'lost', purchase: 4 })
  expect([chain.sent, chain.closed, visit.unsure]).toEqual([[4], [4], undefined])
  // It had not: now it buys.
  visit = { ...visit, unsure: { hash: 'never', purchase: 4 } }
  chain.happened = false
  expect(await buy()).toEqual({ hash: 'buy-5', purchase: 5 })
})
