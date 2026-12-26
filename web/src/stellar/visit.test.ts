import { beforeEach, expect, test, vi } from 'vitest'
import { EMILY_DEPOSIT, EMILY_REFUND, snapshot } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { isPast } from '../past'
import type { Step } from '../store'

/** What the contract answers. The real one is in e2e/chain.spec.ts. */
const contract = vi.hoisted(() => ({ campaign: {} as object, quote: 0n as bigint | undefined, claim: 0n, down: '', /** What goes wrong each time something is sent. */ fails: [] as Error[], sent: 0, /** The USDC of the demo and whether the exchange sells more. */ pot: 9_000_0000000n, noExchange: false }))
class NoAnswer extends Error {}
class Unsure extends Error {}
/** What is about to leave, said the moment before. */
interface Options { leaving?: (sent: { hash: string; until: number }) => void }
vi.mock('./account', () => ({ sendAs: async (_account: object, _payer: string, _call: object, { leaving }: Options) => { leaving?.({ hash: 'signed', until: 9 }); return 'signed' } }))
vi.mock('./find', () => ({}))
vi.mock('./client', () => ({
  address: (value: string) => value, u32: (value: number) => value, i128: (value: bigint) => value, net: { nestra: 'nestra' }, NoAnswer, Unsure, variant: (value: string) => value, fund: async () => {},
  buyUsdc: async () => { if (contract.noExchange) throw new Error('the exchange sold nothing') },
  send: async (_signer: object, _call: object, { leaving }: Options = {}) => {
    leaving?.({ hash: 'hash', until: 9 })
    contract.sent++
    const error = contract.fails.shift()
    if (error) throw error
    return { hash: 'hash', value: 7 }
  },
  read: async (_: string, { method }: { method: string }) => {
    if (contract.down === method) throw new Error('the network did not answer')
    if (method === 'balance') return contract.pot
    if (method === 'claim' && !contract.claim) throw new NoAnswer('nothing to claim')
    return { get: contract.campaign, quote: contract.quote, claim: contract.claim }[method]
  },
}))
const { advance, newKey, prepare, readStep, shut } = await import('./visit')

const visit = { nestra: 'nestra', demo: 'demo', secret: newKey(), account: { address: 'emily', credential: '' }, id: 7, links: {} }
const [HELD, DISPUTED, PAID, REFUNDED] = [0, 1, 2, 3]
/** Emily's spot in a purchase: how it stands, what already came back, and what would come back now. */
function spot(status: string, state: number, returned = 0n, claim = 0n, reviewUntil = 0n, buyer: string | null = 'emily') {
  const seat = { buyer, limit: EMILY_DEPOSIT, returned, state }
  Object.assign(contract, { campaign: { status: [status], review_until: reviewUntil, shared: [{ seats: [seat, seat, seat] }] }, quote: withFee(snapshot(!!buyer).price), claim, down: '' })
}
const step = async () => (await readStep(visit)).step
const REST = EMILY_DEPOSIT - EMILY_REFUND
beforeEach(() => spot('Open', HELD))

test('A1: the screen follows each moment of the contract', async () => {
  const moments: [Step, Parameters<typeof spot>][] = [
    ['none', ['Open', HELD, 0n, 0n, 0n, null]],
    ['deposited', ['Open', HELD]],
    ['closed', ['Settled', HELD, 0n, EMILY_REFUND]],
    ['refunded', ['Settled', HELD, EMILY_REFUND]],
    ['ready', ['Settled', HELD, EMILY_REFUND, 0n, 9n]],
    ['reported', ['Settled', DISPUTED, EMILY_REFUND, 0n, 9n]],
    ['picked', ['Settled', PAID, EMILY_REFUND, 0n, 9n]],
  ]
  for (const [is, args] of moments) {
    spot(...args)
    expect(await step()).toBe(is)
  }
})

test('W2: a purchase that came undone never looks ready to pick up', async () => {
  const undone: [string, Parameters<typeof spot>][] = [
    ['the arbiter agreed with her', ['Settled', REFUNDED, EMILY_REFUND, REST, 9n]],
    ['nobody decided in time', ['Settled', DISPUTED, EMILY_REFUND, REST, 9n]],
    ['the shop did not deliver', ['Settled', HELD, EMILY_REFUND, REST]],
    ['the shop did not deliver, and she had taken nothing back', ['Settled', HELD, 0n, EMILY_DEPOSIT]],
    ['the group did not fill up', ['Failed', HELD, 0n, EMILY_DEPOSIT]],
  ]
  for (const [why, args] of undone) {
    spot(...args)
    if (args[0] === 'Failed') contract.quote = undefined
    expect(await step(), why).toBe('undone')
  }
  spot('Settled', REFUNDED, EMILY_DEPOSIT, 0n, 9n)
  expect(await step()).toBe('returned')
})

test('the page knows until when she can report a problem, and only once the shop says it is ready', async () => {
  spot('Settled', HELD, EMILY_REFUND)
  expect(await readStep(visit)).toEqual({ step: 'refunded', reviewUntil: undefined })
  spot('Settled', HELD, EMILY_REFUND, 0n, 1_300n)
  expect(await readStep(visit)).toEqual({ step: 'ready', reviewUntil: 1300 })
  // The contract refuses a problem from this second on, so the page stops offering it then.
  const { reviewUntil } = await readStep(visit)
  expect([1_299_999, 1_300_000, 1_300_001].map((now) => isPast(reviewUntil, now))).toEqual([false, true, true])
})

test('a purchase that closed before she paid in is over for her, and one she is in never is', async () => {
  const month = 29 * 86_400
  const when = (status: string, buyer: string | null, deadline: number) => { spot(status, HELD, 0n, 0n, 0n, buyer); Object.assign(contract.campaign, { deadline: BigInt(Math.floor(Date.now() / 1000) + deadline) }); return shut(visit) }
  expect(await when('Open', null, month)).toBe(false)
  expect(await when('Open', null, -1)).toBe(true)
  expect(await when('Settled', 'someone else', month)).toBe(true)
  expect(await when('Open', 'emily', -1)).toBe(false)
  expect(await when('Settled', 'emily', -1)).toBe(false)
})

test('what comes back is said as the contract has it, also when the purchase came undone with the page open', async () => {
  const said: unknown[] = []
  spot('Settled', HELD, 0n, EMILY_DEPOSIT)
  await advance(visit, 'refunded', (what, values) => said.push([what, values]))
  expect(said).toEqual([['doingBack', { amount: EMILY_DEPOSIT }]])
})

test('if the shop is paid before she takes her change, she can still take it', async () => {
  // Anyone can call `release` once the time to report is over, even if she has not come back yet.
  spot('Settled', PAID, 0n, EMILY_REFUND, 9n)
  expect(await step()).toBe('closed')
  spot('Settled', PAID, EMILY_REFUND, 0n, 9n)
  expect(await step()).toBe('picked')
})

test('while everything comes back, the page names what is on its way and not what she put in', async () => {
  for (const [returned, left] of [[EMILY_REFUND, REST], [0n, EMILY_DEPOSIT]] as const) {
    spot('Settled', REFUNDED, returned, left, 9n)
    const say = vi.fn()
    await advance(visit, 'returned', say)
    expect(say.mock.calls).toEqual([['doingBack', { amount: left }]])
  }
})

test('each step of Emily is written down before it leaves, with a fingerprint and without one', async () => {
  const noted: unknown[] = []
  const note = ({ contract: where, method }: { contract: string; method: string }, step: string, purchase: number, buyer?: string) => ({ hash }: { hash: string }) => { noted.push([where, method, step, purchase, buyer, hash]) }
  contract.fails = [Object.assign(new Error('no answer'), { name: 'Unsure' })]
  await expect(advance({ ...visit, account: undefined }, 'closed', undefined, note)).rejects.toThrow('no answer')
  expect(await advance(visit, 'deposited', undefined, note)).toBe('signed')
  expect(noted).toEqual([['nestra', 'settle', 'closed', 7, expect.any(String), 'hash'], ['nestra', 'take', 'deposited', 7, 'emily', 'signed']])
})

test('a network that does not answer is not an answer', async () => {
  for (const down of ['get', 'quote', 'claim']) {
    spot('Settled', REFUNDED, EMILY_REFUND, REST, 9n)
    contract.down = down
    await expect(step(), down).rejects.toThrow('did not answer')
  }
})

test('if the contract ever gave another price, the page would stop', async () => {
  contract.quote = 1n
  await expect(step()).rejects.toThrow('the contract says 1')
})

test('two visits that collide are tried again, and one without an answer is not sent twice', async () => {
  Object.assign(contract, { sent: 0, fails: [new Error('somebody took that number')] })
  expect(await prepare(visit)).toBe(7)
  expect(contract.sent).toBe(2)
  Object.assign(contract, { sent: 0, fails: [new Unsure('no answer')] })
  await expect(prepare(visit)).rejects.toThrow('no answer')
  expect(contract.sent).toBe(1)
})

test('a top-up that fails stops only a visit that the demo cannot pay for', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  Object.assign(contract, { noExchange: true, fails: [], pot: 284_7200000n })
  expect(await prepare(visit)).toBe(7)
  Object.assign(contract, { sent: 0, pot: 284_7199999n })
  await expect(prepare(visit)).rejects.toThrow('the exchange sold nothing')
  expect(contract.sent).toBe(0)
  vi.restoreAllMocks()
})
