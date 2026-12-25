import { Keypair, Networks, scValToNative, StrKey, type xdr } from '@stellar/stellar-sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { PIECES } from '../purchase/demo'
import { money } from '../purchase/money'
import { depositFor, GROUP_DEPOSIT, groupsOf, MINE, OWN_TIERS, spotsOf } from '../purchase/own'
import type { Visit } from '../store'

const contract = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n))
const [nestra, usdc, person] = [contract(1), contract(2), contract(3)]
const sent = vi.hoisted(() => ({ list: [] as { by: string; what: string; args?: unknown[] }[], campaign: undefined as unknown, waiting: undefined as bigint | undefined, fails: [] as Error[] }))

vi.mock('./network', () => ({ network: { rpc: 'https://rpc.test', passphrase: Networks.TESTNET, nestra, usdc, usdcIssuer: Keypair.random().publicKey() } }))
vi.mock('./account', () => ({
  sendAs: async (account: { address: string }, _payer: string, call: { method: string; args: xdr.ScVal[] }, moneyCall?: { method: string; args: xdr.ScVal[] }) => {
    sent.list.push({ by: account.address, what: `fingerprint ${call.method}`, args: moneyCall && [moneyCall.method, ...moneyCall.args.map((arg) => scValToNative(arg))] })
    return 'hash-take'
  },
}))
vi.mock('./client', async (original) => ({
  ...(await original<typeof import('./client')>()),
  fund: async (who: string) => { sent.list.push({ by: who, what: 'fund' }) },
  trustUsdc: async (signer: Keypair) => { sent.list.push({ by: signer.publicKey(), what: 'trust' }); return 'hash-trust' },
  buyUsdc: async (signer: Keypair, xlm: string, atLeast: string) => { sent.list.push({ by: signer.publicKey(), what: 'buy', args: [xlm, atLeast] }) },
  read: async (_: string, { method }: { method: string }) => {
    const answer = method === 'get' ? sent.campaign : sent.waiting
    if (answer === undefined) throw new (await original<typeof import('./client')>()).NoAnswer(method)
    return answer
  },
  send: async (signer: Keypair, { method, args }: { method: string; args: xdr.ScVal[] }) => {
    if (method === 'create' && sent.fails.length) throw sent.fails.shift()
    sent.list.push({ by: signer.publicKey(), what: method, args: args.map((arg) => scValToNative(arg)) })
    if (method === 'settle') Object.assign(sent.campaign as object, { status: ['Settled', 390_000_000n] })
    return { hash: `hash-${method}`, value: method === 'create' ? 41 : undefined }
  },
}))

const { openOwn, readOffer, readOwn } = await import('./own')

const SHEET = { w: 1200, h: 800 }
const seats = spotsOf(groupsOf(PIECES, [0, 2]), money('3.50'))
const plan = { sheet: SHEET, placed: PIECES, seats, deposit: depositFor(seats, MINE), minutes: 24 * 60 }

beforeEach(() => { sent.list = []; sent.campaign = undefined; sent.waiting = undefined })
const visitor = (): Visit => ({ nestra, demo: contract(9), secret: Keypair.random().secret(), links: {} })

const other = contract(8)
const campaign = ({ status = 'Open', second = null as string | null, returned = 0n, ...rest }: { status?: string; second?: string | null; returned?: bigint; shared?: unknown } = {}) => ({
  tiers: OWN_TIERS.map(({ minUnits, price }) => ({ min_qty: minUnits, unit_price: price })), stock: 2, max_per_buyer: 1,
  deadline: 1_800n, delivery_secs: 3_600n, deliver_by: 0n, review_until: 0n, status: [status], orders: [{ buyer: contract(7), qty: 1, max_price: GROUP_DEPOSIT, returned: 0n, state: 0 }],
  shared: [{ seats: [{ plan: { weight: 60, work: 2n }, buyer: person, limit: 75n, returned, state: 0 }, { plan: { weight: 40, work: 1n }, buyer: second, limit: second ? 50n : 0n, returned: 0n, state: 0 }] }],
  ...rest,
})

afterEach(() => { vi.useRealTimers() })
const seat = (buyer: string | null, limit: bigint, returned = 0n, state = 0) => ({ plan: { weight: 50, work: 1n }, buyer, limit, returned, state })

test('a sheet with no spots is not full; one with its only spot taken is', async () => {
  sent.campaign = campaign({ shared: [{ seats: [] }] })
  expect((await readOwn(41, person)).told.full).toBe(false)
  sent.campaign = campaign({ shared: [{ seats: [seat(person, 75n)] }] })
  expect((await readOwn(41, person)).told.full).toBe(true)
})

test('the whole deposit came back only when something came back and it is all of it', async () => {
  sent.campaign = campaign({ status: 'Settled', shared: [{ seats: [seat(person, 1n, 1n)] }] })
  expect((await readOwn(41, person)).returned).toBe(1n)
  sent.campaign = campaign({ status: 'Settled', shared: [{ seats: [seat(person, 0n, 0n)] }] })
  expect((await readOwn(41, person)).returned).toBeUndefined()
})

test('somebody without a spot is never asked what comes back, and has nothing back and no state', async () => {
  sent.campaign = campaign({ status: 'Settled', second: other })
  sent.waiting = 5n
  expect((await readOwn(41, contract(20))).told).toMatchObject({ waiting: '0', back: '0', state: 0 })
})

test('the state of their own spot is told', async () => {
  sent.campaign = campaign({ status: 'Settled', shared: [{ seats: [seat(person, 75n, 3n, 2)] }] })
  sent.waiting = 0n
  expect((await readOwn(41, person)).told).toMatchObject({ back: '3', state: 2 })
})

test('an offer with exactly its stock taken is sold', async () => {
  sent.campaign = campaign({ second: other })
  expect((await readOffer(41))?.sold).toBe(true)
})

test('the closing date is counted from the current whole second', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(1_800_000_000_900)
  const told: [string, { deadline?: number }][] = []
  await openOwn(visitor(), plan, (step, what) => { told.push([step, what]) })
  expect(told.find(([step]) => step === 'create')![1].deadline).toBe(1_800_000_000 + 24 * 60 * 60)
})
