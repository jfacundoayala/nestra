import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { EMILY_DEAL, EMILY_DEPOSIT, EMILY_REFUND, snapshot } from '../purchase/demo'
import { simulateJudge, type JudgeTold } from '../purchase/judge'
import { withFee } from '../purchase/money'

/** A small network of its own. The real one is in e2e/chain.spec.ts. */
const chain = vi.hoisted(() => ({
  balance: 0n, quote: 0n, limit: 0n, deposit: 0n, refund: 0n, shop: 0n, workshop: 0n, before: 0n, after: 0n,
  /** What was sent, in order. */
  sent: [] as string[],
  /** What goes wrong the next times each thing is sent or asked. */
  fails: {} as Record<string, Error[]>,
  /** After each step that moves money, how many answers still show the balance and the price of before it. */
  behind: 0, late: { balance: 0, quote: 0 }, old: { balance: 0n, quote: 0n },
  /** How long the other buyers take to finish. */
  others: 0,
  /** How long the phone was put away the next time something goes wrong. */
  asleep: 0,
}))
class Unsure extends Error {}
const trouble = (what: string) => {
  const error = chain.fails[what]?.shift()
  if (!error) return
  vi.setSystemTime(Date.now() + chain.asleep)
  chain.asleep = 0
  throw error
}
const move = (by: bigint, quote = chain.quote) => {
  chain.old = { balance: chain.balance, quote: chain.quote || quote }
  chain.late = { balance: chain.behind, quote: chain.behind }
  Object.assign(chain, { balance: chain.balance + by, quote })
}
vi.mock('./client', () => ({
  address: (value: string) => value, u32: (value: number) => value, net: { nestra: 'nestra', demo: 'demo', usdc: 'usdc' }, Unsure,
  read: async (_: string, { method, args }: { method: string; args: unknown[] }) => {
    trouble(method)
    if (method === 'balance' || method === 'quote') return chain.late[method]-- > 0 ? chain.old[method] : chain[method]
    if (method === 'get' && args[0] === 8) return { shared: [{ seats: [{ limit: 1n }, { limit: 2n }, { limit: chain.limit }] }] }
    throw new Error(`nobody should ask ${method} of ${args}`)
  },
}))
vi.mock('./visit', () => ({
  setUp: async (_: object, __: string, say: (what: string) => void) => { trouble('prepare'); say('prepare'); chain.sent.push('prepare'); move(20_0000000n, chain.before); return { hash: 'prepare', value: 7 } },
  advance: async (_: object, step: string, say: (what: string) => void) => {
    trouble(step)
    say(step)
    chain.sent.push(step)
    if (step === 'deposited') move(-chain.deposit, chain.after)
    if (step === 'refunded') move(chain.refund)
    return step
  },
  finish: async () => { trouble('finish'); chain.sent.push('finish'); await new Promise((done) => setTimeout(done, chain.others)) },
}))
vi.mock('./happened', () => ({
  readPurchase: async (_: number, [hash]: string[]) => { trouble('events'); return [{ kind: 'returned', hash }, { kind: 'paid', hash: 'another', supplier: 1n, workshop: 1n }, { kind: 'paid', hash, supplier: chain.shop, workshop: chain.workshop }] },
}))
vi.mock('./cases', () => ({
  runCase: async (which: string, tell: (told: object) => void | Promise<void>, say: (what: string) => void) => {
    trouble(which)
    say(which)
    chain.sent.push(which)
    await tell({ hash: which, purchase: 8 })
    void tell({})
    void tell({ hash: 'back', amount: chain.limit })
  },
}))
const { runJudge } = await import('./judge')

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(chain, {
    balance: 0n, quote: 0n, behind: 0, others: 0, sent: [], fails: {}, limit: EMILY_DEPOSIT, deposit: EMILY_DEPOSIT, refund: EMILY_REFUND,
    shop: EMILY_DEAL.shop, workshop: EMILY_DEAL.workshop, before: withFee(snapshot(false).price), after: withFee(snapshot(true).price),
  })
})
afterEach(() => { vi.useRealTimers() })

/** The whole run without waiting for the clock: what it told, and how it ended. */
async function play(run: (tell: (one: JudgeTold) => void) => Promise<number | undefined> = runJudge) {
  const told: JudgeTold[] = []
  const from = Date.now()
  let took = 0
  const end = run((one) => told.push(one)).then((purchase) => purchase, (error: Error) => error.message).finally(() => { took = Date.now() - from })
  await vi.advanceTimersByTimeAsync(120_000)
  return { told, end: await end, took }
}
const ALL = ['prepare', 'deposited', 'closed', 'refunded', 'ready', 'picked', 'finish', 'NoDelivery']

test('on Stellar it tells the same lines and amounts as the simulation, each with its transaction', async () => {
  const { told, end } = await play()
  // The number of the whole purchase, for its record.
  expect(end).toBe(7)
  expect(told.map(({ money }) => money)).toEqual((await play(simulateJudge)).told.map(({ money }) => money))
  // The deposit and the drop are the same transaction, and a deadline that passes is not one.
  expect(told.map(({ hash }) => hash)).toEqual(['prepare', 'deposited', 'deposited', 'closed', 'refunded', 'ready', 'picked', 'NoDelivery', undefined, 'back'])
  expect(chain.sent).toEqual(ALL)
})

test('each operation is named before the line that it brings', async () => {
  const heard: string[] = []
  let lines = 0
  void runJudge(() => { lines++ }, (what) => heard.push(`${lines + 1} ${what}`))
  await vi.advanceTimersByTimeAsync(120_000)
  // The third line is the price that dropped with the deposit of the second one.
  expect(heard).toEqual(['1 prepare', '2 deposited', '4 closed', '5 refunded', '6 ready', '7 picked', '8 NoDelivery'])
})

test('nobody waits for the other buyers, and the record is not offered until they finished', async () => {
  chain.others = 60_000
  const told: JudgeTold[] = []
  let record: number | undefined
  void runJudge((one) => told.push(one)).then((purchase) => { record = purchase })
  await vi.advanceTimersByTimeAsync(59_000)
  expect([told.length, record]).toEqual([10, undefined])
  await vi.advanceTimersByTimeAsync(1000)
  expect(record).toBe(7)
})

test('if the other buyers cannot finish, every line is told and there is no record that would say it did not end', async () => {
  const said = vi.spyOn(console, 'error').mockImplementation(() => {})
  chain.fails = { finish: Array.from({ length: 200 }, () => new Error('down')) }
  const { told, end } = await play()
  expect([told.length, end, said.mock.calls.length]).toEqual([10, undefined, 1])
  // One lost answer is not that.
  chain.fails = { finish: [new Error('lost')] }
  expect((await play()).end).toBe(7)
  said.mockRestore()
})

test('no amount is ours: if the network has others, those are the ones told', async () => {
  Object.assign(chain, { deposit: 11n, refund: 4n, shop: 2n, workshop: 3n, limit: 9n, before: 90n, after: 80n })
  expect((await play()).told.map(({ money }) => money)).toEqual([{ amount: EMILY_DEPOSIT }, { amount: 11n }, { before: 90n, now: 80n }, { now: 80n }, { amount: 4n, cost: 7n }, undefined, { amount: 5n }, { amount: 9n }, undefined, { amount: 9n }])
})

test('a server that is behind and an answer that gets lost are asked again, and no step is told wrong', async () => {
  chain.behind = 3
  chain.fails = { quote: [new Error('lost')], get: [new Error('lost')], events: [new Error('lost')], closed: [new Error('it has not heard of the deposit')], ready: [new Error('lost')] }
  const { told, end } = await play()
  expect([end, chain.sent]).toEqual([7, ALL])
  expect(told.map(({ money }) => money)).toEqual((await play(simulateJudge)).told.map(({ money }) => money))
})

test('with a network that is down it stops where it was, and says nothing that did not happen', async () => {
  chain.fails = { closed: Array.from({ length: 200 }, () => new Error('down')) }
  const { told, end, took } = await play()
  expect([end, told.length]).toEqual(['down', 3])
  expect(chain.sent).toEqual(['prepare', 'deposited'])
  expect(took).toBeLessThan(25_000)
})

test('a phone that was put away in the middle of a question asks again when it wakes up', async () => {
  chain.fails = { closed: [new Error('lost while it was asleep'), new Error('no network yet')] }
  chain.asleep = 90_000
  expect((await play()).end).toBe(7)
})

test('a step that nobody can tell whether it was done is not sent twice', async () => {
  chain.fails = { refunded: [new Unsure('unsure')] }
  const { told, end } = await play()
  expect([end, told.length, chain.sent]).toEqual(['unsure', 4, ['prepare', 'deposited', 'closed']])
})

test('if the second purchase cannot start, the money the demo lent for the first one still goes back', async () => {
  chain.fails = { NoDelivery: [new Error('down')] }
  const { told, end } = await play()
  expect([end, told.length]).toEqual(['down', 7])
  expect(chain.sent).toEqual(ALL.slice(0, 7))
})
