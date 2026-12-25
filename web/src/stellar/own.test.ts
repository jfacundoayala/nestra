import { Keypair, Networks, scValToNative, StrKey, type xdr } from '@stellar/stellar-sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import { PIECES } from '../purchase/demo'
import { money } from '../purchase/money'
import { depositFor, OWN_STEPS, spotsOf } from '../purchase/own'
import type { Visit } from '../store'

const contract = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n))
const [nestra, usdc, person] = [contract(1), contract(2), contract(3)]
const sent = vi.hoisted(() => ({ list: [] as { by: string; what: string; args?: unknown[] }[], balance: 0n, campaign: undefined as unknown }))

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
  read: async (_: string, { method }: { method: string }) => (method === 'balance' ? sent.balance : method === 'get' ? sent.campaign : undefined),
  send: async (signer: Keypair, { method, args }: { method: string; args: xdr.ScVal[] }) => {
    sent.list.push({ by: signer.publicKey(), what: method, args: args.map((arg) => scValToNative(arg)) })
    return { hash: `hash-${method}`, value: method === 'create' ? 41 : method === 'open_shared' ? 0 : method === 'claim' ? 75n : undefined }
  },
}))

const { closeOwn, decimal, openOwn, ownCalls, readOwn, seatsArg, tiersArg } = await import('./own')
const { TIERS } = await import('../purchase/demo')

const SHEET = { w: 1200, h: 800 }
const seats = spotsOf(PIECES, money('3.50'))
const plan = { sheet: SHEET, placed: PIECES, seats, seat: 2, deposit: depositFor(seats, 2) }
const kinds = (args: xdr.ScVal[]) => args.map((arg) => arg.type)
const entries = (value: xdr.ScVal) => (value.type === 'scvMap' ? value.map ?? [] : [])
const items = (value: xdr.ScVal) => (value.type === 'scvVec' ? value.vec ?? [] : [])
const fields = (value: xdr.ScVal) => entries(value).map(({ key }) => scValToNative(key) as string)

beforeEach(() => { sent.list = []; sent.balance = 0n })

test('each spot goes to the contract as a SeatPlan: kept for nobody, with its area and its part of the cutting', () => {
  const arg = seatsArg(seats)
  expect(scValToNative(arg)).toEqual([
    { reserved: null, weight: 524_400, work: 21_000_000n },
    { reserved: null, weight: 209_760, work: 8_400_000n },
    { reserved: null, weight: 139_840, work: 5_600_000n },
  ])
  // A contract struct only reads its fields in alphabetical order.
  expect(items(arg)).toHaveLength(3)
  for (const seat of items(arg)) {
    expect(fields(seat)).toEqual(['reserved', 'weight', 'work'])
    expect(entries(seat).map(({ val }) => val.type)).toEqual(['scvVoid', 'scvU32', 'scvI128'])
  }
})

test('the example shop publishes the offer of the demo, and only the closing date is another', () => {
  const shop = Keypair.random().publicKey()
  const { contract: to, method, args } = ownCalls.create(shop, 1_800_000_600)
  expect([to, method]).toEqual([nestra, 'create'])
  expect(args.map((arg) => scValToNative(arg))).toEqual([shop, [{ min_qty: 3, unit_price: 420_000_000n }, { min_qty: 5, unit_price: 390_000_000n }], 5, 2, 1_800_000_600n, 604_800n])
  expect(kinds(args)).toEqual(['scvAddress', 'scvVec', 'scvU32', 'scvU32', 'scvU64', 'scvU64'])
  expect(fields(items(tiersArg(TIERS))[0]!)).toEqual(['min_qty', 'unit_price'])
})

test('the plan, the sheet and the spot somebody chose are what each call carries', () => {
  const layout = ownCalls.layout(PIECES, { w: 1830, h: 2750 })
  expect(layout.method).toBe('check_layout')
  expect(layout.args.map((arg) => scValToNative(arg))).toEqual([
    1830, 2750, 10,
    [{ h: 760, w: 690 }, { h: 456, w: 460 }, { h: 304, w: 460 }],
    [{ rotated: false, x: 10, y: 10 }, { rotated: false, x: 710, y: 10 }, { rotated: false, x: 710, y: 476 }],
  ])
  const open = ownCalls.openShared(41, seats)
  expect([open.method, kinds(open.args), scValToNative(open.args[0]!)]).toEqual(['open_shared', ['scvU32', 'scvVec'], 41])
  const take = ownCalls.take(41, 0, 2, person, 75_712_000n)
  expect(take.method).toBe('take')
  expect(take.args.map((arg) => scValToNative(arg))).toEqual([41, 0, 2, person, 75_712_000n])
  expect(kinds(take.args)).toEqual(['scvU32', 'scvU32', 'scvU32', 'scvAddress', 'scvI128'])
  expect(scValToNative(ownCalls.setWorkshop(41, person).args[1]!)).toBe(person)
  expect(ownCalls.claim(41, person).args.map((arg) => scValToNative(arg))).toEqual([41, person])
})

test('an amount is written for the market with its seven decimals', () => {
  expect([decimal(money('12.5')), decimal(1n), decimal(151_840_000n)]).toEqual(['12.5000000', '0.0000001', '15.1840000'])
})

test('without an account: the shop key does the shop, another key buys the USDC, and the browser key only takes the spot', async () => {
  const visit: Visit = { nestra, demo: contract(9), secret: Keypair.random().secret(), links: {} }
  const me = Keypair.fromSecret(visit.secret).publicKey()
  const told: [string, unknown][] = []
  await openOwn(visit, plan, (step, what) => told.push([step, what]))
  expect(told.map(([step]) => step)).toEqual([...OWN_STEPS])
  expect(told.map(([, what]) => what)).toEqual([
    { hash: 'hash-trust' }, { hash: 'hash-create', id: 41 }, { hash: 'hash-set_workshop' }, { hash: 'hash-check_layout' }, { hash: 'hash-open_shared' },
    { hash: 'hash-transfer', buyer: me }, { hash: 'hash-take' },
  ])
  const shop = sent.list[0]!.by
  expect(sent.list.slice(0, 6).map(({ by, what }) => [by === shop, what])).toEqual([[true, 'fund'], [true, 'trust'], [true, 'create'], [true, 'set_workshop'], [true, 'check_layout'], [true, 'open_shared']])
  // The shop is its own workshop.
  expect(sent.list[3]!.args).toEqual([41, shop])
  const [fundMe, trustMe, fundSeller, buy, give, take] = sent.list.slice(6)
  expect([fundMe!.by, fundMe!.what, trustMe!.by, trustMe!.what]).toEqual([me, 'fund', me, 'trust'])
  const seller = fundSeller!.by
  expect(new Set([shop, me, seller]).size).toBe(3)
  expect(buy).toEqual({ by: seller, what: 'buy', args: ['5000', decimal(plan.deposit)] })
  expect(give).toEqual({ by: seller, what: 'transfer', args: [seller, me, plan.deposit] })
  expect(take).toEqual({ by: me, what: 'take', args: [41, 0, 2, me, plan.deposit] })
  expect(sent.list).toHaveLength(12)
})

test('the whole deposit is brought even when the account holds test USDC, so the 20 USDC of the last spot demo are never spent here', async () => {
  const visit: Visit = { nestra, demo: contract(9), secret: Keypair.random().secret(), links: {} }
  for (const held of [plan.deposit, plan.deposit - 10n, money('20')]) {
    sent.list = []
    sent.balance = held
    const told: [string, { hash?: string }][] = []
    await openOwn(visit, plan, (step, what) => told.push([step, what]))
    expect(sent.list.find(({ what }) => what === 'buy')!.args).toEqual(['5000', decimal(plan.deposit)])
    expect(sent.list.find(({ what }) => what === 'transfer')!.args![2]).toBe(plan.deposit)
    expect(told.find(([step]) => step === 'money')![1].hash).toBe('hash-transfer')
  }
})

test('with a NESTRA account the fingerprint approves the spot and exactly its deposit, and nothing else is asked of it', async () => {
  const visit: Visit = { nestra, demo: contract(9), secret: Keypair.random().secret(), account: { address: person, credential: 'c' }, links: {} }
  await openOwn(visit, plan, () => {})
  const asked = sent.list.filter(({ by }) => by === person)
  expect(asked).toEqual([{ by: person, what: 'fingerprint take', args: ['transfer', person, nestra, plan.deposit] }])
  // An account that is a contract needs no trustline, so only the shop asks for one.
  expect(sent.list.filter(({ what }) => what === 'trust')).toHaveLength(1)
  expect(sent.list.find(({ what }) => what === 'transfer')!.args![1]).toBe(person)
})

const kept = (status: string, returned = 0n) => ({
  deadline: 1_800n, status: [status],
  shared: [{ seats: [{ plan: { weight: 60, work: 2n }, buyer: null, limit: 0n, returned: 0n, state: 0 }, { plan: { weight: 40, work: 1n }, buyer: person, limit: 75n, returned, state: 0 }] }],
})

test('what the contract keeps says which spot is theirs and what it already gave back', async () => {
  sent.campaign = kept('Open')
  expect(await readOwn(41, person)).toEqual({
    deadline: 1800, open: true, returned: 0n,
    stored: [{ weight: '60', work: '2', mine: false }, { weight: '40', work: '1', mine: true, limit: '75' }],
  })
  sent.campaign = kept('Failed', 75n)
  expect(await readOwn(41, person)).toMatchObject({ open: false, returned: 75n })
  // Somebody who is not in it has nothing there.
  expect(await readOwn(41, contract(8))).toMatchObject({ returned: 0n, stored: [{ mine: false }, { mine: false, limit: '75' }] })
})

test('getting the deposit back closes the offer once, and then only asks for the money', async () => {
  const visit: Visit = { nestra, demo: contract(9), secret: Keypair.random().secret(), links: {} }
  sent.campaign = kept('Open')
  expect(await closeOwn(visit, 41, person)).toEqual({ close: 'hash-settle', back: 'hash-claim', amount: 75n })
  expect(sent.list.map(({ what }) => what)).toEqual(['fund', 'settle', 'claim'])
  sent.list = []
  sent.campaign = kept('Failed') // somebody closed it before
  expect(await closeOwn(visit, 41, person)).toEqual({ close: undefined, back: 'hash-claim', amount: 75n })
  expect(sent.list.map(({ what }) => what)).toEqual(['fund', 'claim'])
})
