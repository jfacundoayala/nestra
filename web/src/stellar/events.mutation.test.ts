import { Keypair, nativeToScVal, StrKey, xdr } from '@stellar/stellar-sdk'
import { expect, test } from 'vitest'
import { decode } from './events'

const person = Keypair.random().publicKey()
const contract = StrKey.encodeContract(Buffer.alloc(32, 7))
const symbol = (value: string) => nativeToScVal(value, { type: 'symbol' })
const u32 = (value: number) => nativeToScVal(value, { type: 'u32' })
const i32 = (value: number) => nativeToScVal(value, { type: 'i32' })
const i128 = (value: bigint) => nativeToScVal(value, { type: 'i128' })
const address = (value: string) => nativeToScVal(value, { type: 'address' })
const text = (value: string) => xdr.ScVal.scvString(value)
const bool = (value: boolean) => nativeToScVal(value)
const map = (fields: Record<string, xdr.ScVal>) => xdr.ScVal.scvMap(Object.keys(fields).sort().map((key) => new xdr.ScMapEntry({ key: symbol(key), val: fields[key]! })))
const topics = (name: string) => (name === 'collected' ? [symbol(name)] : [symbol(name), u32(7)])

/** Each record with every field right. */
const RIGHT: [string, Record<string, xdr.ScVal>][] = [
  ['created', { supplier: address(contract) }],
  ['workshop_set', { workshop: address(contract) }],
  ['joined', { buyer: address(person), qty: u32(2), deposit: i128(5n) }],
  ['shared_opened', { shared: u32(0), seats: u32(3) }],
  ['seat_taken', { shared: u32(0), seat: u32(2), buyer: address(person), deposit: i128(5n), complete: bool(true) }],
  ['closed', { price: i128(5n) }],
  ['paid', { buyer: address(person), supplier: i128(1n), workshop: i128(2n), fee: i128(3n) }],
  ['disputed', { buyer: address(person) }],
  ['returned', { buyer: address(person), amount: i128(5n) }],
  ['owed', { workshop: address(contract), amount: i128(5n) }],
  ['shared_dropped', { shared: u32(1) }],
  ['collected', { to: address(contract), amount: i128(5n) }],
]
/** Wrong for every kind of field: an empty text, a number below zero and money below zero. */
const WRONG = [text(''), i32(-1), i128(-1n)]

test.each(RIGHT)('a %s record with every field right is read', (name, fields) => {
  expect(decode(topics(name), map(fields))).toMatchObject({ kind: name })
})

test.each(RIGHT)('a %s record with any one field wrong is left out', (name, fields) => {
  for (const field of Object.keys(fields)) for (const wrong of WRONG) {
    expect(decode(topics(name), map({ ...fields, [field]: wrong })), `${name}.${field}`).toBeUndefined()
  }
})

test('a text of one letter is still a text', () => {
  expect(decode(topics('disputed'), map({ buyer: text('a') }))).toMatchObject({ kind: 'disputed', buyer: 'a' })
})

test('a record with one more topic, or a value that is not a map, is not ours', () => {
  expect(decode([...topics('closed'), u32(1)], map({ price: i128(5n) }))).toBeUndefined()
  expect(decode(topics('closed'), xdr.ScVal.scvVec([i128(5n)]))).toBeUndefined()
  expect(decode(topics('closed'), i128(5n))).toBeUndefined()
  expect(decode(topics('closed'), xdr.ScVal.scvVoid())).toBeUndefined()
})
