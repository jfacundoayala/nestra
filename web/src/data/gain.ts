import { SHEET } from '../layout/pack'
import { EMILY, EMILY_ALONE, EMILY_DEAL, PIECES, TIERS, snapshot } from '../purchase/demo'
import { withFee, type Money } from '../purchase/money'

/**
 * What the person of the example pays for one piece in each of three ways.
 * The whole sheet, the shared spot, the percentages and the step are computed
 * from the prices of the demo (purchase/demo.ts), which are the ones the
 * contract uses. The price of the piece on its own is an example constant of
 * the demo and the real case is typed from docs/field-notes.md.
 */

/** One whole sheet at the first price of the demo, which applies from 3 sheets, as the shop charges it and without cutting. */
export const WHOLE_BARE = TIERS[0]!.price
/** The same sheet bought through NESTRA, so with its service. The figure the last-spot screen shows. */
export const WHOLE = withFee(WHOLE_BARE)
/** The same piece ordered on its own and already cut. An example price of the demo. */
export const LOOSE = EMILY_ALONE
/** Her spot on the shared sheet, with cutting and the service, once the sheet is full. */
export const SHARED = EMILY_DEAL.cost

const less = (than: Money) => ({ amount: than - SHARED, percent: Math.round((1 - Number(SHARED) / Number(than)) * 100) })
export const LESS_THAN_WHOLE = less(WHOLE)
export const LESS_THAN_LOOSE = less(LOOSE)
/** Against a whole sheet without our service, which is what a person alone at a shop would compare with. */
export const LESS_THAN_BARE = less(WHOLE_BARE)
/** Against the price a whole sheet would have if she joined this same group with one: it would be the fifth, so the price would drop for her too. */
export const WHOLE_FIFTH = withFee(TIERS[1]!.price)
export const LESS_THAN_FIFTH = less(WHOLE_FIFTH)

const piece = PIECES[EMILY]!
/** The part of the sheet her piece takes, in whole percent, and the part she would keep unused if she bought it all. */
export const USED = Math.round(((piece.w * piece.h) / (SHEET.w * SHEET.h)) * 100)
export const UNUSED = 100 - USED
/** The sheet of the example in centimetres, as it is said to a person. */
export const SHEET_CM = `${SHEET.w / 10} × ${SHEET.h / 10} cm`

/** The price of each sheet before and after the last spot, service included. The reason the group pays less. */
export const STEP = [withFee(snapshot(false).price), withFee(snapshot(true).price)] as const

/**
 * The purchase NESTRA started from, as Lucía Paz and Juan Facundo Ayala recall it (docs/field-notes.md).
 * Pesos. There are no receipts and the leftover was not measured.
 */
const [WOOD, TRANSPORT] = [70_000, 50_000]
export const CASE = { wood: WOOD, transport: TRANSPORT, extra: Math.round((TRANSPORT / WOOD) * 100) }
export const FIELD_NOTES = 'https://github.com/jfacundoayala/nestra/blob/main/docs/field-notes.md'
