import type { Money } from '../purchase/money'
import type { Post, Step } from '../store'
import { options, TRIP_MAX, tripOf, type Option } from './compare'
import { admitted, type Answers } from './guide'
import { allOffers } from './offers'

/** Left by the button of Explore, so Compare opens with the budget unfolded. */
export const BUDGET_ASKED = 'nestra-budget'

/** The most somebody may write as their budget, in the unit of the demo. */
export const BUDGET_MAX = TRIP_MAX
/** What the person typed as the most they can pay: nothing, a sum above zero, or something that is not one. */
export function budgetOf(text: string): Money | 'bad' | undefined {
  const sum = tripOf(text)
  return sum === 0n ? 'bad' : sum
}

/** Everything with a final price that one person could still take: the sheets with a spot open, the last spot until it is taken and the offcuts, in the order of Explore. */
export function choices(posts: Post[], taken: Record<string, number[]>, step: Step): Option[] {
  const sheets = new Map(options(posts, taken, step).map((one) => [one.offer.id, one]))
  return allOffers(posts).flatMap((offer): Option[] => {
    const sheet = sheets.get(offer.id)
    return sheet ? (sheet.missing === 0 ? [] : [sheet]) : offer.kind === 'offcut' && offer.split ? [{ offer, cost: offer.split.pays }] : []
  })
}

export interface Within {
  /** The materials the guide admits for that use. */
  materials: string[]
  /** Of those materials and inside the budget, in the order they came. */
  shown: Option[]
  /** The lowest final price among those materials, when there is any. */
  from?: Money
  /** Inside the budget but of a material the guide does not admit for that use. Counted, never offered. */
  other: number
}

/**
 * What fits a budget without changing what the thing is made of. The price never picks the material:
 * the guide does, and each material has one thickness, so nothing gets thinner to cost less.
 */
export function within(all: Option[], max: Money, answers: Answers): Within {
  const materials = admitted(answers)
  const [ours, rest] = [all.filter(({ offer }) => materials.includes(offer.material)), all.filter(({ offer }) => !materials.includes(offer.material))]
  return {
    materials,
    shown: ours.filter(({ cost }) => cost <= max),
    from: ours.reduce<Money | undefined>((least, { cost }) => (least === undefined || cost < least ? cost : least), undefined),
    other: rest.filter(({ cost }) => cost <= max).length,
  }
}
