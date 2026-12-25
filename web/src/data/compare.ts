import type { Post, Step } from '../store'
import { EMILY_DEAL } from '../purchase/demo'
import { money, type Money } from '../purchase/money'
import { allOffers, type Offer } from './offers'
import { costOf, mineOf, openSpots, SHOPS, type Shop } from './shops'

/** One thing a person could order, with what the page already knows of it. Nothing here says which one is better. */
export interface Option {
  offer: Offer
  /** The final price, with the service included. */
  cost: Money
  /** People still needed. Absent for an offcut. */
  missing?: number
  shop?: Shop
}

/** The open sheets of the shops and the last spot, in the order of Explore. A group order of whole sheets is another way of buying and is left out. */
export function options(posts: Post[], taken: Record<string, number[]>, step: Step): Option[] {
  return allOffers(posts).flatMap((offer): Option[] => {
    const shop = SHOPS.find(({ id }) => id === offer.shop)
    if (offer.row) {
      const arrived = taken[offer.row.id]
      return [{ offer, shop, cost: costOf(offer.row, mineOf(offer.row, arrived)), missing: openSpots(offer.row, arrived).length }]
    }
    return offer.kind === 'spot' ? [{ offer, shop, cost: EMILY_DEAL.cost, missing: step === 'none' ? 1 : 0 }] : []
  })
}

/** The most a round trip may cost here, in the unit of the demo. */
export const TRIP_MAX = 1000
/** What the person typed as the cost of their trip: nothing, a sum, or something that is not one. */
export function tripOf(text: string): Money | 'bad' | undefined {
  if (text === '') return undefined
  // A number field keeps ".5" as typed, so it is taken as 0.5.
  return /^(\d+(\.\d{1,2})?|\.\d{1,2})$/.test(text) && Number(text) <= TRIP_MAX ? money(text.startsWith('.') ? `0${text}` : text) : 'bad'
}
