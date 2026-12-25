import type { Step } from '../store'
import { EMILY_DEPOSIT, EMILY_REFUND, snapshot } from './demo'
import type { Money } from './money'
import type { Deal } from './prices'

/** The purchase of the demo from the side of who sells: the shop, the workshop and NESTRA. */

/** `OrderState` in the contract, by its number. */
export const [HELD, DISPUTED, PAID, REFUNDED] = [0, 1, 2, 3]
/** The buyers in the order the screen shows them: sign shop, small business, Sarah, Mike and Emily. */
export const EMILY_AT = 4

/**
 * How the purchase stands: what the contract says, or what the simulation reached.
 * `Failed`: nobody is paid and everything goes back. `ready`: the shop said it can be picked up.
 */
export interface Seen { status: 'Open' | 'Settled' | 'Failed'; ready: boolean; emilyIn: boolean; states: number[]; returned: Money[] }
/** One buyer. `deal` is what their part pays, while it is a sale. */
export interface Position { who: string; deposit: Money; returned: Money; state: number; deal?: Deal }
/**
 * What one side still has to collect, what it already has and what waits for the arbiter.
 * `paid` is what the contract counts as paid. If a transfer fails the contract keeps that sum as `Owed`
 * inside the program and still says Paid. In the demo the shop and the workshop can always receive.
 */
export interface Collects { due: Money; paid: Money; onHold: Money }
export type Moment = 'open' | 'full' | 'closed' | 'ready' | 'reported' | 'part' | 'paid' | 'undone'
export interface Side {
  positions: Position[]
  /** Sheets that count so far. */
  units: number
  /** The money of this purchase that the program has now. */
  held: Money
  /** The part of it that goes back to the buyers. */
  change: Money
  shop: Collects
  workshop: Collects
  /** `paid` is set aside inside the program. It has not gone to NESTRA. */
  nestra: Collects
  moment: Moment
}

/** The simulation, where every step does what the demo contract does. */
export function simulatedSeen(step: Step): Seen {
  const done = step === 'picked'
  const failed = step === 'undone' || step === 'returned'
  const { orders, seats } = snapshot(true)
  // The other four take their change at the end, as `finish` does in the demo contract.
  const returned = [...orders, ...seats].map(({ deposit, deal }) => (done ? deposit - deal.cost : 0n))
  if (['refunded', 'ready', 'reported'].includes(step)) returned[EMILY_AT] = EMILY_REFUND
  if (step === 'returned') returned[EMILY_AT] = EMILY_DEPOSIT
  const states = returned.map(() => (done ? PAID : HELD))
  if (step === 'reported') states[EMILY_AT] = DISPUTED
  return {
    status: failed ? 'Failed' : step === 'none' || step === 'deposited' ? 'Open' : 'Settled',
    ready: ['ready', 'reported', 'picked'].includes(step), emilyIn: step !== 'none', states, returned,
  }
}

/** Her part came undone, whatever happened to the others: the contract says so when it answers her step. */
export const emilyUndone = (seen: Seen): Seen => ({ ...seen, states: seen.states.map((state, i) => (i === EMILY_AT ? REFUNDED : state)) })

/**
 * Who has the money and who collects it. A shared sheet only counts when it is full,
 * so before the purchase closes this is what would happen if it closed as it is.
 */
export function sellerSide(seen: Seen): Side {
  const { units, orders, seats } = snapshot(seen.emilyIn)
  const sold = seen.status !== 'Failed'
  const positions: Position[] = [...orders, ...seats.map((seat) => ({ ...seat, deal: seen.emilyIn ? seat.deal : undefined }))].map(({ who, deposit, deal }, i) => ({
    who, deposit: i === EMILY_AT && !seen.emilyIn ? 0n : deposit, returned: seen.returned[i]!, state: seen.states[i]!,
    deal: sold && seen.states[i] !== REFUNDED ? deal : undefined,
  }))
  const add = (amount: (one: Position) => Money) => positions.reduce((sum, one) => sum + amount(one), 0n)
  const collects = (part: 'shop' | 'workshop' | 'nestra'): Collects => {
    const when = (state: number) => add((one) => (one.deal && one.state === state ? one.deal[part] : 0n))
    return { due: when(HELD), paid: when(PAID), onHold: when(DISPUTED) }
  }
  const buying = positions.filter((one) => one.deal)
  const some = (state: number) => buying.some((one) => one.state === state)
  const moment: Moment = !sold ? 'undone'
    : seen.status === 'Open' ? (seen.emilyIn ? 'full' : 'open')
    : buying.length > 0 && buying.every((one) => one.state === PAID) ? 'paid'
    : some(DISPUTED) ? 'reported' : some(PAID) ? 'part' : seen.ready ? 'ready' : 'closed'
  return {
    positions, units, moment,
    held: add((one) => one.deposit - one.returned - (one.state === PAID ? (one.deal?.cost ?? 0n) : 0n)),
    change: add((one) => one.deposit - one.returned - (one.deal?.cost ?? 0n)),
    shop: collects('shop'), workshop: collects('workshop'), nestra: collects('nestra'),
  }
}

/** What the screen has of the contract: its last answer, or why there is none. `reading` is for a read the person is told about. */
export interface Asked<T> { chain?: T; reading: boolean; trouble?: 'notAnswered' | 'sellerNotDemo' }
/** The name of the error for a purchase that is not the one of the demo (stellar/seller.ts). */
export const NOT_DEMO = 'NotDemo'
/** An answer takes the place of the one before. A failure leaves none, so old numbers never stay next to it. */
export const heard = <T>(answer: { chain: T } | { error: unknown }): Asked<T> =>
  'chain' in answer ? { chain: answer.chain, reading: false }
    : { reading: false, trouble: answer.error instanceof Error && answer.error.name === NOT_DEMO ? 'sellerNotDemo' : 'notAnswered' }

/** All of it together, whatever has happened to each part. */
export const whole = ({ due, paid, onHold }: Collects): Money => due + paid + onHold
