import { money } from './money'
import { orderDeal, seatDeal, unitPrice, type Order, type Seat, type Tier } from './prices'
import type { Placed } from '../layout/pack'

/** The official example (docs/project.md, section 4). People and prices are made up. */

export const TIERS: Tier[] = [
  { minUnits: 3, price: money('42') },
  { minUnits: 5, price: money('39') },
]
export const ORDERS: Order[] = [
  { who: 'signShop', units: 2 },
  { who: 'maker', units: 2 },
]
/** Work = preparation (18, split like the sheet) plus each one's own cutting (9, 7 and 5). */
export const SEATS: Seat[] = [
  { who: 'sarah', weight: 60n, work: money('19.80') },
  { who: 'mike', weight: 24n, work: money('11.32') },
  { who: 'emily', weight: 16n, work: money('7.88') },
]
export const EMILY = 2
export const EMILY_DEPOSIT = money('20')
export const EMILY_ALONE = money('22')
/** What the automatic people put in (contracts/demo). */
export const SARAH_DEPOSIT = money('58')
export const MIKE_DEPOSIT = money('32')

export const PIECES: Placed[] = [
  { x: 10, y: 10, w: 690, h: 760, piece: 0 },
  { x: 710, y: 10, w: 460, h: 456, piece: 1 },
  { x: 710, y: 476, w: 460, h: 304, piece: 2 },
]

const WHOLE_UNITS = ORDERS.reduce((sum, order) => sum + order.units, 0)

/** Everyone's numbers, with and without Emily. The shared sheet only counts when it is full. */
export function snapshot(emilyIsIn: boolean) {
  const units = WHOLE_UNITS + (emilyIsIn ? 1 : 0)
  const price = unitPrice(TIERS, units)!
  return {
    units,
    price,
    orders: ORDERS.map((order) => ({ ...order, deal: orderDeal(price, order.units) })),
    seats: SEATS.map((seat, index) => ({ ...seat, deal: seatDeal(SEATS, index, price) })),
  }
}

export const EMILY_DEAL = seatDeal(SEATS, EMILY, TIERS.at(-1)!.price)
export const EMILY_REFUND = EMILY_DEPOSIT - EMILY_DEAL.cost
