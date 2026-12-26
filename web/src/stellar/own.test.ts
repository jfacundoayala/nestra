import { Keypair, Networks, scValToNative, StrKey, type xdr } from '@stellar/stellar-sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import { PIECES } from '../purchase/demo'
import { money } from '../purchase/money'
import { depositFor, GROUP_DEPOSIT, groupsOf, JOIN_STEPS, MINE, OWN_STEPS, OWN_TIERS, spotsOf, THEIRS } from '../purchase/own'
import type { Visit } from '../store'

const contract = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n))
const [nestra, usdc, person] = [contract(1), contract(2), contract(3)]
const sent = vi.hoisted(() => ({ list: [] as { by: string; what: string; args?: unknown[] }[], campaign: undefined as unknown, waiting: undefined as bigint | undefined, fails: [] as Error[], down: '' }))

vi.mock('./network', () => ({ network: { rpc: 'https://rpc.test', passphrase: Networks.TESTNET, nestra, usdc, usdcIssuer: Keypair.random().publicKey() } }))
/** What is about to leave, said the moment before. */
interface Options { leaving?: (sent: { hash: string; until: number }) => void }
vi.mock('./account', () => ({
  sendAs: async (account: { address: string }, _payer: string, call: { method: string; args: xdr.ScVal[] }, { money, leaving }: Options & { money?: { method: string; args: xdr.ScVal[] } }) => {
    leaving?.({ hash: 'hash-take', until: 9 })
    sent.list.push({ by: account.address, what: `fingerprint ${call.method}`, args: money && [money.method, ...money.args.map((arg) => scValToNative(arg))] })
    return 'hash-take'
  },
}))
vi.mock('./client', async (original) => ({
  ...(await original<typeof import('./client')>()),
  fund: async (who: string) => { sent.list.push({ by: who, what: 'fund' }) },
  trustUsdc: async (signer: Keypair) => { sent.list.push({ by: signer.publicKey(), what: 'trust' }); return 'hash-trust' },
  buyUsdc: async (signer: Keypair, xlm: string, atLeast: string) => { sent.list.push({ by: signer.publicKey(), what: 'buy', args: [xlm, atLeast] }) },
  read: async (_: string, { method }: { method: string }) => {
    if (sent.down === 'read' && sent.list.some(({ what }) => what === 'settle')) throw new Error('down')
    const answer = method === 'get' ? sent.campaign : sent.waiting
    if (answer === undefined) throw new (await original<typeof import('./client')>()).NoAnswer(method)
    return answer
  },
  send: async (signer: Keypair, { method, args }: { method: string; args: xdr.ScVal[] }, { leaving }: Options = {}) => {
    leaving?.({ hash: `hash-${method}`, until: 9 })
    if (method === 'create' && sent.fails.length) throw sent.fails.shift()
    if (method === sent.down) throw new (await original<typeof import('./client')>()).Unsure(`hash-${method}`)
    sent.list.push({ by: signer.publicKey(), what: method, args: args.map((arg) => scValToNative(arg)) })
    if (method === 'settle') Object.assign(sent.campaign as object, { status: ['Settled', 390_000_000n] })
    return { hash: `hash-${method}`, value: method === 'create' ? 41 : undefined }
  },
}))

const { closeOwn, decimal, joinOwn, openOwn, ownCalls, readOffer, readOwn, readyOwn, sayOwn, seatsArg, takeAgain, tiersArg } = await import('./own')

const SHEET = { w: 1200, h: 800 }
const seats = spotsOf(groupsOf(PIECES, [0, 2]), money('3.50'))
const plan = { sheet: SHEET, placed: PIECES, seats, deposit: depositFor(seats, MINE), minutes: 24 * 60 }
const kinds = (args: xdr.ScVal[]) => args.map((arg) => arg.type)
const entries = (value: xdr.ScVal) => (value.type === 'scvMap' ? value.map ?? [] : [])
const items = (value: xdr.ScVal) => (value.type === 'scvVec' ? value.vec ?? [] : [])
const fields = (value: xdr.ScVal) => entries(value).map(({ key }) => scValToNative(key) as string)

beforeEach(() => { sent.list = []; sent.campaign = undefined; sent.waiting = undefined; sent.down = '' })
const visitor = (): Visit => ({ nestra, demo: contract(9), secret: Keypair.random().secret(), links: {} })
const keyOf = ({ secret }: Visit) => Keypair.fromSecret(secret).publicKey()

test('each spot goes to the contract as a SeatPlan: kept for nobody, with its area and its part of the cutting', () => {
  const arg = seatsArg(seats)
  expect(scValToNative(arg)).toEqual([
    { reserved: null, weight: 664_240, work: 26_600_000n },
    { reserved: null, weight: 209_760, work: 8_400_000n },
  ])
  // A contract struct only reads its fields in alphabetical order.
  expect(items(arg)).toHaveLength(2)
  for (const seat of items(arg)) {
    expect(fields(seat)).toEqual(['reserved', 'weight', 'work'])
    expect(entries(seat).map(({ val }) => val.type)).toEqual(['scvVoid', 'scvU32', 'scvI128'])
  }
})

test('the example shop publishes two sheets, one for each buyer, and has an hour after the closing date', () => {
  const shop = Keypair.random().publicKey()
  const { contract: to, method, args } = ownCalls.create(shop, 1_800_000_600)
  expect([to, method]).toEqual([nestra, 'create'])
  expect(args.map((arg) => scValToNative(arg))).toEqual([shop, [{ min_qty: 1, unit_price: 420_000_000n }, { min_qty: 2, unit_price: 390_000_000n }], 2, 1, 1_800_000_600n, 3_600n])
  expect(kinds(args)).toEqual(['scvAddress', 'scvVec', 'scvU32', 'scvU32', 'scvU64', 'scvU64'])
  expect(fields(items(tiersArg(OWN_TIERS))[0]!)).toEqual(['min_qty', 'unit_price'])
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
  const take = ownCalls.take(41, 0, 1, person, 75_712_000n)
  expect(take.method).toBe('take')
  expect(take.args.map((arg) => scValToNative(arg))).toEqual([41, 0, 1, person, 75_712_000n])
  expect(kinds(take.args)).toEqual(['scvU32', 'scvU32', 'scvU32', 'scvAddress', 'scvI128'])
  expect(scValToNative(ownCalls.setWorkshop(41, person).args[1]!)).toBe(person)
  for (const call of [ownCalls.claim, ownCalls.confirm, ownCalls.dispute]) expect(call(41, person).args.map((arg) => scValToNative(arg))).toEqual([41, person])
  expect([ownCalls.deliver(41).method, kinds(ownCalls.deliver(41).args)]).toEqual(['deliver', ['scvU32']])
  const join = ownCalls.join(41, person, GROUP_DEPOSIT)
  expect([join.method, join.args.map((arg) => scValToNative(arg)), kinds(join.args)]).toEqual(['join', [41, person, 1, 436_800_000n], ['scvU32', 'scvAddress', 'scvU32', 'scvI128']])
})

test('an amount is written for the market with its seven decimals', () => {
  expect([decimal(money('12.5')), decimal(1n), decimal(151_840_000n)]).toEqual(['12.5000000', '0.0000001', '15.1840000'])
})

test('without an account: the shop key does the shop, another key buys the other sheet and brings the USDC, and the browser key only takes the spot', async () => {
  const visit = visitor()
  const me = keyOf(visit)
  const told: [string, { shop?: string }][] = []
  const before = Math.floor(Date.now() / 1000)
  await openOwn(visit, plan, (step, what) => told.push([step, what]))
  expect(told.map(([step]) => step)).toEqual([...OWN_STEPS])
  const shop = sent.list[0]!.by
  expect(told.map(([, what]) => what)).toEqual([
    { hash: 'hash-trust', shop: expect.any(String) }, { hash: 'hash-create', id: 41, deadline: expect.any(Number) }, { hash: 'hash-set_workshop' }, { hash: 'hash-check_layout' }, { hash: 'hash-open_shared' },
    { hash: 'hash-join' }, { hash: 'hash-transfer', buyer: me }, { hash: 'hash-take' },
  ])
  // Without this key nobody could say that the pieces are ready.
  expect(Keypair.fromSecret(told[0]![1].shop!).publicKey()).toBe(shop)
  const bank = sent.list[6]!.by
  expect(new Set([shop, me, bank]).size).toBe(3)
  expect(sent.list.map(({ by, what }) => [by === shop ? 'shop' : by === bank ? 'bank' : 'me', what])).toEqual([
    ['shop', 'fund'], ['shop', 'trust'], ['shop', 'create'], ['shop', 'set_workshop'], ['shop', 'check_layout'], ['shop', 'open_shared'],
    ['bank', 'fund'], ['bank', 'buy'], ['bank', 'join'], ['me', 'fund'], ['me', 'trust'], ['bank', 'transfer'], ['me', 'take'],
  ])
  const args = (what: string) => sent.list.find((one) => one.what === what)!.args
  expect(args('set_workshop')).toEqual([41, shop]) // the shop is its own workshop
  // The offer closes when whoever opens it chose, here a day later, and the page is told the same date the contract got.
  const deadline = (told[1]![1] as { deadline: number }).deadline
  expect(deadline - before).toBeGreaterThanOrEqual(86_400)
  expect(deadline - before).toBeLessThan(86_400 + 60)
  expect(args('create')?.[4]).toBe(BigInt(deadline))
  expect(args('buy')).toEqual(['5000', decimal(plan.deposit + GROUP_DEPOSIT)])
  expect(args('join')).toEqual([41, bank, 1, GROUP_DEPOSIT])
  // The whole deposit is brought each time, so the 20 USDC of the last spot demo are never spent here.
  expect(args('transfer')).toEqual([bank, me, plan.deposit])
  expect(args('take')).toEqual([41, 0, MINE, me, plan.deposit])
})

test('whoever comes with the link only brings their deposit and takes the spot that was left', async () => {
  const visit = visitor()
  const me = keyOf(visit)
  const deposit = depositFor(seats, THEIRS)
  const told: string[] = []
  await joinOwn(visit, 41, deposit, (step) => told.push(step))
  expect(told).toEqual(JOIN_STEPS)
  expect(sent.list.map(({ what }) => what)).toEqual(['fund', 'buy', 'fund', 'trust', 'transfer', 'take'])
  expect(sent.list.at(-1)).toEqual({ by: me, what: 'take', args: [41, 0, THEIRS, me, deposit] })
})

test('with a NESTRA account the fingerprint approves the spot and exactly its deposit, and nothing else is asked of it', async () => {
  const visit = { ...visitor(), account: { address: person, credential: 'c' } }
  await openOwn(visit, plan, () => {})
  const asked = sent.list.filter(({ by }) => by === person)
  expect(asked).toEqual([{ by: person, what: 'fingerprint take', args: ['transfer', person, nestra, plan.deposit] }])
  // An account that is a contract needs no trustline, so only the shop asks for one.
  expect(sent.list.filter(({ what }) => what === 'trust')).toHaveLength(1)
  expect(sent.list.find(({ what }) => what === 'transfer')!.args![1]).toBe(person)
})

test('the deposit says what it is doing, and closing names the change it takes out', async () => {
  const said: unknown[] = []
  const say = (...what: unknown[]) => { said.push(what) }
  await joinOwn(visitor(), 41, 5n, () => {}, say)
  expect(said).toEqual([['ownStepMoney'], ['doingDeposit', { deposit: 5n }]])
  said.length = 0
  Object.assign(sent, { campaign: campaign(), waiting: 3n })
  await closeOwn(visitor(), 41, person, () => {}, say)
  expect(said).toEqual([['doingClose'], ['doingBack', { amount: 3n }]])
})

test('confirming and reporting are signed by whoever deposited, and the shop only says that it is ready', async () => {
  const visit = visitor()
  const withAccount = { ...visit, account: { address: person, credential: 'c' } }
  await sayOwn(visit, 41, keyOf(visit), 'confirm')
  await sayOwn(withAccount, 41, person, 'report')
  // They made the account after depositing with the key: the deposit still belongs to the key.
  await sayOwn(withAccount, 41, keyOf(visit), 'report')
  const shop = Keypair.random()
  expect(await readyOwn(shop.secret(), 41)).toBe('hash-deliver')
  expect(sent.list.map(({ by, what }) => [by, what])).toEqual([[keyOf(visit), 'confirm'], [person, 'fingerprint dispute'], [keyOf(visit), 'dispute'], [shop.publicKey(), 'deliver']])
})

const other = contract(8)
const campaign = ({ status = 'Open', second = null as string | null, returned = 0n, ...rest } = {}) => ({
  tiers: OWN_TIERS.map(({ minUnits, price }) => ({ min_qty: minUnits, unit_price: price })), stock: 2, max_per_buyer: 1,
  deadline: 1_800n, delivery_secs: 3_600n, deliver_by: 0n, review_until: 0n, status: [status], orders: [{ buyer: contract(7), qty: 1, max_price: GROUP_DEPOSIT, returned: 0n, state: 0 }],
  shared: [{ seats: [{ plan: { weight: 60, work: 2n }, buyer: person, limit: 75n, returned, state: 0 }, { plan: { weight: 40, work: 1n }, buyer: second, limit: second ? 50n : 0n, returned: 0n, state: 0 }] }],
  ...rest,
})

test('what moves the money of the person is written down before it leaves, and the steps of the example people are not', async () => {
  const noted: unknown[] = []
  const note = (_: { method: string }, step: string, purchase: number, buyer?: string) => ({ hash }: { hash: string }) => { noted.push([step, purchase, buyer, hash]) }
  const [visit, shop] = [visitor(), Keypair.random()]
  const me = keyOf(visit)
  await openOwn(visit, plan, () => {}, undefined, note)
  await joinOwn({ ...visit, account: { address: person, credential: 'c' } }, 41, 5n, () => {}, undefined, note)
  await takeAgain(visit, { id: 41, seat: MINE, buyer: me, deposit: 5n }, () => {}, undefined, note)
  expect(noted.splice(0)).toEqual([['take', 41, me, 'hash-take'], ['take', 41, person, 'hash-take'], ['take', 41, me, 'hash-take']])
  Object.assign(sent, { campaign: campaign(), waiting: 3n })
  await closeOwn(visit, 41, person, () => {}, undefined, note)
  await readyOwn(shop.secret(), 41, note)
  await sayOwn(visit, 41, me, 'confirm', undefined, note)
  await sayOwn(visit, 41, me, 'report', undefined, note)
  expect(noted).toEqual([['close', 41, person, 'hash-settle'], ['back', 41, person, 'hash-claim'], ['ready', 41, undefined, 'hash-deliver'], ['confirm', 41, me, 'hash-confirm'], ['report', 41, me, 'hash-dispute']])
})

test('what the contract keeps says which spot is theirs, the price for everybody and what it already gave back', async () => {
  sent.campaign = campaign()
  expect(await readOwn(41, person)).toEqual({
    deadline: 1800,
    stored: [{ weight: '60', work: '2', mine: true, limit: '75' }, { weight: '40', work: '1', mine: false }],
    told: { status: 'Open', quote: '436800000', sold: false, full: false, waiting: '0', back: '0', state: 0, deliverBy: 0, reviewUntil: 0 },
  })
  // The second person fills the sheet: both are sold and the price drops for the example buyer too.
  sent.campaign = campaign({ second: other })
  expect((await readOwn(41, person)).told).toMatchObject({ quote: '405600000', sold: true, full: true })
  sent.campaign = campaign({ status: 'Settled', second: other })
  sent.waiting = 3n
  expect(await readOwn(41, other)).toMatchObject({ told: { waiting: '3', back: '0' }, stored: [{ mine: false }, { mine: true }] })
  // A part that came back is the change. The whole deposit means that the purchase is over for them.
  sent.waiting = undefined
  sent.campaign = campaign({ status: 'Settled', second: other, returned: 3n })
  expect(await readOwn(41, person)).toMatchObject({ told: { waiting: '0', back: '3' } })
  expect((await readOwn(41, person)).returned).toBeUndefined()
  sent.campaign = campaign({ status: 'Settled', returned: 75n })
  expect((await readOwn(41, person)).returned).toBe(75n)
})

test('the offer behind a link says which spots are taken, and a purchase that does not exist is not an error', async () => {
  expect(await readOffer(41)).toBeUndefined()
  sent.campaign = campaign()
  expect(await readOffer(41)).toEqual({
    open: true, sold: false, deadline: 1800, tiers: OWN_TIERS,
    stock: 2, most: 1, deliverySecs: 3600, whole: 1, sheets: 1,
    seats: [{ who: '0', weight: 60n, work: 2n, reserved: false, buyer: person }, { who: '1', weight: 40n, work: 1n, reserved: false }],
  })
})

test('the offer says when whoever asks already has a spot in it, with the browser key or with an account', async () => {
  const visit = visitor()
  sent.campaign = campaign({ second: keyOf(visit) })
  expect(await readOffer(41, visit)).toMatchObject({ yours: { seat: 1, buyer: keyOf(visit), limit: expect.stringMatching(/^\d+$/) } })
  expect(await readOffer(41, visitor())).not.toHaveProperty('yours')
  expect(await readOffer(41, { ...visitor(), account: { address: person, credential: 'x' } })).toMatchObject({ yours: { seat: 0, buyer: person, limit: '75' } })
})

test('two people who open a sheet at the same moment: the one the network rejects tries again, unless nobody answered', async () => {
  const { Failed, Unsure } = await import('./client')
  vi.spyOn(Math, 'random').mockReturnValue(0)
  sent.fails = [new Failed('create'), new Failed('create')]
  await openOwn(visitor(), plan, () => {})
  expect(sent.list.filter(({ what }) => what === 'create')).toHaveLength(1)
  sent.list = []
  sent.fails = [new Unsure('hash')]
  await expect(openOwn(visitor(), plan, () => {})).rejects.toThrow('hash')
  expect(sent.list.some(({ what }) => what === 'create')).toBe(false)
  vi.restoreAllMocks()
})

test('a deposit that nobody knows about is tried again in the same spot, and only by the same account', async () => {
  const visit = visitor()
  const again = { id: 41, seat: MINE, buyer: keyOf(visit), deposit: 50n }
  const told: string[] = []
  await takeAgain(visit, again, (step) => told.push(step))
  expect(told).toEqual(JOIN_STEPS)
  expect(sent.list.at(-1)).toMatchObject({ by: again.buyer, what: 'take', args: [41, 0, MINE, again.buyer, 50n] })
  // An account opened after that deposit does not get in the way.
  await takeAgain({ ...visit, account: { address: person, credential: 'x' } }, again, () => {})
  expect(sent.list.at(-1)).toMatchObject({ by: again.buyer, what: 'take' })
  sent.list = []
  await expect(takeAgain(visitor(), again, () => {})).rejects.toThrow('another account')
  expect(sent.list).toEqual([])
})

test('closing asks for what is theirs only when there is something, and only closes once', async () => {
  const visit = visitor()
  const did = () => sent.list.map(({ what }) => what)
  const close = async () => { const told: string[][] = []; await closeOwn(visit, 41, person, (...one) => told.push(one)); return told }
  sent.campaign = campaign({ second: other })
  sent.waiting = 3n
  expect(await close()).toEqual([['close', 'hash-settle'], ['back', 'hash-claim']])
  expect(did()).toEqual(['fund', 'settle', 'claim'])
  sent.list = [] // the other person closed it
  expect(await close()).toEqual([['back', 'hash-claim']])
  expect(did()).toEqual(['fund', 'claim'])
  sent.list = [] // the deposit was exactly the cost, so there is no change
  sent.waiting = undefined
  expect(await close()).toEqual([])
  expect(did()).toEqual(['fund'])
})

test.each([['the claim after it has no answer', 'claim'], ['the network goes down between both', 'read']])('the proof of closing is told although %s', async (_, down) => {
  Object.assign(sent, { campaign: campaign({ second: other }), waiting: 3n, down })
  const told: string[][] = []
  await expect(closeOwn(visitor(), 41, person, (...one) => told.push(one))).rejects.toThrow()
  expect(told).toEqual([['close', 'hash-settle']])
})
