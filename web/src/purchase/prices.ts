import { afterFee, withFee, type Money } from './money'

/** The same sums as the contract, so the screen shows what the contract will do. */

export interface Tier { minUnits: number; price: Money }
export interface Order { who: string; units: number }
export interface Seat { who: string; weight: bigint; work: Money }
export interface Deal { cost: Money; shop: Money; workshop: Money; nestra: Money }

/** Price of one unit for this many units, or null below the first tier. */
export function unitPrice(tiers: Tier[], units: number): Money | null {
  return tiers.filter((tier) => units >= tier.minUnits).at(-1)?.price ?? null
}

export function orderDeal(price: Money, units: number): Deal {
  const shop = afterFee(price * BigInt(units))
  const cost = withFee(price) * BigInt(units)
  return { cost, shop, workshop: 0n, nestra: cost - shop }
}

/** Rounded down. The last seat takes what is left, so the parts add up to the price. */
function seatPart(seats: Seat[], index: number, price: Money): Money {
  const total = seats.reduce((sum, seat) => sum + seat.weight, 0n)
  const part = (seat: Seat) => (price * seat.weight) / total
  if (index < seats.length - 1) return part(seats[index]!)
  return price - seats.slice(0, index).reduce((sum, seat) => sum + part(seat), 0n)
}

export function seatDeal(seats: Seat[], index: number, price: Money): Deal {
  const part = seatPart(seats, index, price)
  const { work } = seats[index]!
  const cost = withFee(part + work)
  const [shop, workshop] = [afterFee(part), afterFee(work)]
  return { cost, shop, workshop, nestra: cost - shop - workshop }
}
