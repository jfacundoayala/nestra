import type { Piece } from '../layout/pack'
import { MATERIALS } from './offers'

/** A cut plan inside a link: mdf/690x760,150x100x4/turn. Nothing of the person goes in it. */
export interface Plan { material: string; pieces: Piece[]; turn: boolean }

export const LETTERS = 'ABCDEFGH'

export const writePlan = ({ material, pieces, turn }: Plan) =>
  [material, pieces.map(({ w, h, count }) => `${w}x${h}${count > 1 ? `x${count}` : ''}`).join(','), ...(turn ? ['turn'] : [])].join('/')

/** Anybody can write a link, so only what the page itself could have written is taken. */
export function readPlan(text: string): Plan | undefined {
  const [material, list = '', turn] = text.split('/')
  const pieces = list.split(',').map((one) => {
    const [, w, h, count = '1'] = /^(\d{1,4})x(\d{1,4})(?:x(\d{1,2}))?$/.exec(one) ?? []
    return { w: Number(w), h: Number(h), count: Number(count) }
  })
  const right = ({ w, h, count }: Piece) => w >= 1 && w <= 5000 && h >= 1 && h <= 5000 && count >= 1 && count <= 10
  if (!material || !MATERIALS.some(({ id }) => id === material) || pieces.length > LETTERS.length || !pieces.every(right)) return
  return { material, pieces, turn: turn === 'turn' }
}
