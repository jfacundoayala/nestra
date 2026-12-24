import { MATERIALS, PAPER, type Offer } from './offers'
import { PAINT } from './shops'
import type { Size } from '../layout/pack'

/** A flat sheet or slab to draw. Without `mm`, nobody stated its thickness. */
export interface Slab extends Size { material: string; mm?: number }

/** The longest side of the drawing and the least thickness an eye can see, in pixels. */
export const DRAWN = 132
export const THIN = 5
/** What one tap of a button or an arrow key turns, in degrees. */
export const STEP = 15

/** The thickness a material states, in millimetres. Never a guess. */
export const thickOf = (material: string): number | undefined => MATERIALS.find((m) => m.id === material)?.mm

/** What to draw for an offer. Paint, paper and boxes of tiles are not one flat piece. */
export function slabOf(offer: Offer): Slab | null {
  const { material, row } = offer
  if (material === PAINT || material === PAPER || row?.litres || row?.box) return null
  const size = row ? row.sheet : offer.size
  return size && size.w > 0 && size.h > 0 ? { w: size.w, h: size.h, material, mm: thickOf(material) } : null
}

/** Its box on the screen, in pixels. `bigger` when the thickness had to be drawn larger than it is. */
export function drawn({ w, h, mm }: Slab, most = DRAWN) {
  const scale = most / Math.max(w, h)
  const real = (mm ?? 0) * scale
  return { w: Math.round(w * scale), h: Math.round(h * scale), d: Math.round(Math.max(real, THIN)), bigger: mm !== undefined && real < THIN }
}

/** How it is turned when the page opens, in degrees. */
export const START = 30
/** The same angle as the start that is nearest to this one, so going back is never the long way round. */
export const home = (degrees: number) => degrees + ((((START - degrees) % 360) + 540) % 360) - 180

/** Any angle, as one from 0 to 359. */
export const turned = (degrees: number) => ((Math.round(degrees) % 360) + 360) % 360
