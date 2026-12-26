export interface Size { w: number; h: number }
export interface Piece extends Size { count: number }
export interface Placed extends Size { x: number; y: number; piece: number }

/** All sizes in millimetres. GAP is both the edge margin and the space between pieces. */
export const SHEET: Size = { w: 1200, h: 800 }
export const GAP = 10
const MAX_COPIES = 10
/** `MAX_PIECES` of the contract (contracts/nestra/src/sheet.rs). */
export const MAX_PIECES = 40

const clear = (a: Placed, b: Placed) =>
  a.x + a.w + GAP <= b.x || b.x + b.w + GAP <= a.x || a.y + a.h + GAP <= b.y || b.y + b.h + GAP <= a.y

const insideSheet = (p: Placed, sheet: Size) =>
  p.x >= GAP && p.y >= GAP && p.x + p.w <= sheet.w - GAP && p.y + p.h <= sheet.h - GAP

/** `mismatch`: no pieces, more than the contract takes, or one without a size. */
export type Problem = 'mismatch' | 'outside' | 'overlap'
/** What is wrong with a plan, in the order the contract looks at it (contracts/nestra/src/sheet.rs). It does not say whether straight cuts can make it. */
export const problemOf = (placed: Placed[], sheet = SHEET): Problem | undefined =>
  !placed.length || placed.length > MAX_PIECES ? 'mismatch' : misplaced(placed, sheet)

/** True when every piece has a size, is inside the sheet and none is on top of another. Cut can draw more pieces than the contract takes. */
export const fits = (placed: Placed[], sheet = SHEET): boolean => !misplaced(placed, sheet)

function misplaced(placed: Placed[], sheet: Size): Problem | undefined {
  for (const [i, p] of placed.entries()) {
    if (p.w === 0 || p.h === 0) return 'mismatch'
    if (!insideSheet(p, sheet)) return 'outside'
    if (!placed.slice(0, i).every((q) => clear(p, q))) return 'overlap'
  }
}

const valid = ({ w, h, count }: Piece) =>
  [w, h, count].every((n) => Number.isInteger(n) && n > 0) && count <= MAX_COPIES

/**
 * Places each piece in the first free corner. It is a simple search: null means
 * it found no layout, not that no layout exists.
 */
export function pack(pieces: Piece[], canTurn: boolean, sheet = SHEET): Placed[] | null {
  if (!pieces.every(valid)) return null
  const placed: Placed[] = []
  for (const [index, piece] of pieces.entries()) {
    for (let copy = 0; copy < piece.count; copy++) {
      const spot = firstSpot(placed, index, piece, canTurn, sheet)
      if (!spot) return null
      placed.push(spot)
    }
  }
  return placed
}

function firstSpot(placed: Placed[], piece: number, { w, h }: Size, canTurn: boolean, sheet: Size): Placed | null {
  const rows = [GAP, ...placed.map((p) => p.y + p.h + GAP)]
  const columns = [GAP, ...placed.map((p) => p.x + p.w + GAP)]
  const turns: Size[] = canTurn ? [{ w, h }, { w: h, h: w }] : [{ w, h }]
  for (const size of turns)
    for (const y of rows)
      for (const x of columns) {
        const spot = { ...size, x, y, piece }
        if (fits([...placed, spot], sheet)) return spot
      }
  return null
}

/** The rectangle around several parts of a sheet. */
export function around(parts: Omit<Placed, 'piece'>[]) {
  const [x, y] = [Math.min(...parts.map((one) => one.x)), Math.min(...parts.map((one) => one.y))]
  return { x, y, w: Math.max(...parts.map((one) => one.x + one.w)) - x, h: Math.max(...parts.map((one) => one.y + one.h)) - y }
}
/**
 * How the pieces of one person are drawn: as one place with one outline, so nobody takes them for several places.
 * They stay apart, in one colour, when they do not fill that place or a piece of somebody else is in the middle.
 */
export function asOne(mine: Placed[], others: Placed[]): Placed[] {
  const place = { ...around(mine), piece: mine[0]!.piece }
  return coverage(mine, place) > 90 && others.every((other) => clear(place, other)) ? [place] : mine.map((one) => ({ ...one, piece: place.piece }))
}

/** Part of the sheet these pieces cover, from 0 to 100. */
export const coverage = (sizes: Size[], sheet = SHEET): number =>
  (sizes.reduce((sum, s) => sum + s.w * s.h, 0) / (sheet.w * sheet.h)) * 100
