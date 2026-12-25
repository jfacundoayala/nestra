import { allPieces, readPlan } from '../data/plan'
import { fewest, passes } from '../layout/cuts'
import { pack, SHEET, type Placed, type Size } from '../layout/pack'
import { areasOf, DELIVERY_SECS, groupsOf, MINE, MOST_OPEN_MINUTES, OWN_MOST, OWN_STOCK, OWN_TIERS, piecesWrong, THEIRS, tooMuch } from './own'
import type { Seat, Tier } from './prices'

/** The link that brings the second person to a sheet opened from Cut. */

/** What travels in the link of a sheet: its purchase, which pieces are taken and the plan as Cut writes it. */
export const writeJoin = (id: number, mine: number[], plan: string): `join/${string}` => `join/${id}/${mine.join('-')}/${plan}`

export interface JoinLink { id: number; mine: number[]; plan: string; material: string; sheet: Size; placed: Placed[] }
/** Anybody can write a link, so it only says what to look for. The contract says whether it is there. */
export function readJoin(text: string): JoinLink | undefined {
  const [, number, taken, plan] = /^(\d{1,9})\/(\d{1,2}(?:-\d{1,2})*)\/(.+)$/.exec(text) ?? []
  const read = plan && readPlan(plan)
  if (!read) return
  const sheet = read.sheet ?? SHEET
  const pieces = allPieces(read)
  let placed = pack(pieces, read.turn, sheet)
  // Cut offers a layout that can be cut with straight passes when pack() finds one that cannot.
  if (placed && passes(placed, sheet) === null) placed = fewest(read.pieces, read.turn, sheet)?.placed ?? placed
  const mine = taken!.split('-').map(Number)
  if (!placed || piecesWrong(placed.length) || new Set(mine).size !== mine.length || mine.length === placed.length || mine.some((index) => index >= placed.length)) return
  return { id: Number(number), mine, plan: plan!, material: read.material, sheet, placed }
}

/** What the contract keeps of the offer behind a link. */
export interface Offered {
  open: boolean; sold: boolean; deadline: number; tiers: Tier[]
  stock: number; most: number; deliverySecs: number
  /** Sheets sold whole. */
  whole: number
  /** How many sheets are shared. Cut opens one. */
  sheets: number
  /** Whoever asks already has a spot in it. */
  yours?: boolean
  /** `reserved`: kept for one person, and only they can take it. */
  seats: (Seat & { buyer?: string; reserved: boolean })[]
}
/** The clocks of two phones and the network's are never quite the same, in seconds. */
const CLOCKS = 300

/** Why nobody can join from this link: what it says is not what the contract keeps, the dates make no sense on this clock, it closed, or somebody was faster. */
export type JoinProblem = 'joinOther' | 'joinClock' | 'joinClosed' | 'joinTaken'

/**
 * The contract does not store the size of the pieces, only the area of each spot. So the page
 * works the areas out again from the plan in the link, and a link that changed one is refused.
 * Anybody can publish an offer with those areas, so its terms must also be the ones Cut writes:
 * the page promises the price drop and one hour for the shop, and no closing date is further
 * away than the longest one Cut offers.
 */
export function joinProblem({ mine, placed }: Pick<JoinLink, 'mine' | 'placed'>, { open, sold, deadline, tiers, stock, most, deliverySecs, whole, sheets, seats }: Offered, now: number): JoinProblem | undefined {
  const areas = areasOf(groupsOf(placed, mine))
  const same = tiers.length === OWN_TIERS.length && tiers.every(({ minUnits, price }, index) => minUnits === OWN_TIERS[index]!.minUnits && price === OWN_TIERS[index]!.price)
  const terms = stock === OWN_STOCK && most === OWN_MOST && deliverySecs === DELIVERY_SECS && sheets === 1
  if (!same || !terms || seats.length !== areas.length || seats.some(({ weight }, index) => weight !== areas[index])) return 'joinOther'
  if (!seats[MINE]!.buyer || !whole || seats[THEIRS]!.reserved || tooMuch(seats)) return 'joinOther'
  if (deadline > now / 1000 + MOST_OPEN_MINUTES * 60 + CLOCKS) return 'joinClock'
  if (seats[THEIRS]!.buyer) return 'joinTaken'
  return !open || sold || now >= deadline * 1000 ? 'joinClosed' : undefined
}
