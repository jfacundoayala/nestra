import type { Told } from '../purchase/story'
import { eventsSince, ledgerOf, net, oldestLedger } from './client'
import { decode, decodeRaw, purchaseTopics } from './events'
import { REFERENCE } from './reference'

/** Reads from the network what happened in a purchase. It signs nothing and costs nothing. */

/** The oldest ledger moves on while we ask, so we start a little after it. */
const EDGE = 12

const told = (events: Awaited<ReturnType<typeof eventsSince>>): Told[] =>
  events.flatMap((one) => decode(one.topic, one.value, { at: one.ledgerClosedAt, hash: one.txHash }) ?? [])

/** The ledger of the first of these transactions the network still remembers. */
async function since(known: (string | undefined)[]): Promise<number | undefined> {
  for (const hash of known) {
    const ledger = hash && await ledgerOf(hash).catch(() => undefined)
    if (ledger) return ledger
  }
}

/**
 * The records of one purchase, the oldest first. `known`: transactions of that
 * purchase, the earliest first, so the search starts there and not a week back.
 * An empty answer means the network keeps none: too old, or nothing happened.
 */
export async function readPurchase(purchase: number, known: (string | undefined)[] = []): Promise<Told[]> {
  const [oldest, from] = await Promise.all([oldestLedger(), since(known)])
  return told(await eventsSince(net.nestra, purchaseTopics(purchase), Math.max(from ?? 0, oldest + EDGE)))
}

/**
 * The finished purchase of docs/transactions.md. Read from the network while it
 * still keeps it. After that, or if the network does not answer, the copy saved
 * in reference.ts, and `live` says which one it was. Another deployment has no such purchase.
 */
export async function readReference(): Promise<{ events: Told[]; live: boolean } | undefined> {
  if (net.nestra !== REFERENCE.nestra) return undefined
  const saved = REFERENCE.events.flatMap((one) => decodeRaw(one) ?? [])
  try {
    if ((await oldestLedger()) + EDGE <= REFERENCE.ledger) {
      const events = told(await eventsSince(net.nestra, purchaseTopics(REFERENCE.purchase), REFERENCE.ledger))
      // A purchase that ended cannot have fewer records than the day it was saved.
      if (events.length >= saved.length) return { events, live: true }
    }
  } catch (error) {
    console.error(error)
  }
  return { events: saved, live: false }
}
