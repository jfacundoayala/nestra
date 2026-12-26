import { Keypair, StrKey } from '@stellar/stellar-sdk'
import { encodePaymentSignatureHeader } from '@x402/core/http'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/**
 * The same door for agents as agents.test.ts, with a few more knobs.
 * The door for agents when something fails halfway. The network and the x402
 * library are played by `chain`; the real ones are in e2e/agent.spec.ts.
 */
const MAILBOX = StrKey.encodeContract(new Uint8Array(32).fill(7) as Buffer)
const OTHER = StrKey.encodeContract(new Uint8Array(32).fill(9) as Buffer)
const REFUND = Keypair.random().publicKey()
const LINK = `https://nestra.test/api/agents/order?purchase=5&refund=${REFUND}`

const chain = vi.hoisted(() => ({
  /** Calls that fail, once each: 'get_order', 'enter'… */
  down: [] as string[], sent: [] as string[], prepared: 0, saved: undefined as unknown,
  isIn: false, taken: false, paid: 200_000_000n, owner: '', mailbox: 0n, status: 'Open', returned: 0n, ready: 0n,
  /** Someone else takes the spot while this agent pays. */
  late: false,
  shop: 'demo',
  valid: true, settle: { success: true, transaction: 'paid-tx' } as { success: boolean; transaction: string; errorReason?: string },
  after: [] as Promise<unknown>[],
  /** What the contract would give back now. */
  back: 0n,
  /** USDC the server sent on: from, to and amount. */
  transfers: [] as unknown[][],
  noTrust: false, deadline: 9_999_999_999n, stock: 5, buyer: undefined as string | undefined, orderOwner: undefined as string | undefined, gateSays: undefined as string | undefined,
  seen: [] as unknown[], required: undefined as unknown, ttl: undefined as unknown, calls: [] as [string, number][],
}))
const fails = vi.hoisted(() => (method: string) => {
  const at = chain.down.indexOf(method)
  if (at < 0) return
  chain.down.splice(at, 1)
  throw new Error('the network did not answer')
})

vi.mock('@vercel/functions', () => ({
  waitUntil: (work: Promise<unknown>) => chain.after.push(work),
  getCache: () => ({ get: async () => chain.saved ?? null, set: async (_: string, value: unknown, options: unknown) => { chain.saved = value; chain.ttl = options } }),
}))
vi.mock('@x402/stellar', () => ({ createEd25519Signer: () => ({}) }))
vi.mock('@x402/stellar/exact/facilitator', () => ({
  ExactStellarScheme: class {
    verify = async (_: unknown, required: unknown) => (chain.required = required, chain.valid ? { isValid: true } : { isValid: false, invalidReason: 'worthless' })
    settle = async () => {
      chain.sent.push('settle')
      if (chain.settle.success) chain.mailbox = 200_000_000n
      if (chain.late) chain.taken = true
      return { network: 'stellar:testnet', ...chain.settle }
    }
  },
}))
vi.mock('../src/stellar/contract', async (original) => ({ ...await original<object>(), orderArg: (order: unknown) => { chain.seen.push(order); return 'order' } }))
vi.mock('../src/stellar/visit', () => ({
  prepare: async () => { chain.prepared++; return 5 },
  finish: async () => { fails('finish'); chain.sent.push('finish') },
}))
vi.mock('../src/stellar/client', () => {
  class NoAnswer extends Error {}
  const same = (value: unknown) => value
  return {
    NoAnswer, address: same, u32: same, i128: same, fund: async () => {}, server: { httpClient: { interceptors: { request: { use: () => 0 } } } },
    // Circle's test USDC, the asset the live site asks for: the official client knows it as a dollar.
    net: { gate: 'gate', nestra: 'nestra', demo: 'demo', usdc: 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA', usdcIssuer: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5', rpc: '', friendbot: 'https://friendbot.test', explorer: '' },
    read: async (_: string, { contract, method }: { contract: string; method: string }) => {
      fails(method)
      if (method === 'address_of') return chain.gateSays ?? MAILBOX
      if (method === 'authorized') { if (chain.noTrust) throw new NoAnswer(); return true }
      if (method === 'claim') {
        if (chain.status === 'Open' || !chain.back) throw new NoAnswer()
        return chain.back
      }
      if (method === 'balance') return chain.mailbox
      if (method === 'get_order') {
        if (!StrKey.isValidContract(String(contract))) throw new Error('not a contract')
        return { purchase: 5, shared: 0, seat: 2, limit: chain.paid, owner: chain.orderOwner ?? (chain.owner || REFUND), refund: chain.owner || REFUND }
      }
      const seat = { buyer: chain.buyer ?? (chain.isIn ? MAILBOX : chain.taken ? OTHER : null), limit: chain.paid, returned: chain.returned, state: 0 }
      return { supplier: chain.shop, status: [chain.status], stock: chain.stock, deadline: chain.deadline, review_until: chain.ready, orders: [], shared: [{ seats: [seat, seat, seat] }] }
    },
    send: async (_: unknown, { method, args }: { method: string; args: unknown[] }) => {
      chain.calls.push([method, Date.now()])
      fails(method)
      chain.sent.push(method)
      if (method === 'transfer') chain.transfers.push(args)
      if (method === 'enter') {
        const enough = chain.mailbox >= 200_000_000n && !chain.taken
        chain.mailbox = 0n
        if (enough) chain.isIn = chain.taken = true
        return { hash: 'enter-tx', value: enough }
      }
      if (method === 'settle') [chain.status, chain.back] = ['Settled', 53_152_000n]
      if (method === 'collect') {
        const value = chain.back
        chain.returned += value
        chain.back = 0n
        return { hash: 'collect-tx', value }
      }
      if (method === 'ready') chain.ready = 1n
      return { hash: `${method}-tx`, value: 53_152_000n }
    },
  }
})

const { handle } = await import('./agents')
const { isFree, openPurchase } = await import('./agent-purchase')
const { kept } = await import('./agent-server')
const payment = encodePaymentSignatureHeader({ x402Version: 2, payload: {}, accepted: {} } as never)
const get = async (paying = false, url = LINK) => {
  const answer = await handle(new Request(url, { headers: paying ? { 'PAYMENT-SIGNATURE': payment } : {} }))
  return { status: answer.status, headers: answer.headers, body: await answer.json() as Record<string, string> }
}
const later = () => Promise.all(chain.after)

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  Object.assign(chain, { noTrust: false, deadline: 9_999_999_999n, stock: 5, buyer: undefined, orderOwner: undefined, gateSays: undefined, seen: [], required: undefined, ttl: undefined, calls: [], saved: undefined, down: [], sent: [], isIn: false, taken: false, paid: 200_000_000n, owner: '', late: false, shop: 'demo', mailbox: 0n, status: 'Open', returned: 0n, ready: 0n, valid: true, settle: { success: true, transaction: 'paid-tx' }, after: [], back: 0n, transfers: [] })
})

afterEach(() => { vi.useRealTimers() })
const link = (query: string) => `https://nestra.test/api/agents/order?${query}`

test('the purchase number must be a whole number from 0 to 4,294,967,295', async () => {
  for (const purchase of ['-1', '4294967296', '1.5', 'x']) {
    const { status, body } = await get(false, link(`purchase=${purchase}&refund=${REFUND}`))
    expect([status, body.error], purchase).toEqual([400, 'purchase: a number from /api/agents'])
  }
  for (const purchase of ['0', '4294967295']) expect((await get(false, link(`purchase=${purchase}&refund=${REFUND}`))).status, purchase).toBe(402)
})

test('refund and owner must be Stellar addresses', async () => {
  expect((await get(false, link('purchase=5&refund=nope'))).body.error).toMatch(/^refund:/)
  expect((await get(false, link(`purchase=5&refund=${REFUND}&owner=nope`))).body.error).toMatch(/^owner:/)
})

test('the order is for the spot of Emily in the first shared sheet, with her deposit', async () => {
  await get()
  expect(chain.seen[0]).toEqual({ purchase: 5, shared: 0, seat: 2, limit: 200_000_000n, owner: REFUND, refund: REFUND })
})

test('the price asks for an exact payment valid for 60 seconds, with the fees paid by the server', async () => {
  const { status, body } = await get()
  expect(status).toBe(402)
  expect((body as unknown as { accepts: { maxTimeoutSeconds: number; extra: object }[] }).accepts[0]).toMatchObject({ maxTimeoutSeconds: 60, extra: { areFeesSponsored: true } })
})

test('a refund address that cannot receive USDC is refused before asking for money', async () => {
  chain.noTrust = true
  const { status, body } = await get()
  expect([status, body.error]).toEqual([400, 'refund: that address cannot receive USDC yet. Create a USDC trustline for it first. Nothing was charged.'])
})

test('a payment refused without a reason says that it did not go through', async () => {
  chain.settle = { success: false, transaction: '' }
  const { status, body } = await get(true)
  expect([status, body.error]).toEqual([402, 'The payment did not go through. This request did not charge you anything. If you had already paid, open this same link again: you will not pay twice.'])
})

test('a seat held by an account that is not a contract is not an order of ours', async () => {
  chain.buyer = REFUND
  expect((await get()).status).toBe(410)
})

test('an order with another owner, even with the same refund address, is not shown', async () => {
  Object.assign(chain, { isIn: true, taken: true, orderOwner: OTHER })
  expect((await get()).status).not.toBe(200)
})

test('a mailbox that our gate did not make is not shown', async () => {
  Object.assign(chain, { isIn: true, taken: true, gateSays: OTHER })
  expect((await get()).status).not.toBe(200)
})

test('money that arrives in a mailbox already in is put in, however little', async () => {
  Object.assign(chain, { isIn: true, taken: true, mailbox: 0n })
  await get()
  expect(chain.sent).not.toContain('enter')
  chain.mailbox = 1n
  await get()
  expect(chain.sent).toContain('enter')
})

test('a crumb that arrived before paying goes back, and the order goes on', async () => {
  chain.mailbox = 1n
  const { status, body } = await get()
  expect(chain.sent[0]).toBe('enter')
  expect([status, body.error]).toEqual([402, expect.stringMatching(/^An earlier payment was smaller than the deposit/)])
})

test('a whole deposit that arrived when the spot was gone is returned with 409', async () => {
  Object.assign(chain, { mailbox: 200_000_000n, taken: true })
  expect((await get()).status).toBe(409)
})

test('a spot is free only with at least 2 minutes left to get in', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(1_000_000_000_000)
  chain.deadline = 1_000_000_120n
  expect(await isFree(5)).toBe(true)
  chain.deadline = 1_000_000_119n
  expect(await isFree(5)).toBe(false)
})

test('a spot is not free in another shop, in a closed purchase or when the stock is sold', async () => {
  chain.shop = 'another'
  expect(await isFree(5)).toBe(false)
  chain.shop = 'demo'
  chain.status = 'Settled'
  expect(await isFree(5)).toBe(false)
  chain.status = 'Open'
  chain.stock = 0
  expect(await isFree(5)).toBe(false)
})

test('the open purchase kept in memory is used while it is free, and a new one is kept for 20 days', async () => {
  kept.open = 5
  chain.saved = 9
  expect(await openPurchase()).toBe(5)
  kept.open = undefined
  chain.saved = undefined
  chain.taken = true
  await openPurchase()
  expect(chain.ttl).toEqual({ ttl: 20 * 86_400 })
  kept.open = undefined
})

test('getting it ready is tried 3 times, 1 and then 2 seconds apart', async () => {
  vi.useFakeTimers()
  Object.assign(chain, { isIn: true, taken: true, status: 'Settled', down: ['ready', 'ready'] })
  const answer = get()
  await vi.advanceTimersByTimeAsync(10_000)
  await answer
  await later()
  const tries = chain.calls.filter(([method]) => method === 'ready').map(([, at]) => at)
  expect(tries.slice(1).map((at, i) => at - tries[i]!)).toEqual([1000, 2000])
  expect(chain.sent).toContain('finish')
})

test('after 3 failures it stops', async () => {
  vi.useFakeTimers()
  Object.assign(chain, { isIn: true, taken: true, status: 'Settled', down: ['ready', 'ready', 'ready'] })
  const answer = get()
  await vi.advanceTimersByTimeAsync(10_000)
  await answer
  await later()
  expect(chain.calls.filter(([method]) => method === 'ready')).toHaveLength(3)
  expect(chain.sent).not.toContain('finish')
})

test('once this visit got it ready, a failed finish is tried again', async () => {
  vi.useFakeTimers()
  Object.assign(chain, { isIn: true, taken: true, status: 'Settled', down: ['finish'] })
  const answer = get()
  await vi.advanceTimersByTimeAsync(10_000)
  await answer
  await later()
  expect(chain.sent.filter((step) => step === 'ready')).toHaveLength(1)
  expect(chain.sent).toContain('finish')
})

test('the smallest change is collected', async () => {
  Object.assign(chain, { isIn: true, taken: true, status: 'Settled', back: 1n })
  expect((await get()).body.change).toBe('0.00 USDC')
  expect(chain.sent).toContain('collect')
})

test('nothing is got ready for an order that came undone or that is already ready', async () => {
  Object.assign(chain, { isIn: true, taken: true, status: 'Settled', returned: 200_000_000n })
  await get()
  expect(chain.after).toHaveLength(0)
  Object.assign(chain, { returned: 0n, ready: 1n })
  await get()
  expect(chain.after).toHaveLength(0)
})
