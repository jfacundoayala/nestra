import { Keypair, nativeToScVal, StrKey, xdr } from '@stellar/stellar-sdk'
import { expect, test } from 'vitest'
import { KINDS, type Fact } from '../purchase/story'
import { decode, decodeRaw, ledgerOfCursor, purchaseTopics } from './events'
import { REFERENCE } from './reference'

const person = Keypair.random().publicKey()
const contract = StrKey.encodeContract(Buffer.alloc(32, 7))
const symbol = (value: string) => nativeToScVal(value, { type: 'symbol' })
const u32 = (value: number) => nativeToScVal(value, { type: 'u32' })
const u64 = (value: bigint) => nativeToScVal(value, { type: 'u64' })
const i128 = (value: bigint) => nativeToScVal(value, { type: 'i128' })
const address = (value: string) => nativeToScVal(value, { type: 'address' })
const bool = (value: boolean) => nativeToScVal(value)
/** A contract struct is a map with its fields in alphabetical order. */
const map = (fields: Record<string, xdr.ScVal>) => xdr.ScVal.scvMap(Object.keys(fields).sort().map((key) => new xdr.ScMapEntry({ key: symbol(key), val: fields[key]! })))
const topics = (name: string, purchase = 7) => [symbol(name), u32(purchase)]

/** Each record of contracts/nestra/src/lib.rs, in the shape the contract writes it, and what the page makes of it. */
const EVERY: [xdr.ScVal[], xdr.ScVal, Fact][] = [
  [topics('created'), map({ supplier: address(contract) }), { kind: 'created', supplier: contract }],
  [topics('workshop_set'), map({ workshop: address(contract) }), { kind: 'workshop_set', workshop: contract }],
  [topics('joined'), map({ buyer: address(person), qty: u32(2), deposit: i128(873_600_000n) }), { kind: 'joined', buyer: person, qty: 2, deposit: 873_600_000n }],
  [topics('shared_opened'), map({ shared: u32(0), seats: u32(3) }), { kind: 'shared_opened', shared: 0, seats: 3 }],
  [topics('seat_taken'), map({ shared: u32(0), seat: u32(2), buyer: address(person), deposit: i128(200_000_000n), complete: bool(true) }), { kind: 'seat_taken', shared: 0, seat: 2, buyer: person, deposit: 200_000_000n, complete: true }],
  [topics('closed'), map({ price: i128(390_000_000n) }), { kind: 'closed', price: 390_000_000n }],
  [topics('ready'), map({ review_until: u64(1_800_589_389n) }), { kind: 'ready', reviewUntil: 1_800_589_389n }],
  [topics('paid'), map({ buyer: address(person), supplier: i128(59_904_000n), workshop: i128(75_648_000n), fee: i128(11_296_000n) }), { kind: 'paid', buyer: person, supplier: 59_904_000n, workshop: 75_648_000n, fee: 11_296_000n }],
  [topics('disputed'), map({ buyer: address(person) }), { kind: 'disputed', buyer: person }],
  [topics('undone'), map({ buyer: address(person) }), { kind: 'undone', buyer: person }],
  [topics('returned'), map({ buyer: address(person), amount: i128(53_152_000n) }), { kind: 'returned', buyer: person, amount: 53_152_000n }],
  [topics('owed'), map({ workshop: address(contract), amount: i128(75_648_000n) }), { kind: 'owed', workshop: contract, amount: 75_648_000n }],
  [topics('shared_dropped'), map({ shared: u32(0) }), { kind: 'shared_dropped', shared: 0 }],
  [[symbol('collected')], map({ to: address(person), amount: i128(11_296_000n) }), { kind: 'collected', to: person, amount: 11_296_000n }],
]

test('every record of the contract is read, each with its own fields', () => {
  expect(EVERY.map(([, , fact]) => fact.kind)).toEqual(KINDS)
  for (const [names, value, fact] of EVERY) {
    expect(decode(names, value, { at: '2026-12-24T03:38:09Z', hash: 'ab'.repeat(32) }), fact.kind).toEqual({
      ...fact, ...(fact.kind === 'collected' ? {} : { purchase: 7 }), at: '2026-12-24T03:38:09Z', hash: 'ab'.repeat(32),
    })
  }
})

test('what is not one of those records is left out, never guessed', () => {
  const [joined, value] = EVERY[2]!
  // Another name, a topic too many, the purchase missing, or the purchase where there is none.
  expect(decode([symbol('transfer'), u32(7)], value)).toBeUndefined()
  expect(decode([...joined, u32(1)], value)).toBeUndefined()
  expect(decode([symbol('joined')], value)).toBeUndefined()
  expect(decode([symbol('joined'), address(person)], value)).toBeUndefined()
  expect(decode([symbol('collected'), u32(7)], EVERY[13]![1])).toBeUndefined()
  // A field missing, of another kind, or an amount below zero.
  expect(decode(joined, map({ buyer: address(person), qty: u32(2) }))).toBeUndefined()
  expect(decode(joined, map({ buyer: address(person), qty: i128(2n), deposit: i128(1n) }))).toBeUndefined()
  expect(decode(joined, map({ buyer: address(person), qty: u32(2), deposit: i128(-1n) }))).toBeUndefined()
  expect(decode(joined, u32(3))).toBeUndefined()
  expect(decode([], value)).toBeUndefined()
  expect(decodeRaw({ ledger: 1, ledgerClosedAt: '', txHash: '', topic: ['not xdr'], value: 'nor this' })).toBeUndefined()
})

test('the saved purchase is the network\'s own answer, and all of it is read', () => {
  const told = REFERENCE.events.map(decodeRaw)
  expect(told.every((one) => one?.purchase === REFERENCE.purchase)).toBe(true)
  expect(told.map((one) => one!.kind)).toEqual([
    'created', 'workshop_set', 'shared_opened', 'seat_taken', 'seat_taken', 'joined', 'joined', 'seat_taken', 'closed', 'returned', 'ready', 'paid',
    'returned', 'paid', 'returned', 'paid', 'returned', 'paid', 'returned', 'paid',
  ])
  // Its transactions are the five of "A whole purchase" in docs/transactions.md, after the one that set it up.
  expect([...new Set(REFERENCE.events.map((one) => one.txHash.slice(0, 8)))]).toEqual(['f134dcf8', 'b04f4d8a', 'ff8cf1d4', 'ba01e527', '1210d8a9', '2fc08466', '8d553a89'])
  expect(REFERENCE.events.every((one) => /^[0-9a-f]{64}$/.test(one.txHash) && one.ledger >= REFERENCE.ledger && one.ledgerClosedAt.startsWith(REFERENCE.saved))).toBe(true)
  expect(told[7]).toMatchObject({ kind: 'seat_taken', seat: 2, deposit: 200_000_000n, complete: true, at: '2026-12-24T03:38:24Z', hash: 'b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed' })
})

test('the question for one purchase, and where a page of answers stopped', () => {
  // The same filter that was sent to the public server for purchase 496.
  expect(purchaseTopics(496)).toEqual(['*', 'AAAAAwAAAfA='])
  expect(ledgerOfCursor('0027538621632397312-0000000001')).toBe(6411835)
  expect(ledgerOfCursor('')).toBe(0)
})
