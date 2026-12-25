import type { TextKey } from '../i18n/texts'
import { SHEET, type Size } from '../layout/pack'

/**
 * The sheets to plan on. The first is the made-up one of the demo. The others are
 * sizes a shop publishes (docs/business-model.md, "Where each price comes from" and,
 * for aluminium and PVC, "Buying only a part costs more per square metre").
 * The two 18 mm boards are sold in the same size by the same shop, so they are one format.
 * Acrylic and PVC measure the same too, but each one is what another shop publishes.
 */
export const FORMATS: { id: string; name: TextKey; size: Size; shop?: string; /** The materials of the list that come in it, when the list has that very product. */ materials?: string[] }[] = [
  { id: 'demo', name: 'sheetDemo', size: SHEET },
  { id: 'mdf-5', name: 'savingsMdf5', size: { w: 1830, h: 2600 }, shop: 'Sodimac' },
  { id: 'board-18', name: 'sheetBoard18', size: { w: 1830, h: 2750 }, shop: 'Sodimac', materials: ['melamine'] },
  { id: 'acrylic', name: 'savingsAcrylic', size: { w: 1220, h: 2440 }, shop: 'Mayorista de Acrílicos', materials: ['acrylic'] },
  { id: 'aluminium', name: 'sheetAluminium', size: { w: 1000, h: 2000 }, shop: 'Alumina Argentina', materials: ['aluminium'] },
  { id: 'pvc', name: 'sheetPvc', size: { w: 1220, h: 2440 }, shop: 'Polgraf', materials: ['pvc'] },
]

/** Any other supplier's sheet, typed by the person. */
export const OTHER = 'other'
/** The shortest and the longest side a sheet may have, in millimetres. */
export const SIDE = { min: 100, max: 5000 }

/** The longest side is at most this many times the shortest. Past that the plan is a line nobody can read. */
export const LONGEST = 6

/** The text that says what is wrong with a sheet, or nothing when it can be planned on. */
export const sheetWrong = ({ w, h }: Size): Extract<TextKey, 'sheetBad' | 'sheetLong'> | undefined =>
  ![w, h].every((n) => Number.isInteger(n) && n >= SIDE.min && n <= SIDE.max) ? 'sheetBad' : Math.max(w, h) > LONGEST * Math.min(w, h) ? 'sheetLong' : undefined
export const sheetRight = (sheet: Size) => !sheetWrong(sheet)
export const sameSheet = (a: Size, b: Size) => a.w === b.w && a.h === b.h
/** The format of a sheet. Of two that measure the same, the one of that material. */
export const formatOf = (sheet: Size, material = '') => (formatFor(sheet, material) ?? FORMATS.find(({ size }) => sameSheet(size, sheet)))?.id ?? OTHER
/** The one of this size that a shop publishes for this very material, if there is one. */
export const formatFor = (sheet: Size, material: string) => FORMATS.find(({ size, materials }) => sameSheet(size, sheet) && materials?.includes(material))
