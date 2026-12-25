import { Keypair, StrKey } from '@stellar/stellar-sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EMILY, EMILY_DEPOSIT } from '../purchase/demo'
import type { Visit } from '../store'

const state = vi.hoisted(() => ({
  money: 0n, left: 0n, ledger: 1000, permit: undefined as undefined | { agent: string; shop: string; limit: bigint; until: number },
  mailboxes: [] as string[], limits: {} as Record<string, bigint>, sent: [] as { method: string; args: unknown[] }[], fails: [] as Error[],
  asked: [] as unknown[][], happened: false, spot: 1,
}))
const errors = vi.hoisted(() => {
  class NoAnswer extends Error {}
  class Failed extends Error {}
  class Unsure extends Error { constructor(readonly hash: string) { super(hash) } }
  return { NoAnswer, Failed, Unsure }
})
vi.mock('./order', () => ({ closeOrder: async () => {} }))
vi.mock('./contract', () => ({
  pay: (from: string, to: string, amount: bigint) => ({ method: 'transfer', args: [from, to, amount] }),
  allowance: (from: string, to: string, limit: bigint, until: number) => ({ from, to, limit, until }),
}))
vi.mock('./account', () => ({ sendAs: async (...args: unknown[]) => { state.asked.push(args); return 'done' } }))
vi.mock('./client', () => {
  const same = (value: unknown) => value
  return {
    ...errors, address: same, i128: same, u32: same, net: { usdc: 'usdc', permit: 'permit', demo: 'demo' },
    fund: async () => {}, buyUsdc: async () => {}, lastLedger: async () => state.ledger, happened: async () => state.happened,
    read: async (_: string, { contract, method }: { contract: string; method: string }) =>
      method === 'balance' ? state.money : method === 'left' ? state.left : method === 'get_permit' ? state.permit
        : method === 'get_orders' ? [...state.mailboxes] : { limit: state.limits[contract] },
    send: async (_: unknown, call: { method: string; args: unknown[] }) => {
      state.sent.push(call)
      if (call.method !== 'buy') return { hash: 'pay' }
      const error = state.fails.shift()
      if (error) throw error
      return { hash: 'buy-' + String(call.args[1]) }
    },
  }
})
const { BadAddress, fillPocket, giveLimit, isBuying, practiceBuy, readWallet, stopLimit } = await import('./permit')
const say = () => {}
/** What the page keeps. It is told what is on its way before anybody knows how it ended. */
const memory = (remembered: unknown[] = []) => ({ read: () => visit, remember: (one: unknown) => { remembered.push(one) }, say })

let visit: Visit
const NOW = new Date('2027-01-01T00:00:00Z').getTime()
beforeEach(() => {
  Object.assign(state, { money: 0n, left: 7n, ledger: 1000, permit: undefined, mailboxes: [], limits: {}, sent: [], fails: [], asked: [], happened: false, spot: 1 })
  visit = { nestra: '', demo: '', secret: Keypair.random().secret(), practice: Keypair.random().secret(), account: { address: 'me', credential: '' }, links: {} }
  vi.stubGlobal('fetch', async () => ({ json: async () => ({ spots: [{ purchase: state.spot++ }] }) }))
})
afterEach(() => { vi.useRealTimers() })

test('a permission of the demo shop ends after its ledgers, 5 seconds each', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  state.permit = { agent: 'agent', shop: 'demo', limit: 50n, until: 1100 }
  const { permit } = await readWallet(visit)
  expect(permit).toEqual({ agent: 'agent', limit: 50n, left: 7n, ends: new Date(NOW + 100 * 5 * 1000) })
})

test('a permission for another shop is not shown', async () => {
  state.permit = { agent: 'agent', shop: 'old-demo', limit: 50n, until: 1100 }
  expect((await readWallet(visit)).permit).toBeUndefined()
})

test('the orders go from the newest to the oldest, each with what it set aside', async () => {
  Object.assign(state, { mailboxes: ['first', 'second'], limits: { first: 11n, second: 22n } })
  expect((await readWallet(visit)).orders).toEqual([{ mailbox: 'second', limit: 22n }, { mailbox: 'first', limit: 11n }])
})

const bought = () => state.sent.filter(({ method }) => method === 'transfer')

test('the pocket is filled only below twice the deposit, with 100 test USDC', async () => {
  state.money = 2n * EMILY_DEPOSIT
  await fillPocket(visit)
  expect(bought()).toEqual([])
  state.money = 2n * EMILY_DEPOSIT - 1n
  await fillPocket(visit)
  expect(bought()).toHaveLength(1)
  expect(bought()[0]!.args.slice(1)).toEqual(['me', 100_0000000n])
})

test('a limit needs an account or a contract address', async () => {
  await expect(giveLimit(visit, 'not an address', 5n, 1, say)).rejects.toBeInstanceOf(BadAddress)
  state.money = 10n
  await expect(giveLimit(visit, Keypair.random().publicKey(), 5n, 1, say)).resolves.toBe('done')
  await expect(giveLimit(visit, StrKey.encodeContract(new Uint8Array(32).fill(9) as Buffer), 5n, 1, say)).resolves.toBe('done')
})

test('a limit lasts 17,280 ledgers a day from the last ledger', async () => {
  state.money = 10n
  await giveLimit(visit, Keypair.random().publicKey(), 5n, 2, say)
  const [, , call, { money }] = state.asked[0] as [unknown, unknown, { args: unknown[] }, { money: unknown }]
  const until = 1000 + 2 * 17_280
  expect(call.args[4]).toBe(until)
  expect(money).toEqual({ from: 'me', to: 'permit', limit: 5n, until })
})

test('stopping a limit leaves an allowance of nothing', async () => {
  await stopLimit(visit, say)
  expect((state.asked[0]![3] as { money: unknown }).money).toEqual({ from: 'me', to: 'permit', limit: 0n, until: 0 })
})

test('the practice agent is busy only while it buys', async () => {
  expect(isBuying()).toBe(false)
  state.money = EMILY_DEPOSIT
  const going = practiceBuy(memory())
  expect(isBuying()).toBe(true)
  await going
  expect(isBuying()).toBe(false)
})

test('with exactly one deposit nothing is bought first, and the spot is shared 0, seat of Emily', async () => {
  state.money = EMILY_DEPOSIT
  const remembered: unknown[] = []
  await practiceBuy(memory(remembered))
  expect(bought()).toEqual([])
  const buy = state.sent.find(({ method }) => method === 'buy')!
  expect(buy.args.slice(2)).toEqual([0, EMILY, EMILY_DEPOSIT])
  expect(remembered).toEqual([undefined])
  state.money = EMILY_DEPOSIT - 1n
  await practiceBuy(memory())
  expect(bought()).toHaveLength(1)
})

test('it tries 4 spots at most when others take them first', async () => {
  state.money = EMILY_DEPOSIT
  const remembered: unknown[] = []
  state.fails = [new errors.Failed('1'), new errors.Failed('2'), new errors.Failed('3')]
  expect((await practiceBuy(memory(remembered))).hash).toMatch(/^buy-/)
  expect(state.sent.filter(({ method }) => method === 'buy')).toHaveLength(4)
  // Nothing is left in doubt after any of the four.
  expect(remembered).toEqual([undefined, undefined, undefined, undefined])
  state.sent = []
  state.fails = [new errors.Failed('1'), new errors.Failed('2'), new errors.Failed('3'), new errors.Failed('4')]
  await expect(practiceBuy(memory())).rejects.toThrow('4')
  expect(state.sent.filter(({ method }) => method === 'buy')).toHaveLength(4)
})
