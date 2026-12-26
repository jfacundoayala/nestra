import { SHEET, type Size } from '../layout/pack'
import { MATERIALS, unitOf, type Offer, type Unit } from './offers'

/** The turn sheet of a material: the same piece turned a little more in each frame, in rows from left to right. */
export const FRAMES = 36
export const COLUMNS = 6
export const ROWS = FRAMES / COLUMNS
/** What one frame turns, in degrees. */
export const STEP = 360 / FRAMES

/** Any angle, as the frame that shows it best. */
export const frameOf = (degrees: number) => ((Math.round(degrees / STEP) % FRAMES) + FRAMES) % FRAMES
/** Where a frame is in the sheet. */
export const placeOf = (frame: number) => ({ column: frame % COLUMNS, row: Math.floor(frame / COLUMNS) })

/** A place in the picture, counted from its centre in parts of what is seen: from -0.5 to 0.5. */
export interface Point { x: number; y: number }
/** How close the picture is, and how far it was moved. */
export interface View extends Point { scale: number }
export const WHOLE: View = { scale: 1, x: 0, y: 0 }
/** Any closer than this and the picture has nothing more to show. */
export const CLOSEST = 3

const between = (n: number, least: number, most: number) => Math.min(Math.max(n, least), most)
/** It is never smaller than its frame, and never moves past its own edges. */
function kept({ scale, x, y }: View): View {
  const near = between(scale, 1, CLOSEST)
  const room = (near - 1) / 2
  // Adding zero turns -0 into 0.
  return { scale: near, x: between(x, -room, room) + 0, y: between(y, -room, room) + 0 }
}
export const moved = (view: View, x: number, y: number) => kept({ ...view, x: view.x + x, y: view.y + y })
/** Closer or further away, while what is at `at` stays where it is. */
export function zoomed(view: View, scale: number, at: Point = WHOLE): View {
  const near = between(scale, 1, CLOSEST)
  const grows = near / view.scale
  return kept({ scale: near, x: at.x - (at.x - view.x) * grows, y: at.y - (at.y - view.y) * grows })
}
export const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
/** One finger goes from `was` to `now` while the other one stays. */
export const pinched = (view: View, was: Point, now: Point, other: Point) => zoomed(view, (view.scale * apart(now, other)) / Math.max(apart(was, other), 0.01), other)

/** The thickness a material states, in millimetres. */
export const thickOf = (material: string) => MATERIALS.find(({ id }) => id === material)?.mm

const ALL = { sheet: 'viewSheet', slab: 'viewSlab', length: 'viewLength', hide: 'viewHide' } as const satisfies Record<Unit, string>
/** An order of several sheets, of several lengths or of several pieces of hide. */
const EACH = { sheet: 'viewEach', slab: 'viewEach', length: 'viewEachLength', hide: 'viewEachHide' } as const satisfies Record<Unit, string>
/** What the measurements next to the picture are of: all of what people share, one unit of an order, or the piece on offer. */
export function shownOf({ kind, material, size, row, group }: Offer): { size: Size; what: 'viewTile' | (typeof ALL)[Unit] | (typeof EACH)[Unit] | 'viewPiece' } {
  if (row?.box || group?.tiles) return { size, what: 'viewTile' }
  if (row || kind === 'spot') return { size: row?.sheet ?? SHEET, what: ALL[unitOf(material)] }
  return { size, what: group ? EACH[unitOf(material)] : 'viewPiece' }
}
