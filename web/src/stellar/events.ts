import { nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk'
import { KINDS, type Fact, type Told } from '../purchase/story'

/**
 * The records ("events") the NESTRA contract writes, as the network gives them.
 * Each one has topics and a value. The first topic is its name. Those of one
 * purchase carry its number as the second topic, and the value is a map with
 * the rest of the fields (`#[contractevent]` in contracts/nestra/src/lib.rs).
 */

/** One event as the network's `getEvents` answers it, with its parts still encoded. */
export interface RawEvent { ledger: number; ledgerClosedAt: string; txHash: string; topic: string[]; value: string }

const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0
const isMoney = (value: unknown): value is bigint => typeof value === 'bigint' && value >= 0n

/** The fields of each record. One that does not have exactly these is not ours, and is left out. */
function factOf(kind: Fact['kind'], data: Record<string, unknown>): Fact | undefined {
  const d = data
  switch (kind) {
    case 'created': return isText(d.supplier) ? { kind, supplier: d.supplier } : undefined
    case 'workshop_set': return isText(d.workshop) ? { kind, workshop: d.workshop } : undefined
    case 'joined': return isText(d.buyer) && isCount(d.qty) && isMoney(d.deposit) ? { kind, buyer: d.buyer, qty: d.qty, deposit: d.deposit } : undefined
    case 'shared_opened': return isCount(d.shared) && isCount(d.seats) ? { kind, shared: d.shared, seats: d.seats } : undefined
    case 'seat_taken': return isCount(d.shared) && isCount(d.seat) && isText(d.buyer) && isMoney(d.deposit) && typeof d.complete === 'boolean' ? { kind, shared: d.shared, seat: d.seat, buyer: d.buyer, deposit: d.deposit, complete: d.complete } : undefined
    case 'closed': return isMoney(d.price) ? { kind, price: d.price } : undefined
    case 'ready': return isMoney(d.review_until) ? { kind, reviewUntil: d.review_until } : undefined
    case 'paid': return isText(d.buyer) && isMoney(d.supplier) && isMoney(d.workshop) && isMoney(d.fee) ? { kind, buyer: d.buyer, supplier: d.supplier, workshop: d.workshop, fee: d.fee } : undefined
    case 'disputed': case 'undone': return isText(d.buyer) ? { kind, buyer: d.buyer } : undefined
    case 'returned': return isText(d.buyer) && isMoney(d.amount) ? { kind, buyer: d.buyer, amount: d.amount } : undefined
    case 'owed': return isText(d.workshop) && isMoney(d.amount) ? { kind, workshop: d.workshop, amount: d.amount } : undefined
    case 'shared_dropped': return isCount(d.shared) ? { kind, shared: d.shared } : undefined
    case 'collected': return isText(d.to) && isMoney(d.amount) ? { kind, to: d.to, amount: d.amount } : undefined
  }
}

/** One record, from its topics and its value. `undefined` for anything that is not one of the contract's. */
export function decode(topics: xdr.ScVal[], value: xdr.ScVal, where: { at?: string; hash?: string } = {}): Told | undefined {
  try {
    const [name, purchase, ...more] = topics.map((topic) => scValToNative(topic) as unknown)
    const data = scValToNative(value) as unknown
    if (!KINDS.includes(name as Fact['kind']) || more.length || !data || typeof data !== 'object' || Array.isArray(data)) return undefined
    const kind = name as Fact['kind']
    // Money that leaves for the treasury or a workshop belongs to no purchase. Every other record names its own.
    if (kind === 'collected' ? purchase !== undefined : !isCount(purchase)) return undefined
    const fact = factOf(kind, data as Record<string, unknown>)
    return fact && { ...fact, ...(kind === 'collected' ? {} : { purchase: purchase as number }), ...where }
  } catch {
    return undefined
  }
}

/** The same, from an event with its parts still encoded, as it is kept in reference.ts. */
export function decodeRaw(raw: RawEvent): Told | undefined {
  try {
    return decode(raw.topic.map((topic) => xdr.ScVal.fromXDR(topic, 'base64')), xdr.ScVal.fromXDR(raw.value, 'base64'), { at: raw.ledgerClosedAt, hash: raw.txHash })
  } catch {
    return undefined
  }
}

/** What to ask the network for: every record of one purchase, whatever its name. */
export const purchaseTopics = (purchase: number): string[] => ['*', nativeToScVal(purchase, { type: 'u32' }).toXDR('base64')]

/** The ledger a page of events stopped at. The first half of a cursor is a number whose upper 32 bits are the ledger. */
export const ledgerOfCursor = (cursor: string): number => Number(BigInt(cursor.split('-')[0] || '0') >> 32n)
