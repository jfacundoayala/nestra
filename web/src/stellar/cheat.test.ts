import { readFileSync } from 'node:fs'
import { beforeEach, expect, test, vi } from 'vitest'
import { CHEATS, ERRORS, type Cheat } from '../purchase/cheat'
import { TEXTS } from '../i18n/texts'
import { decodeRaw } from './events'
import { REFERENCE } from './reference'

/** The attempts to cheat with a contract played by `chain`. The real one is in e2e/chain.spec.ts (W13). */
type Call = { contract: string; method: string; args: unknown[] }
const chain = vi.hoisted(() => ({ asked: [] as string[], /** What it answers to each call: nothing for a yes, or the error as Stellar writes it. */ says: (_: string): string | undefined => undefined, open: 7 as number | undefined, reference: {} as object, next: 0 }))
vi.mock('./client', () => {
  class NoAnswer extends Error {}
  return {
    NoAnswer, address: (value: string) => value, i128: (value: bigint) => value, u32: (value: number) => value, net: { nestra: 'nestra', demo: 'demo', usdcIssuer: 'issuer' },
    read: async (_: string, { method, args }: Call, signatures?: string) => {
      const name = [method, ...args, ...(signatures ? [signatures] : [])].join(' ')
      chain.asked.push(name)
      const no = chain.says(name)
      if (no === 'down') throw new Error('timeout')
      if (no) throw new NoAnswer(method, { cause: `HostError: ${no}\n\nEvent log (newest first):` })
      return method === 'get' ? chain.reference : null
    },
  }
})
/** The purchase that `newestPurchase` gives, once it fits. */
let campaign: Record<string, unknown>
vi.mock('./find', () => ({ newestPurchase: async (fits: (one: object) => boolean) => { chain.next++; return fits(campaign) ? chain.open : undefined } }))
const { BUYER, newRound } = await import('./cheat')

const FREE = 'take 7 0 2 issuer 200000000'
const CALLS: Record<Cheat, string> = {
  seat: 'take 7 0 0 issuer 200000000', price: 'take 7 0 2 issuer 10000000', unsigned: `${FREE} enforce`,
  refund: `claim 496 ${BUYER}`, pickup: `confirm 496 ${BUYER}`, early: 'settle 7',
}
const NO: Record<Cheat, string> = {
  seat: 'Error(Contract, #117)', price: 'Error(Contract, #110)', unsigned: 'Error(Auth, InvalidAction)',
  refund: 'Error(Contract, #108)', pickup: 'Error(Contract, #112)', early: 'Error(Contract, #105)',
}
const ALL = CHEATS.map(({ id }) => id)
/** The contract as it is today, except for these calls. */
const answers = (instead: Record<string, string | undefined> = {}) => {
  const all: Record<string, string | undefined> = { ...Object.fromEntries(ALL.map((id) => [CALLS[id], NO[id]])), ...instead }
  chain.says = (call) => all[call]
}
const tryOne = (which: Cheat) => newRound()(which)
const seat = (buyer?: string, more = {}) => ({ buyer, returned: 0n, state: 0, ...more })

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  Object.assign(chain, { asked: [], open: 7, next: 0, reference: { status: ['Settled', 1n], shared: [{ seats: [seat('s'), seat('m'), seat(BUYER, { returned: 53_152_000n, state: 2 })] }] } })
  campaign = { supplier: 'demo', status: ['Open'], deadline: BigInt(Math.floor(Date.now() / 1000) + 3600), stock: 5, orders: [{ qty: 2 }, { qty: 2 }], shared: [{ seats: [seat('s'), seat('m'), seat()] }] }
  answers()
})

test('W13: each of the six is refused for its own reason, and what the contract answered is shown with its number', async () => {
  const attempt = newRound()
  expect(await Promise.all(ALL.map(attempt))).toEqual(['117 SeatTaken', '110 LimitTooLow', 'Auth InvalidAction', '108 NothingToClaim', '112 WrongState', '105 TooEarly'].map((shown) => ({ is: 'refused', shown })))
  // Only the money of somebody who did not sign is tried without the signature, and the open spot is looked for once.
  expect(chain.asked.filter((one) => one.endsWith('enforce'))).toEqual([CALLS.unsigned])
  expect(chain.asked.filter((one) => one === FREE)).toHaveLength(4)
  expect(chain.next).toBe(1)
})

test('W13: a refusal for another reason is not a success, and it says which one it was', async () => {
  for (const which of ALL) {
    answers({ [CALLS[which]]: 'Error(Contract, #101)' })
    expect(await tryOne(which), which).toEqual({ is: 'other', shown: '101 NotFound' })
    answers({ [CALLS[which]]: 'Error(Budget, ExceededLimit)' })
    expect(await tryOne(which), which).toEqual({ is: 'other', shown: 'Budget ExceededLimit' })
    answers({ [CALLS[which]]: 'Error(Contract, #13)' }) // of the token, which has other numbers
    expect(await tryOne(which), which).toEqual({ is: 'other', shown: '13' })
  }
})

test('W13: if the contract lets it through, that is what is said', async () => {
  for (const which of ALL) {
    answers({ [CALLS[which]]: undefined })
    expect(await tryOne(which), which).toEqual({ is: 'accepted' })
  }
  // Nothing that comes after it can hide it.
  for (const which of ['seat', 'price', 'unsigned'] as const) {
    answers({ [CALLS[which]]: undefined, [FREE]: 'Error(Contract, #117)' })
    expect(await tryOne(which), which).toEqual({ is: 'accepted' })
  }
})

test('W13: a network that does not answer is never a refusal', async () => {
  for (const which of ALL) {
    answers({ [CALLS[which]]: 'down' })
    expect(await tryOne(which), which).toEqual({ is: 'silent' })
    answers({ [CALLS[which]]: 'something else, without a reason' })
    expect(await tryOne(which), which).toEqual({ is: 'silent' })
  }
  // Not even when the no arrived and what is lost is the answer to the request done right.
  answers({ [FREE]: 'down', 'get 496': 'down' })
  for (const which of ALL) expect(await tryOne(which), which).toEqual({ is: 'silent' })
})

test('W13: when somebody takes the spot meanwhile it says so. A full order may close early, so that yes is not a fault', async () => {
  for (const no of ['#117', '#107', '#104']) {
    answers({ [CALLS.price]: 'Error(Contract, #117)', [CALLS.early]: undefined, [FREE]: `Error(Contract, ${no})` })
    for (const which of ['seat', 'price', 'unsigned', 'early'] as const) expect(await tryOne(which), `${which} ${no}`).toEqual({ is: 'gone' })
    // The finished order needs no open spot.
    for (const which of ['refund', 'pickup'] as const) expect((await tryOne(which)).is, which).toBe('refused')
  }
})

test('W13: without an order that waits only for its last person there is nothing to try on', async () => {
  const late = { deadline: BigInt(Math.floor(Date.now() / 1000) + 60) }
  const wrong = [{ supplier: 'another shop' }, { status: ['Failed'] }, late, { orders: [{ qty: 5 }] }, { shared: [] }, { shared: [{ seats: [seat('s'), seat('m'), seat('e')] }] }, { shared: [{ seats: [seat('s'), seat(), seat()] }] }, { shared: [{ seats: [seat('s'), seat()] }] }]
  const fine = campaign
  for (const more of wrong) {
    campaign = { ...fine, ...more }
    expect(await tryOne('seat'), JSON.stringify(Object.keys(more))).toEqual({ is: 'gone' })
  }
  expect(chain.asked).toEqual([])
})

test('W13: a no proves nothing when the request done right does not go through either', async () => {
  answers({ [FREE]: 'Error(Contract, #103)' })
  for (const which of ['seat', 'price', 'unsigned', 'early'] as const) expect((await tryOne(which)).is, which).toBe('unproven')
  answers()
  // The money never came back, the shop was never paid and the order never closed.
  chain.reference = { status: ['Open'], shared: [{ seats: [seat(BUYER)] }] }
  for (const which of ['refund', 'pickup', 'early'] as const) expect((await tryOne(which)).is, which).toBe('unproven')
  // Another deployment does not have that order.
  answers({ 'get 496': 'Error(Contract, #101)' })
  for (const which of ['refund', 'pickup', 'early'] as const) expect((await tryOne(which)).is, which).toBe('unproven')
})

test('W13: the names of the errors are the ones of the contract', () => {
  const source = readFileSync(new URL('../../../contracts/nestra/src/lib.rs', import.meta.url), 'utf8')
  expect(ERRORS).toEqual(Object.fromEntries([...source.matchAll(/^ {4}(\w+) = (1\d\d),/gm)].map(([, name, code]) => [code, name])))
})

test('W13: the links of what did go through are the refund and the payment of that buyer', () => {
  const told = REFERENCE.events.flatMap((one) => decodeRaw(one) ?? [])
  const mine = (kind: string) => told.filter((one) => one.kind === kind && 'buyer' in one && one.buyer === BUYER).map(({ hash }) => hash)
  expect(mine('returned')).toEqual([CHEATS.find(({ id }) => id === 'refund')!.once!.hash])
  expect(mine('paid')).toEqual([CHEATS.find(({ id }) => id === 'pickup')!.once!.hash])
})

test('W13: the page repeats the attempts of scripts/judge.mjs, with the same reasons', () => {
  const judge = readFileSync(new URL('../../../scripts/judge.mjs', import.meta.url), 'utf8')
  for (const { error } of CHEATS) expect(judge, error).toContain(`'${error}'`)
  expect(judge).toContain(BUYER)
  expect(judge).toContain(`const ORDER = ${REFERENCE.purchase}`)
  for (const text of TEXTS.cheatRepeat) expect(text).toContain('Node 22')
})
