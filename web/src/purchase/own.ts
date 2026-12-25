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
/** The test offer closes this soon, so the deposit is back the same visit. The local network of CI closes sooner. */
export const OPEN_MINUTES = Number(import.meta.env.VITE_OPEN_MINUTES ?? 10)
/** The network's clock and the person's are never quite the same, in milliseconds. */
export const MARGIN = 6_000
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
  /** When the contract last answered what it keeps, in milliseconds. */
  asked?: number
  /** Opening it ended before the deposit could move. */
  unsent?: boolean
  /** What came back when it closed. */
  returned?: string
}

/** When the offer is closed for sure, in milliseconds. */
export const closesAt = (own: OwnSheet) => (own.deadline === undefined ? undefined : own.deadline * 1000 + MARGIN)

/** Their deposit is in the contract. It is also true when the answer to the deposit got lost and only the contract knows. */
export const holds = (own: OwnSheet) => own.returned === undefined && (!!own.links.take || !!own.stored?.some(({ mine }) => mine))

/**
 * Whether the browser may forget this sheet without losing the way back to a deposit.
 * While it is being opened it may not, here or in another tab: the deposit is the last step.
 * A deposit whose answer got lost can still arrive until the offer closes, so an
 * empty spot only counts when the contract said so after that.
 */
export function mayForget(own: OwnSheet): boolean {
  if (own.returned !== undefined) return true
  if (holds(own)) return false
  if (own.unsent) return true
  const closes = closesAt(own)
  return closes !== undefined && own.asked !== undefined && own.asked >= closes
}

const KEY = 'nestra-own-sheet'
/** The sheet in a browser that saves nothing: it lasts as long as the page. */
let unsaved: OwnSheet | undefined

export function keptOwn(nestra: string): OwnSheet | undefined {
  if (unsaved) return unsaved.nestra === nestra ? unsaved : undefined
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as OwnSheet | null
    return kept && kept.nestra === nestra && Array.isArray(kept.pieces) && Array.isArray(kept.done) && typeof kept.links === 'object' ? kept : undefined
  } catch {
    return undefined
  }
}

export function keepOwn(sheet: OwnSheet | undefined) {
  unsaved = undefined
  try {
    if (sheet) localStorage.setItem(KEY, JSON.stringify(sheet))
    else localStorage.removeItem(KEY)
  } catch {
    unsaved = sheet
  }
  watching.forEach((look) => look())
}

const watching = new Set<() => void>()
/** Hears of each change to the sheet, from this tab or another. Leaving Cut does not stop a sheet that is being opened. */
export function watchOwn(look: () => void) {
  const fromAnother = ({ key }: StorageEvent) => { if (key === null || key === KEY) look() }
  watching.add(look)
  addEventListener('storage', fromAnother)
  return () => { watching.delete(look); removeEventListener('storage', fromAnother) }
}

/** A deposit may still have to come back from a sheet opened in this contract. */
export function ownPending(nestra: string): boolean {
  const own = keptOwn(nestra)
  return !!own && !mayForget(own)
}
/** Forgets the sheet, unless a deposit may still have to come back. */
export function forgetOwn(nestra: string) {
  if (!ownPending(nestra)) keepOwn(undefined)
}
