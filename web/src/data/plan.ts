import { SHEET, type Piece, type Placed, type Size } from '../layout/pack'
import { MATERIALS } from './offers'
import { sameSheet, sheetRight } from './sheets'

/**
 * A cut plan inside a link: mdf/690x760,150x100x4/turn/1830x2600/spare150x100. Nothing of the person goes in it.
 * The sheet is written only when it is not the one of the demo, and the spare piece only when there is one,
 * so the links from before stay the same.
 */
export interface Plan { material: string; pieces: Piece[]; turn: boolean; sheet?: Size; /** One more piece, in case a cut goes wrong. */ spare?: Size }

export const LETTERS = 'ABCDEFGH'
/** The label of the spare piece on a plan. */
export const SPARE = 'R'

/** Everything to cut: the pieces and, after them, the spare one. */
export const allPieces = ({ pieces, spare }: Pick<Plan, 'pieces' | 'spare'>): Piece[] => (spare ? [...pieces, { ...spare, count: 1 }] : pieces)

/** Each piece on the sheet by its letter. Copies of one piece are numbered. */
export const labelsOf = (placed: Placed[], { pieces, spare }: Pick<Plan, 'pieces' | 'spare'>) => placed.map(({ piece }, index) => {
  const letter = spare && piece === pieces.length ? SPARE : LETTERS[piece]!
  const same = (list: Placed[]) => list.filter((one) => one.piece === piece).length
  return same(placed) > 1 ? `${letter}${same(placed.slice(0, index)) + 1}` : letter
})

export const writePlan = ({ material, pieces, turn, sheet = SHEET, spare }: Plan) =>
  [
    material, pieces.map(({ w, h, count }) => `${w}x${h}${count > 1 ? `x${count}` : ''}`).join(','),
    ...(turn ? ['turn'] : []), ...(sameSheet(sheet, SHEET) ? [] : [`${sheet.w}x${sheet.h}`]), ...(spare ? [`spare${spare.w}x${spare.h}`] : []),
  ].join('/')

const side = (n: number) => n >= 1 && n <= 5000

/** Anybody can write a link, so only what the page itself could have written is taken. */
export function readPlan(text: string): Plan | undefined {
  const [material, list = '', ...rest] = text.split('/')
  const pieces = list.split(',').map((one) => {
    const [, w, h, count = '1'] = /^(\d{1,4})x(\d{1,4})(?:x(\d{1,2}))?$/.exec(one) ?? []
    return { w: Number(w), h: Number(h), count: Number(count) }
  })
  const right = ({ w, h, count }: Piece) => side(w) && side(h) && count >= 1 && count <= 10
  if (!material || !MATERIALS.some(({ id }) => id === material) || pieces.length > LETTERS.length || !pieces.every(right)) return
  // The spare piece is the last thing in the link, and nowhere else.
  const [, spareW, spareH] = /^spare(\d{1,4})x(\d{1,4})$/.exec(rest.at(-1) ?? '') ?? []
  const spare = spareW ? { w: Number(spareW), h: Number(spareH) } : undefined
  if (spare) rest.pop()
  if (rest.some((part) => part.startsWith('spare')) || (spare && !(side(spare.w) && side(spare.h)))) return
  const turn = rest[0] === 'turn'
  // The sheet comes after the turn, when there is one.
  const [, w, h] = /^(\d{1,4})x(\d{1,4})$/.exec(rest[turn ? 1 : 0] ?? '') ?? []
  if (!w) return { material, pieces, turn, ...(spare && { spare }) }
  const sheet = { w: Number(w), h: Number(h) }
  return sheetRight(sheet) ? { material, pieces, turn, sheet, ...(spare && { spare }) } : undefined
}

/** The plan somebody takes from Cut to look for a sheet where it fits. It lasts while the tab is open. */
export const CARRIED = 'nestra-plan'

export function carry(plan: Plan) {
  try { sessionStorage.setItem(CARRIED, writePlan(plan)) } catch { /* then Explore opens without the pieces */ }
}

export function carried(): Plan | undefined {
  try { return readPlan(sessionStorage.getItem(CARRIED) ?? '') } catch { return undefined }
}

export function dropCarried() {
  try { sessionStorage.removeItem(CARRIED) } catch { /* nothing was kept */ }
}
