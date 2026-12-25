import type { TextKey } from '../i18n/texts'
import { fits, GAP, pack, SHEET, type Piece, type Placed, type Size } from '../layout/pack'
import { EMILY, PIECES } from '../purchase/demo'
import type { Step } from '../store'
import type { Offer } from './offers'
import { allPieces, LETTERS, SPARE, writePlan, type Plan } from './plan'
import { mineOf, openSpots, placedOf } from './shops'

/**
 * Whether somebody's pieces go in the free place of an offer. Geometry only, with the search of Cut:
 * 'check' means that search found no layout, not that none exists. 'no' is only said when it is proven.
 */
export type Fit = 'fits' | 'turned' | 'check' | 'no'
export const FIT_TEXT: Record<Fit, TextKey> = { fits: 'fitYes', turned: 'fitTurn', check: 'fitCheck', no: 'fitNo' }

type Part = Omit<Placed, 'piece'>
export interface Free {
  spot: Part
  sheet: Size
  /** What is already on the sheet. */
  others: Placed[]
}

/** The free rectangle of an offer, its sheet and what is already on it. Nothing for paint, tiles, reams or a full sheet. */
export function spotOf(offer: Offer, arrived: number[] = [], step: Step = 'none'): Free | undefined {
  const { row } = offer
  if (row) {
    if (row.litres || row.box || !openSpots(row, arrived).length) return
    const mine = mineOf(row, arrived)
    return { spot: row.spots[mine]!.parts[0]!, sheet: row.sheet, others: placedOf(row).filter(({ piece }) => piece !== mine) }
  }
  if (offer.kind === 'spot') {
    if (step !== 'none') return
    const { x, y, w, h } = PIECES[EMILY]!
    return { spot: { x, y, w, h }, sheet: SHEET, others: PIECES.filter((_, i) => i !== EMILY) }
  }
  // An offcut is all of it free, up to its edges.
  if (offer.kind === 'offcut' && offer.size) return { spot: { x: 0, y: 0, ...offer.size }, sheet: offer.size, others: [] }
}

const [short, long] = [({ w, h }: Size) => Math.min(w, h), ({ w, h }: Size) => Math.max(w, h)]
const area = (pieces: Piece[]) => pieces.reduce((sum, { w, h, count }) => sum + w * h * count, 0)

export function fitOf(pieces: Piece[], offer: Offer, arrived?: number[], step?: Step): { state: Fit; placed?: Placed[] } | undefined {
  const free = spotOf(offer, arrived, step)
  if (!free || !pieces.length) return
  const { spot, sheet, others } = free
  // Proven: a piece longer or wider than the place whichever way it is turned, or more surface than there is.
  if (pieces.some((piece) => short(piece) > short(spot) || long(piece) > long(spot)) || area(pieces) > spot.w * spot.h) return { state: 'no' }
  // The place as a sheet of its own. Its edges are already apart from the neighbours, so the margin of the search is given back.
  const room = { w: spot.w + 2 * GAP, h: spot.h + 2 * GAP }
  const tries: [Fit, () => Placed[] | null][] = [
    ['fits', () => pack(pieces, false, room)],
    ['turned', () => pack(pieces, true, room)],
    ['turned', () => pack(pieces.map(({ w, h, count }) => ({ w: h, h: w, count })), false, room)],
  ]
  for (const [state, search] of tries) {
    const placed = search()?.map((one) => ({ ...one, x: one.x + spot.x - GAP, y: one.y + spot.y - GAP }))
    // On a shared sheet the result is looked at again with the rule of the contract, next to what is already there.
    if (placed && (offer.kind === 'offcut' || fits([...others, ...placed], sheet))) return { state, placed }
  }
  return { state: 'check' }
}

/** The same for a plan brought from Cut, spare piece included. Only for an offer of the plan's material. */
export const fitFor = (plan: Plan, offer: Offer, arrived?: number[], step?: Step) =>
  (plan.material === offer.material ? fitOf(allPieces(plan), offer, arrived, step) : undefined)

/** The plan Cut opens with for somebody who asks whether their piece fits: one example piece, the size of the open place of the demo, to change. */
export const FIT_START = writePlan({ material: 'mdf', pieces: [{ w: PIECES[EMILY]!.w, h: PIECES[EMILY]!.h, count: 1 }], turn: false })

/** The letter of a piece of the plan, as Cut writes it. */
export const letterOf = (plan: Pick<Plan, 'pieces' | 'spare'>, piece: number) => (plan.spare && piece === plan.pieces.length ? SPARE : LETTERS[piece]!)
