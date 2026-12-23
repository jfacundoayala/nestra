import { nativeToScVal, xdr } from '@stellar/stellar-sdk'
import { address, i128, u32 } from './client'

/** The parts of the contract's data that the page and the server read or send. */

export interface Seat { buyer?: string | null; returned: bigint; state: number }
export interface Campaign {
  supplier: string
  status: [string, ...unknown[]]
  stock: number
  deadline: bigint
  /** 0 until the shop says the goods are ready. */
  review_until: bigint
  orders: { qty: number }[]
  shared: { seats: Seat[] }[]
}
/** `OrderState`: held, disputed, paid, refunded. */
export const HELD = 0
export const DISPUTED = 1
export const PAID = 2

/** An order paid with x402. The address of its mailbox comes from these fields. */
export interface Order { purchase: number; shared: number; seat: number; limit: bigint; owner: string; refund: string }
/** A contract struct is a map with its fields in alphabetical order. */
export function orderArg({ limit, owner, purchase, refund, seat, shared }: Order) {
  const fields = { limit: i128(limit), owner: address(owner), purchase: u32(purchase), refund: address(refund), seat: u32(seat), shared: u32(shared) }
  return xdr.ScVal.scvMap(Object.entries(fields).map(([key, val]) => new xdr.ScMapEntry({ key: nativeToScVal(key, { type: 'symbol' }), val })))
}
