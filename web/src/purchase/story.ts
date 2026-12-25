import type { TextKey } from '../i18n/texts'
import type { Step } from '../store'
import { snapshot } from './demo'
import { withFee, type Money } from './money'
import { unitPrice, type Tier } from './prices'

/**
 * What happened in one purchase, told from the records the contract writes
 * each time something moves (the events of contracts/nestra/src/lib.rs).
 * Nothing here talks to the network: stellar/events.ts reads the records and
 * this turns them into lines a person can read, and into sums that must add up.
 */

/** One record of the contract, with its own fields. Money in ten-millionths. */
export type Fact =
  | { kind: 'created'; supplier: string }
  | { kind: 'workshop_set'; workshop: string }
  | { kind: 'joined'; buyer: string; qty: number; deposit: Money }
  | { kind: 'shared_opened'; shared: number; seats: number }
  | { kind: 'seat_taken'; shared: number; seat: number; buyer: string; deposit: Money; complete: boolean }
  /** `price` is what the shop charges for one sheet, before the service. 0 when the purchase failed. */
  | { kind: 'closed'; price: Money }
  /** `reviewUntil`: the second, in Unix time, when the time to report a problem ends. */
  | { kind: 'ready'; reviewUntil: bigint }
  | { kind: 'paid'; buyer: string; supplier: Money; workshop: Money; fee: Money }
  | { kind: 'disputed'; buyer: string }
  | { kind: 'undone'; buyer: string }
  | { kind: 'returned'; buyer: string; amount: Money }
  | { kind: 'owed'; workshop: string; amount: Money }
  | { kind: 'shared_dropped'; shared: number }
  | { kind: 'collected'; to: string; amount: Money }

export const KINDS: Fact['kind'][] = ['created', 'workshop_set', 'joined', 'shared_opened', 'seat_taken', 'closed', 'ready', 'paid', 'disputed', 'undone', 'returned', 'owed', 'shared_dropped', 'collected']

/** A record and where it is written. The simulation has no time and no transaction. */
export type Told = Fact & { purchase?: number; at?: string; hash?: string }

/** The people of the demo. `last`: whoever took the last spot, when the page cannot say it was Emily. */
export type Role = 'sarah' | 'mike' | 'emily' | 'last' | 'signShop' | 'maker'
/** Somebody the page can name, or only their address. */
export type Who = { role: Role } | { address: string }

export interface StoryLine {
  text: TextKey
  who?: Who
  /** The amounts the text names, by the name it gives them. */
  money?: Record<string, Money>
  n?: number
  before?: number
  at?: string
  hash?: string
}

const NAMES = snapshot(true)

/**
 * Who is who in a purchase of the demo. Its contract always sets it up in the
 * same order (`prepare` in contracts/demo): the seats are Sarah, Mike and the
 * visitor, and the two whole-sheet orders are the sign shop and the maker.
 * A purchase from any other shop gets no names.
 */
export function demoCast(events: Told[], demoShop: string | undefined, last: Role = 'emily'): Map<string, Role> {
  const cast = new Map<string, Role>()
  if (!demoShop || !events.some((one) => one.kind === 'created' && one.supplier === demoShop)) return cast
  let orders = 0
  for (const one of events) {
    if (one.kind === 'seat_taken' && one.shared === 0) {
      const who = NAMES.seats[one.seat]?.who as Role | undefined
      if (who) cast.set(one.buyer, who === 'emily' ? last : who)
    }
    if (one.kind === 'joined') {
      const who = NAMES.orders[orders++]?.who as Role | undefined
      if (who && !cast.has(one.buyer)) cast.set(one.buyer, who)
    }
  }
  return cast
}

/** Sheets that count for the price: the whole ones, and each shared one that is full and was not left out. */
export function sheetsOf(events: Told[]): { whole: number; shared: number } {
  let whole = 0
  const full = new Set<number>()
  for (const one of events) {
    if (one.kind === 'joined') whole += one.qty
    if (one.kind === 'seat_taken' && one.complete) full.add(one.shared)
    if (one.kind === 'shared_dropped') full.delete(one.shared)
  }
  return { whole, shared: full.size }
}

/**
 * One line for each thing that happened, in the order it happened.
 * `tiers`: the prices the shop published, which the records do not carry. With
 * them the line of the closing can say which step of the price was reached.
 */
export function storyLines(events: Told[], cast: Map<string, Role> = new Map(), tiers?: Tier[]): StoryLine[] {
  const who = (address: string): Who => (cast.has(address) ? { role: cast.get(address)! } : { address })
  const complained = new Set<string>()
  let reviewUntil: bigint | undefined
  return events.flatMap((one): StoryLine[] => {
    const where = { at: one.at, hash: one.hash }
    switch (one.kind) {
      case 'created': return [{ text: 'storyCreated', ...where }]
      case 'workshop_set': return [{ text: 'storyWorkshopSet', ...where }]
      case 'shared_opened': return [{ text: 'storySharedOpened', n: one.seats, ...where }]
      case 'joined': return [{ text: one.qty === 1 ? 'storyJoinedOne' : 'storyJoined', who: who(one.buyer), n: one.qty, money: { amount: one.deposit }, ...where }]
      case 'seat_taken': return [
        { text: 'storySeatTaken', who: who(one.buyer), n: one.seat + 1, money: { amount: one.deposit }, ...where },
        ...(one.complete ? [{ text: 'storySheetFull' as const, ...where }] : []),
      ]
      case 'closed': {
        if (one.price === 0n) return [{ text: 'storyClosedFailed', ...where }]
        const money = { price: withFee(one.price) }
        // Without the first records the sheets cannot be counted, so no number is said.
        if (!fromTheStart(events)) return [{ text: 'storyClosedPrice', money, ...where }]
        const { whole, shared } = sheetsOf(events.slice(0, events.indexOf(one)))
        const n = whole + shared
        // Only said when the published prices give this very price, and a dearer one without the shared sheets.
        const was = tiers && shared > 0 && unitPrice(tiers, n) === one.price ? unitPrice(tiers, whole) : null
        if (was && was > one.price) return [{ text: 'storyClosedStep', n, before: whole, money: { ...money, was: withFee(was) }, ...where }]
        return [{ text: 'storyClosed', n, money, ...where }]
      }
      case 'returned': return [{ text: 'storyReturned', who: who(one.buyer), money: { amount: one.amount }, ...where }]
      case 'ready':
        reviewUntil = one.reviewUntil
        return [{ text: 'storyReady', ...where }]
      case 'disputed':
        complained.add(one.buyer)
        return [{ text: 'storyDisputed', who: who(one.buyer), ...where }]
      case 'paid': {
        // Before the time to report a problem ends, only the buyer can let the payment go (`confirm`).
        // After a complaint it may have been the arbiter, and after that time anyone can ask for it.
        const inTime = one.at === undefined || (reviewUntil !== undefined && BigInt(Math.floor(Date.parse(one.at) / 1000)) < reviewUntil)
        const confirmed = !complained.has(one.buyer) && inTime
        if (one.workshop === 0n) return [{ text: confirmed ? 'storyPaidConfirmedWhole' : 'storyPaidWhole', who: who(one.buyer), money: { shop: one.supplier, fee: one.fee }, ...where }]
        return [{ text: confirmed ? 'storyPaidConfirmed' : 'storyPaid', who: who(one.buyer), money: { shop: one.supplier, workshop: one.workshop, fee: one.fee }, ...where }]
      }
      case 'undone': return [{ text: 'storyUndone', who: who(one.buyer), ...where }]
      case 'owed': return [{ text: 'storyOwed', money: { amount: one.amount }, ...where }]
      case 'shared_dropped': return [{ text: 'storySharedDropped', ...where }]
      case 'collected': return [{ text: 'storyCollected', money: { amount: one.amount }, ...where }]
    }
  })
}

export interface StoryTotals {
  /** Everything that came into the contract for this purchase. */
  deposited: Money
  /** What went back to the buyers. */
  back: Money
  shop: Money
  workshop: Money
  /** NESTRA's service, which stays set aside in the contract. */
  service: Money
  /** What the records do not show as gone: deposited less all the rest. */
  held: Money
}

/** The sums of the records. They are whole numbers, so they add up exactly or they do not. */
export function storyTotals(events: Told[]): StoryTotals {
  const sum = { deposited: 0n, back: 0n, shop: 0n, workshop: 0n, service: 0n }
  for (const one of events) {
    if (one.kind === 'joined' || one.kind === 'seat_taken') sum.deposited += one.deposit
    if (one.kind === 'returned') sum.back += one.amount
    if (one.kind === 'paid') {
      sum.shop += one.supplier
      sum.workshop += one.workshop
      sum.service += one.fee
    }
    // The transfer to the workshop failed in that same payment (`pay` in the contract), so the amount never left.
    if (one.kind === 'owed') sum.workshop -= one.amount
  }
  return { ...sum, held: sum.deposited - sum.back - sum.shop - sum.workshop - sum.service }
}

/** The story starts where the purchase started. The network forgets old records, and then the first ones are missing. */
export const fromTheStart = (events: Told[]) => events[0]?.kind === 'created'
/** The purchase closed and nothing of it is left in the contract: all of it was paid or went back, also when it failed. */
export const finished = (events: Told[]) => fromTheStart(events) && events.some((one) => one.kind === 'closed') && storyTotals(events).held === 0n

/** When it was written, in the time of the network (UTC), which is the same for everybody who checks it. */
export function whenText(at: string, english: boolean): string {
  const date = new Date(at)
  if (Number.isNaN(date.getTime())) return ''
  const two = (value: number) => String(value).padStart(2, '0')
  const month = (english ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'])[date.getUTCMonth()]!
  return `${date.getUTCDate()} ${month} ${date.getUTCFullYear()} · ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}:${two(date.getUTCSeconds())} UTC`
}

/** A day as people write it. `day` is YYYY-MM-DD. */
export function dayText(day: string, english: boolean): string {
  const [year, month, date] = day.split('-').map(Number)
  const name = (english
    ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    : ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'])[month! - 1]!
  return english ? `${date} ${name} ${year}` : `${date} de ${name} de ${year}`
}

/** What Stellar calls a transaction: 64 letters and numbers. Anything else gets no link. */
export const txLink = (explorer: string | undefined, hash: string | undefined) =>
  explorer && hash && /^[0-9a-f]{64}$/.test(hash) ? `${explorer}/tx/${hash}` : undefined

/** In the simulation the people are their own addresses. */
export const SIMULATED_CAST = new Map<string, Role>((['sarah', 'mike', 'emily', 'signShop', 'maker'] as const).map((role) => [role, role]))

/**
 * The same story without a network, up to where the person got in the demo.
 * The numbers are the ones the screens show (purchase/demo.ts). It has no times
 * and no transactions, because none exist.
 */
export function simulatedStory(step: Step): Told[] {
  const { seats, orders, price } = snapshot(true)
  const [sarah, mike, emily] = seats as [typeof seats[0], typeof seats[0], typeof seats[0]]
  const told: Told[] = [
    { kind: 'created', supplier: 'shop' },
    { kind: 'workshop_set', workshop: 'workshop' },
    { kind: 'shared_opened', shared: 0, seats: seats.length },
    { kind: 'seat_taken', shared: 0, seat: 0, buyer: sarah.who, deposit: sarah.deposit, complete: false },
    { kind: 'seat_taken', shared: 0, seat: 1, buyer: mike.who, deposit: mike.deposit, complete: false },
    ...orders.map((order): Told => ({ kind: 'joined', buyer: order.who, qty: order.units, deposit: order.deposit })),
  ]
  if (step === 'none') return told
  told.push({ kind: 'seat_taken', shared: 0, seat: 2, buyer: emily.who, deposit: emily.deposit, complete: true })
  if (step === 'deposited') return told
  told.push({ kind: 'closed', price })
  if (step === 'closed') return told
  if (step === 'undone' || step === 'returned') {
    told.push({ kind: 'undone', buyer: emily.who })
    if (step === 'returned') told.push({ kind: 'returned', buyer: emily.who, amount: emily.deposit })
    return told
  }
  told.push({ kind: 'returned', buyer: emily.who, amount: emily.deposit - emily.deal.cost })
  if (step === 'refunded') return told
  told.push({ kind: 'ready', reviewUntil: 0n })
  if (step === 'ready') return told
  if (step === 'reported') return [...told, { kind: 'disputed', buyer: emily.who }]
  const paid = (who: string, deal: typeof emily.deal): Told => ({ kind: 'paid', buyer: who, supplier: deal.shop, workshop: deal.workshop, fee: deal.nestra })
  told.push(paid(emily.who, emily.deal))
  // The automatic people finish after her, as `finish` does in the demo contract.
  for (const one of [sarah, mike, ...orders]) told.push({ kind: 'returned', buyer: one.who, amount: one.deposit - one.deal.cost }, paid(one.who, one.deal))
  return told
}
