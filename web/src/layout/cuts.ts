import { money, withFee, type Money } from '../purchase/money'
import { GAP, pack, SHEET, type Piece, type Placed, type Size } from './pack'

/** A part of the sheet, between two straight cuts on each side. */
interface Panel { x0: number; y0: number; x1: number; y1: number }

const AXES = [{ at: 'x', long: 'w', from: 'x0', to: 'x1' }, { at: 'y', long: 'h', from: 'y0', to: 'y1' }] as const
type Axis = (typeof AXES)[number]

/**
 * Straight side-to-side saw passes this layout needs, or null when it cannot be cut that way.
 * It counts one way of cutting, not the best one: every free line in one direction first, then each part on its own.
 */
export function passes(placed: Placed[], sheet: Size = SHEET): number | null {
  return count(placed, { x0: 0, y0: 0, x1: sheet.w, y1: sheet.h })
}

function count(pieces: Placed[], panel: Panel): number | null {
  if (!pieces.length) return 0
  const box: Panel = {
    x0: Math.min(...pieces.map((p) => p.x)), y0: Math.min(...pieces.map((p) => p.y)),
    x1: Math.max(...pieces.map((p) => p.x + p.w)), y1: Math.max(...pieces.map((p) => p.y + p.h)),
  }
  // What is left over on each side comes off with one pass.
  const trims = [box.x0 > panel.x0, box.y0 > panel.y0, box.x1 < panel.x1, box.y1 < panel.y1].filter(Boolean).length
  if (pieces.length === 1) return trims
  const ways = AXES.map((axis) => along(pieces, box, axis)).filter((n) => n !== null)
  return ways.length ? trims + Math.min(...ways) : null
}

/** Every line across the panel that touches no piece, cut one after another. */
function along(pieces: Placed[], box: Panel, { at, long, from, to }: Axis): number | null {
  const groups: Placed[][] = []
  let end = -Infinity
  for (const piece of [...pieces].sort((a, b) => a[at] - b[at])) {
    if (piece[at] >= end) groups.push([])
    groups.at(-1)!.push(piece)
    end = Math.max(end, piece[at] + piece[long])
  }
  if (groups.length < 2) return null
  let total = groups.length - 1
  let start = box[from]
  for (const group of groups) {
    const line = Math.max(...group.map((p) => p[at] + p[long]))
    const inside = count(group, { ...box, [from]: start, [to]: line })
    if (inside === null) return null
    total += inside
    // The saw eats the gap. With more room than that, the next part needs a trim of its own.
    start = line + GAP
  }
  return total
}

/** How many times a better order is looked at again for one better still. */
const ROUNDS = 4

/** The same pieces in a few other orders: as entered, by area, by height, by width, reversed. */
export function orders(pieces: Piece[]): Piece[][] {
  const by = (size: (piece: Piece) => number) => [...pieces].sort((a, b) => size(b) - size(a))
  return [pieces, by((p) => p.w * p.h), by((p) => p.h), by((p) => p.w), [...pieces].reverse()]
}

/**
 * The valid layout with the fewest passes among those orders, with the person's own turn setting.
 * When one of them takes fewer, its own orders are tried too, so taking the answer leaves nothing better to offer.
 * It tries a handful of orders, so a layout with fewer passes may exist.
 */
export function fewest(pieces: Piece[], turn: boolean, sheet: Size = SHEET): { pieces: Piece[]; placed: Placed[]; passes: number } | undefined {
  let best: ReturnType<typeof fewest>
  const tried = new Set<string>()
  for (let from = pieces, round = 0; round < ROUNDS; round++) {
    const before = best
    for (const order of orders(from)) {
      const key = JSON.stringify(order)
      if (tried.has(key)) continue
      tried.add(key)
      const placed = pack(order, turn, sheet)
      const n = placed ? passes(placed, sheet) : null
      if (placed && n !== null && (!best || n < best.passes)) best = { pieces: order, placed, passes: n }
    }
    if (!best || best === before) break
    from = best.pieces
  }
  return best
}

/** An example price for one pass, in the unit of the demo. The person replaces it with their shop's. */
export const PASS_EXAMPLE = '0.50'
export const PASS_MAX = 100

/** The price somebody typed for one pass, or nothing when it is not a price. */
export const passPrice = (text: string): Money | undefined =>
  /^(\d{1,3}(\.\d{1,2})?|\.\d{1,2})$/.test(text) && Number(text) <= PASS_MAX ? money(text.startsWith('.') ? `0${text}` : text) : undefined

/** What that many passes cost, with the service included. `fixed` is what the workshop charges once for the job, whatever the passes. */
export const passCost = (price: Money, n: number, fixed: Money = 0n): Money => withFee(price * BigInt(n) + fixed)
