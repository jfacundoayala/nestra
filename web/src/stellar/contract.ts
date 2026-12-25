import { nativeToScVal, xdr } from '@stellar/stellar-sdk'
import { address, i128, net, u32, type Call } from './client'

/** The parts of the contract's data that the page and the server read or send. */

export interface Seat { plan: { weight: number; work: bigint }; buyer?: string | null; /** What they put in. */ limit: bigint; returned: bigint; state: number }
export interface Campaign {
  supplier: string
  tiers: { min_qty: number; unit_price: bigint }[]
  status: [string, ...unknown[]]
  stock: number
  max_per_buyer: number
  deadline: bigint
  delivery_secs: bigint
  /** 0 until the purchase closes. */
  deliver_by: bigint
  /** 0 until the shop says the goods are ready. */
  review_until: bigint
  orders: { buyer: string; qty: number; /** The most they pay for each one. */ max_price: bigint; returned: bigint; state: number }[]
  workshop?: string | null
  shared: { seats: Seat[] }[]
}
/** `OrderState`: held, disputed, paid, refunded. */
export const HELD = 0
export const DISPUTED = 1
export const PAID = 2

/** What a person can do with their USDC here: pay it, or let a contract use some until a date. */
export const pay = (from: string, to: string, amount: bigint): Call => ({ contract: net.usdc, method: 'transfer', args: [address(from), address(to), i128(amount)] })
export const allowance = (from: string, to: string, limit: bigint, until: number): Call => ({ contract: net.usdc, method: 'approve', args: [address(from), address(to), i128(limit), u32(until)] })

/** An agent's order. The address of its mailbox comes from these fields. */
export interface Order { purchase: number; shared: number; seat: number; limit: bigint; owner: string; refund: string }
/** A contract struct is a map with its fields in alphabetical order. */
export function orderArg({ limit, owner, purchase, refund, seat, shared }: Order) {
  const fields = { limit: i128(limit), owner: address(owner), purchase: u32(purchase), refund: address(refund), seat: u32(seat), shared: u32(shared) }
  return xdr.ScVal.scvMap(Object.entries(fields).map(([key, val]) => new xdr.ScMapEntry({ key: nativeToScVal(key, { type: 'symbol' }), val })))
}
