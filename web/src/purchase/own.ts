import type { TextKey } from '../i18n/texts'
import type { Size } from '../layout/pack'
import { money, withFee, type Money } from './money'
import { seatDeal, unitPrice, type Seat, type Tier } from './prices'
import { DISPUTED, PAID } from './states'

/**
 * Somebody's own cut plan, opened as a shared sheet in the contract (stellar/own.ts).
 * Nothing of Stellar is used here, so the simulation does the same sums.
 */

/**
 * The offer of the example shop: two sheets, one for each buyer. An example buyer takes
 * the first. When the shared one fills, the price drops for both and nothing is left to
 * sell, so the contract lets anyone close the purchase without waiting for the date.
 */
export const OWN_TIERS: Tier[] = [{ minUnits: 1, price: money('42') }, { minUnits: 2, price: money('39') }]
export const [OWN_STOCK, OWN_MOST] = [2, 1]
/** What the example buyer deposits: the first price of a whole sheet, service included. */
export const GROUP_DEPOSIT = withFee(OWN_TIERS[0]!.price)
/** The shop has this long after the closing date. If it says nothing, everybody gets everything back. */
export const DELIVERY_SECS = 3600
/** Two spots: the pieces of whoever opens the sheet and the rest, for whoever comes with the link. */
export const [MINE, THEIRS] = [0, 1]
/** `MAX_PIECES` of the contract (contracts/nestra/src/sheet.rs). */
export const [MIN_PIECES, MAX_PIECES] = [2, 40]
/**
 * How long a sheet can stay open, in minutes. Whoever opens it chooses: a quarter of an hour
 * to try how it closes, a day or a week. A real shop would set its own date, and the contract
 * takes up to 30 days. The local network of CI closes sooner and offers only that.
 */
export const OPEN_CHOICES: number[] = import.meta.env.VITE_OPEN_MINUTES ? [Number(import.meta.env.VITE_OPEN_MINUTES)] : [15, 24 * 60, 7 * 24 * 60]
/** The one marked at first: a day, because a sheet rarely fills in minutes. */
export const OPEN_MINUTES = OPEN_CHOICES[1] ?? OPEN_CHOICES[0]!
/** The longest one. A closing date further away than this is not one Cut wrote. */
export const MOST_OPEN_MINUTES = Math.max(...OPEN_CHOICES)
/** How a length of time is said: in minutes under two hours, in hours under two days and in days from there. */
export const lastsOf = (minutes: number): { text: TextKey; n: number } =>
  minutes < 120 ? { text: 'ownMinutes', n: minutes } : minutes < 2 * 24 * 60 ? { text: 'ownHours', n: minutes / 60 } : { text: 'ownDays', n: minutes / (24 * 60) }
/** The network's clock and the person's are never quite the same, in milliseconds. */
export const MARGIN = 6_000
/** Above this the test account that buys the USDC might not get enough for its XLM. */
export const MOST_DEPOSIT = money('500')

/** What each group of pieces covers, in mm². The contract keeps it as the weight of the spot, and a link is compared with it. */
export const areasOf = (groups: Size[][]) => groups.map((pieces) => pieces.reduce((sum, { w, h }) => sum + BigInt(w * h), 0n))

/**
 * One spot for each group of pieces. Its weight is its area in mm², so the price
 * of the sheet is split like the "share of the sheet cost" of Cut. The cutting is
 * split the same way, rounded down, and the last spot takes what is left.
 */
export function spotsOf(groups: Size[][], cutting: Money): Seat[] {
  const areas = areasOf(groups)
  const total = areas.reduce((sum, area) => sum + area, 0n)
  let left = cutting
  return areas.map((weight, index) => {
    const work = index === areas.length - 1 ? left : (cutting * weight) / total
    left -= work
    return { who: String(index), weight, work }
  })
}

/** The pieces of each spot: those marked as theirs by whoever opens the sheet, and the rest. */
export const groupsOf = <T>(pieces: T[], mine: number[]): [T[], T[]] => [pieces.filter((_, index) => mine.includes(index)), pieces.filter((_, index) => !mine.includes(index))]

/** What `take` asks for a spot: the most it can cost at any price of the offer, service included. */
export const depositFor = (seats: Seat[], index: number): Money =>
  OWN_TIERS.map(({ price }) => seatDeal(seats, index, price).cost).reduce((most, cost) => (cost > most ? cost : most))
/** What a spot ends up costing if the sheet fills, because then both sheets are sold. */
export const costFor = (seats: Seat[], index: number): Money => seatDeal(seats, index, unitPrice(OWN_TIERS, OWN_STOCK)!).cost

/** Either spot asks for more test USDC than an account can get. The second person could not pay theirs. */
export const tooMuch = (seats: Seat[]) => [MINE, THEIRS].some((spot) => depositFor(seats, spot) > MOST_DEPOSIT)

/** Fewer pieces than two spots need, or more than the contract accepts. */
export const piecesWrong = (count: number) => count < MIN_PIECES || count > MAX_PIECES

/** Each thing sent to Stellar, in order. */
export const OWN_STEPS = ['shop', 'create', 'workshop', 'layout', 'open', 'group', 'money', 'take'] as const
export type OwnStep = (typeof OWN_STEPS)[number]
/** Whoever comes with the link only does the last two. */
export const JOIN_STEPS: OwnStep[] = ['money', 'take']
/** What can be done once the deposit is in. */
export type OwnAct = 'close' | 'back' | 'ready' | 'confirm' | 'report'

/** One spot as the contract keeps it. */
export interface StoredSpot { weight: string; work: string; /** What was deposited in it, or nothing while it is open. */ limit?: string; mine: boolean }
/** A sheet somebody opened from Cut. Amounts are kept as text, like the rest of what the browser remembers. */
export interface KeptSheet {
  /** The contract it is in. One from an older deployment is of no use. */
  nestra: string
  /** The plan as Cut writes it in a link. */
  plan: string
  pieces: { label: string; w: number; h: number }[]
  /** Which pieces are in the first spot. Without it, each piece is a spot, as in the sheets opened before there was a link. */
  mine?: number[]
  /** Their spot. */
  seat: number
  /** They came with the link of somebody else's sheet. */
  joined?: boolean
  /** The key of the example shop, which only ever holds test money. Only the browser that opened the sheet has it. */
  shop?: string
  deposit: string
  buyer?: string
  /** The number of the purchase in the contract. */
  id?: number
  /** When the offer closes, in seconds, as the contract says. */
  deadline?: number
  links: Partial<Record<OwnStep | OwnAct, string>>
  /** The steps done, also those that needed no transaction. */
  done: OwnStep[]
  stored?: StoredSpot[]
  /** When the contract last answered what it keeps, in milliseconds. */
  asked?: number
  /** Opening it ended before the deposit could move. */
  unsent?: boolean
  /** When the page last saw that a deposit of this browser had no answer, in milliseconds. Nothing was signed after it. */
  unsure?: number
  /** What the contract says of the purchase. */
  told?: PurchaseState
  /** The whole deposit came back. */
  returned?: string
}

/** The purchase as the contract tells it. Amounts are texts, like the others. */
export interface PurchaseState {
  /** `Status` of the contract. */
  status: 'Open' | 'Settled' | 'Failed'
  /** The price of a whole sheet for everybody right now, service included. */
  quote?: string
  /** Nothing is left to sell, so it can close before its date. */
  sold: boolean
  /** Somebody deposited in every spot of the sheet. */
  full: boolean
  /** What they would get back right now. */
  waiting: string
  /** What they already got back. */
  back: string
  /** `OrderState` of their spot: held, disputed, paid, refunded. */
  state: number
  /** In seconds. 0 until it happens. */
  deliverBy: number
  reviewUntil: number
}

/** Where a purchase opened from Cut is, for whoever has a deposit in it. */
export type Moment =
  /** The other spot is open. */
  | 'waiting'
  /** The date came and the sheet did not fill. */
  | 'late'
  /** It filled, or nothing is left to sell: anyone can close it. */
  | 'full'
  /** It closed and there is money of theirs to take back. */
  | 'change'
  /** The shop has not said it is ready. */
  | 'making'
  | 'ready' | 'reported' | 'paid'

export function momentOf({ told }: KeptSheet, closed: boolean): Moment {
  if (!told || told.status === 'Open') return told?.sold ? 'full' : closed ? 'late' : 'waiting'
  if (BigInt(told.waiting) > 0n) return 'change'
  if (told.state === PAID) return 'paid'
  if (told.state === DISPUTED) return 'reported'
  return told.reviewUntil ? 'ready' : 'making'
}

/** What is waiting and what already came back are the whole deposit: the purchase was undone and nothing is spent. */
export const allBack = ({ deposit, told }: KeptSheet) => !!told && BigInt(told.waiting) + BigInt(told.back) === BigInt(deposit)

/** What the page says at each moment. */
export function sayOf(own: KeptSheet, moment: Moment): TextKey {
  switch (moment) {
    // Whoever joins fills the sheet, so they never wait for anybody: the contract has not answered yet.
    case 'waiting': return own.joined ? 'ownSayJoined' : 'ownSayWaiting'
    case 'late': return 'ownSayLate'
    case 'full': return own.told?.full ? 'ownSayFull' : 'ownSayMissed'
    case 'change': return allBack(own) ? 'ownSayAll' : 'ownSayChange'
    // Only the browser that opened the sheet can play the shop.
    case 'making': return own.shop ? 'ownSayMaking' : 'ownSayMakingOther'
    case 'ready': return 'ownSayReady'
    case 'reported': return 'ownSayReported'
    case 'paid': return 'ownSayPaid'
  }
}

/** The pieces of one spot, as this sheet was opened. */
export const piecesIn = ({ pieces, mine }: Pick<KeptSheet, 'pieces' | 'mine'>, spot: number) => (mine ? groupsOf(pieces, mine)[spot] ?? [] : pieces.slice(spot, spot + 1))

/** The purchase ended for them and nothing of theirs is left in the contract. */
const over = ({ returned, told }: KeptSheet) => returned !== undefined || (told?.state === PAID && BigInt(told.waiting) === 0n)

/** When the offer is closed for sure, in milliseconds. */
export const closesAt = (own: KeptSheet) => (own.deadline === undefined ? undefined : own.deadline * 1000 + MARGIN)

/** Their deposit is in the contract. It is also true when the answer to the deposit got lost and only the contract knows. */
export const holds = (own: KeptSheet) => !over(own) && (!!own.links.take || !!own.stored?.some(({ mine }) => mine))

/**
 * How long a deposit without an answer can still get in. The transaction is good for a minute,
 * but the approval made with the fingerprint is good for 720 ledgers, about an hour, and anybody
 * who saw it could send it again. Half an hour more covers slow ledgers.
 */
export const SETTLED = 90 * 60_000

/**
 * Whether the error of a deposit says for sure that it is not in the contract and cannot get in: the contract said no before it was
 * sent, or the network refused it. `signed`: approved with a fingerprint. The network may refuse that one and its approval is still good.
 */
export const cannotGetIn = (why: string, signed: boolean) => why === 'NoAnswer' || (!signed && ['Failed', 'Refused'].includes(why))

/** From when an empty spot means that the deposit never got in, in milliseconds: the offer closed, or nothing signed here is good any more. */
export function sureAt(own: KeptSheet): number | undefined {
  const closes = closesAt(own)
  const settled = own.unsure === undefined ? undefined : own.unsure + SETTLED
  return closes === undefined || settled === undefined ? closes ?? settled : Math.min(closes, settled)
}

/**
 * Whether the browser may forget this sheet without losing the way back to a deposit.
 * While it is being opened it may not, here or in another tab: the deposit is the last step.
 * A deposit whose answer got lost can still arrive for a while, so an empty spot only counts
 * when the contract said so after `sureAt`. An offer can stay open for days, and without that
 * limit one lost answer would keep this browser out of every other sheet until it closed.
 */
export function mayForget(own: KeptSheet): boolean {
  if (over(own)) return true
  if (holds(own)) return false
  if (own.unsent) return true
  const sure = sureAt(own)
  return sure !== undefined && own.asked !== undefined && own.asked >= sure
}

/** The other person usually answers within minutes, so the page asks often at first. An offer can stay open for days, and then once a minute is enough. */
export const QUICK = 10 * 60_000
/** How long until the page asks the contract again, having waited that long, in milliseconds. */
export const askAfter = (waited: number) => (waited < QUICK ? 6_000 : 60_000)
