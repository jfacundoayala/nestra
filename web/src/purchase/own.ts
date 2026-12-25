import type { Size } from '../layout/pack'
import { TIERS } from './demo'
import { money, type Money } from './money'
import { seatDeal, type Seat } from './prices'

/**
 * Somebody's own cut plan, opened as a shared sheet in the contract (stellar/own.ts).
 * Nothing of Stellar is used here, so the simulation does the same sums.
 */

/** `MIN_SEATS` and `MAX_SEATS` of the contract: a shared sheet has 2 to 6 spots. */
export const [MIN_SPOTS, MAX_SPOTS] = [2, 6]
/** The test offer closes this soon, so the deposit is back the same visit. */
export const OPEN_MINUTES = 10
/** Above this the test account that buys the USDC might not get enough for its XLM. */
export const MOST_DEPOSIT = money('500')

/**
 * One spot for each piece on the sheet. Its weight is its area in mm², so the price
 * of the sheet is split like the "share of the sheet cost" of Cut. The cutting is
 * split the same way, rounded down, and the last spot takes what is left.
 */
export function spotsOf(placed: Size[], cutting: Money): Seat[] {
  const areas = placed.map(({ w, h }) => BigInt(w * h))
  const total = areas.reduce((sum, area) => sum + area, 0n)
  let left = cutting
  return areas.map((weight, index) => {
    const work = index === areas.length - 1 ? left : (cutting * weight) / total
    left -= work
    return { who: String(index), weight, work }
  })
}

/** What `take` asks for a spot: the most it can cost at any price of the offer, service included. */
export const depositFor = (seats: Seat[], index: number): Money =>
  TIERS.map(({ price }) => seatDeal(seats, index, price).cost).reduce((most, cost) => (cost > most ? cost : most))

/** Why the contract would not take this plan as it is, if it would not. */
export const spotsWrong = (count: number) => count < MIN_SPOTS || count > MAX_SPOTS

/** Each thing sent to Stellar, in order. */
export const OWN_STEPS = ['shop', 'create', 'workshop', 'layout', 'open', 'money', 'take'] as const
export type OwnStep = (typeof OWN_STEPS)[number]

/** One spot as the contract keeps it. */
export interface StoredSpot { weight: string; work: string; /** What was deposited in it, or nothing while it is open. */ limit?: string; mine: boolean }
/** A sheet somebody opened from Cut. Amounts are kept as text, like the rest of what the browser remembers. */
export interface OwnSheet {
  /** The contract it is in. One from an older deployment is of no use. */
  nestra: string
  /** The plan as Cut writes it in a link. */
  plan: string
  pieces: { label: string; w: number; h: number }[]
  seat: number
  deposit: string
  buyer?: string
  /** The number of the purchase in the contract. */
  id?: number
  /** When the offer closes, in seconds, as the contract says. */
  deadline?: number
  links: Partial<Record<OwnStep | 'close' | 'back', string>>
  /** The steps done, also those that needed no transaction. */
  done: OwnStep[]
  stored?: StoredSpot[]
  /** What came back when it closed. */
  returned?: string
}

const KEY = 'nestra-own-sheet'

export function keptOwn(nestra: string): OwnSheet | undefined {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as OwnSheet | null
    return kept && kept.nestra === nestra && Array.isArray(kept.pieces) && Array.isArray(kept.done) && typeof kept.links === 'object' ? kept : undefined
  } catch {
    return undefined
  }
}

export function keepOwn(sheet: OwnSheet | undefined) {
  try {
    if (sheet) localStorage.setItem(KEY, JSON.stringify(sheet))
    else localStorage.removeItem(KEY)
  } catch { /* then it lasts as long as the page */ }
}
