import { Keypair } from '@stellar/stellar-sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Visit } from '../store'

/** The practice agent when something fails. The real one is in e2e/agent.spec.ts (A19). */
const chain = vi.hoisted(() => ({ fails: [] as Error[], sent: [] as number[], happened: false, looked: [] as object[], closed: [] as number[], spot: 4, money: 0n }))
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
    ...errors, address: same, i128: same, u32: same, net: { usdc: 'usdc', permit: 'permit' }, fund: async (_: string, needed = () => {}) => { needed() }, buyUsdc: async () => {},
    read: async () => chain.money,
    happened: async (sent: object) => { chain.looked.push(sent); return chain.happened },
    send: async (_: unknown, { args }: { args: unknown[] }, { leaving }: { leaving?: (sent: object) => void } = {}) => {
      leaving?.({ hash: `buy-${args[1]}`, until: 99 })
      chain.sent.push(args[1] as number)
      kept.push(visit.unsure)
      const error = chain.fails.shift()
      if (error) throw error
      return { hash: `buy-${args[1]}` }
    },
  }
})
const { lastBuy, practiceBuy } = await import('./permit')

const no = (code: number) => new errors.NoAnswer('buy', { cause: `Error(Contract, #${code})` })
let visit: Visit
/** What the page kept as each purchase was sent. */
let kept: unknown[]
const said: string[] = []
/** What the page keeps between one tap and the next, also after a reload. */
const memory = { read: () => visit, remember: (unsure: Visit['unsure']) => { visit = { ...visit, unsure } }, say: (what: string) => { said.push(what) } }
const buy = () => practiceBuy(memory)
beforeEach(() => {
  Object.assign(chain, { fails: [], sent: [], happened: false, looked: [], closed: [], spot: 4, money: 900_000_000n })
  said.length = 0
  kept = []
  visit = { nestra: '', demo: '', secret: Keypair.random().secret(), practice: Keypair.random().secret(), account: { address: 'me', credential: '' }, links: {} }
  vi.stubGlobal('fetch', async () => ({ json: async () => ({ spots: [{ purchase: chain.spot++ }] }) }))
})

test('G12: it buys, and asks for the change', async () => {
  expect(await buy()).toEqual({ hash: 'buy-4', purchase: 4 })
  expect(chain.closed).toEqual([4])
  expect(said).toEqual(['doingXlm', 'doingSpot', 'doingBuy'])
})

test('an account that ran short gets its test money first, and that is what the wait says', async () => {
  chain.money = 0n
  await buy()
  expect(said).toEqual(['doingXlm', 'limitFilling', 'doingSpot', 'doingBuy'])
})

test('a page closed in the middle of a purchase finds it when it opens, and does not buy another one', async () => {
  void buy()
  await vi.waitFor(() => expect(kept).toHaveLength(1))
  // Kept from before it is sent, with the time until which the network can take it.
  expect(kept).toEqual([{ hash: 'buy-4', until: 99, purchase: 4 }])
  await buy() // the one under way ends, and once somebody knows how, nothing is kept
  expect(visit.unsure).toBeUndefined()

  // The page was closed right there.
  visit = { ...visit, unsure: kept[0] as Visit['unsure'] }
  chain.sent.length = 0
  chain.happened = true
  expect(await lastBuy(memory)).toEqual({ hash: 'buy-4', purchase: 4 })
  expect([chain.looked, chain.sent, visit.unsure, said.at(-1)]).toEqual([[{ hash: 'buy-4', until: 99 }], [], undefined, 'doingLook'])
  // Nobody asked for another one, so when it did not get in nothing is bought either.
  visit = { ...visit, unsure: kept[0] as Visit['unsure'] }
  chain.happened = false
  expect([await lastBuy(memory), chain.sent]).toEqual([undefined, []])
})

test('if someone else took the spot, it goes for the next one', async () => {
  chain.fails = [no(303), new errors.Failed('lost the race')]
  expect(await buy()).toEqual({ hash: 'buy-6', purchase: 6 })
})

test('G11: over the limit it stops at once, and says so', async () => {
  chain.fails = [no(302)]
  await expect(buy()).rejects.toMatchObject({ name: 'OverLimit' })
  expect([chain.sent, visit.unsure]).toEqual([[4], undefined])
})

test('two taps are one order', async () => {
  expect(await Promise.all([buy(), buy()])).toEqual([{ hash: 'buy-4', purchase: 4 }, { hash: 'buy-4', purchase: 4 }])
  expect(chain.sent).toEqual([4])
})

test('an answer that got lost is looked for before buying again, also after a reload', async () => {
  chain.fails = [new errors.Unsure('buy-4')]
  await expect(buy()).rejects.toThrow('buy-4')
  expect(visit.unsure).toEqual({ hash: 'buy-4', until: 99, purchase: 4 })
  // It had got in: that is the order, and there is no second one.
  chain.happened = true
  expect(await buy()).toEqual({ hash: 'buy-4', purchase: 4 })
  expect([chain.sent, chain.closed, visit.unsure]).toEqual([[4], [4], undefined])
  // It had not: now it buys.
  visit = { ...visit, unsure: { hash: 'never', purchase: 4 } }
  chain.happened = false
  expect(await buy()).toEqual({ hash: 'buy-5', purchase: 5 })
})
