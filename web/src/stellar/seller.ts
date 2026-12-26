import { Keypair } from '@stellar/stellar-sdk'
import { EMILY, MOST_EACH, snapshot, STOCK, TIERS } from '../purchase/demo'
import { NOT_DEMO, type Seen } from '../purchase/seller'
import { DISPUTED, REFUNDED } from '../purchase/states'
import { net, read, u32 } from './client'
import type { Campaign, Config } from './contract'

/** The purchase as the contract has it, for the shop's side. It asks and never sends anything. */

/** Dates are in seconds, and 0 until the contract sets them. */
export interface Chain extends Seen { shop: string; workshop: string; deadline: number; deliverBy: number; reviewUntil: number; /** When this answer stops being true by itself, because the shop or the arbiter ran out of time. */ changes?: number }

/** The contract answered, with a purchase that is not the one our sums are for. */
export class NotDemo extends Error { override name = NOT_DEMO }

const same = (found: unknown[], ours: unknown[]) => found.length === ours.length && found.every((one, i) => one === ours[i])

export async function readSeller(purchase: number, now = Date.now()): Promise<Chain> {
  const reader = Keypair.random().publicKey()
  const c = await read<Campaign>(reader, { contract: net.nestra, method: 'get', args: [u32(purchase)] })
  const { orders, seats } = snapshot(true)
  const found = c.shared[0]?.seats ?? []
  const status = (['Open', 'Settled', 'Failed'] as const).find((one) => one === c.status[0])
  // The screen shows our own sums. They are only true for the purchase the demo sets up.
  const ours = status && c.supplier === net.demo && !!c.workshop && c.stock === STOCK && c.max_per_buyer === MOST_EACH
    && same(c.tiers.flatMap((tier) => [tier.min_qty, tier.unit_price]), TIERS.flatMap((tier) => [tier.minUnits, tier.price]))
    && same(c.orders.flatMap((order) => [order.qty, order.max_price * BigInt(order.qty)]), orders.flatMap((order) => [order.units, order.deposit]))
    && same(found.flatMap((seat) => [BigInt(seat.plan.weight), seat.plan.work]), seats.flatMap((seat) => [seat.weight, seat.work]))
    && found.every((seat, i) => (seat.buyer ? seat.limit === seats[i]!.deposit : i === EMILY))
  if (!ours) throw new NotDemo(`purchase ${purchase} is not the one of the demo`)
  const all = [...c.orders, ...found]
  // Two dates undo a sale without anybody writing it in the contract: never said ready in time, and a problem the arbiter did not decide in time.
  const making = status === 'Settled' && c.review_until === 0n
  const ends = making ? c.deliver_by
    : all.some((one) => one.state === DISPUTED) ? c.review_until + (await read<Config>(reader, { contract: net.nestra, method: 'get_config', args: [] })).arbiter_secs
    : undefined
  const over = ends !== undefined && BigInt(Math.floor(now / 1000)) >= ends
  return {
    status: making && over ? 'Failed' : status, ready: c.review_until !== 0n, emilyIn: !!found[EMILY]!.buyer,
    states: all.map((one) => (over && one.state === DISPUTED ? REFUNDED : one.state)), returned: all.map((one) => one.returned),
    shop: c.supplier, workshop: c.workshop!, deadline: Number(c.deadline), deliverBy: Number(c.deliver_by), reviewUntil: Number(c.review_until),
    changes: ends === undefined || over ? undefined : Number(ends),
  }
}
