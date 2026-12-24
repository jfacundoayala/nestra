import { SHEET, type Piece, type Size } from '../layout/pack'
import { MATERIALS } from './offers'
import { sameSheet, sheetRight } from './sheets'

/**
 * A cut plan inside a link: mdf/690x760,150x100x4/turn/1830x2600. Nothing of the person goes in it.
 * The sheet is written only when it is not the one of the demo, so the links from before stay the same.
 */
export interface Plan { material: string; pieces: Piece[]; turn: boolean; sheet?: Size }

export const LETTERS = 'ABCDEFGH'

export const writePlan = ({ material, pieces, turn, sheet = SHEET }: Plan) =>
  [material, pieces.map(({ w, h, count }) => `${w}x${h}${count > 1 ? `x${count}` : ''}`).join(','), ...(turn ? ['turn'] : []), ...(sameSheet(sheet, SHEET) ? [] : [`${sheet.w}x${sheet.h}`])].join('/')

/** Anybody can write a link, so only what the page itself could have written is taken. */
export function readPlan(text: string): Plan | undefined {
  const [material, list = '', ...rest] = text.split('/')
  const pieces = list.split(',').map((one) => {
    const [, w, h, count = '1'] = /^(\d{1,4})x(\d{1,4})(?:x(\d{1,2}))?$/.exec(one) ?? []
    return { w: Number(w), h: Number(h), count: Number(count) }
  })
  const right = ({ w, h, count }: Piece) => w >= 1 && w <= 5000 && h >= 1 && h <= 5000 && count >= 1 && count <= 10
  if (!material || !MATERIALS.some(({ id }) => id === material) || pieces.length > LETTERS.length || !pieces.every(right)) return
  const turn = rest[0] === 'turn'
  // The sheet comes after the turn, when there is one.
  const [, w, h] = /^(\d{1,4})x(\d{1,4})$/.exec(rest[turn ? 1 : 0] ?? '') ?? []
  if (!w) return { material, pieces, turn }
  const sheet = { w: Number(w), h: Number(h) }
  return sheetRight(sheet) ? { material, pieces, turn, sheet } : undefined
}
