import type { TextKey } from '../i18n/texts'

/**
 * Prices published by Argentine shops, read on 23 December 2026, in pesos.
 * We start with sheets for 4 people: fewer spots fill up sooner.
 * The sums are in scripts/prices.py, which stops if a number here is not the
 * same: each one pays for the part of the sheet they use, plus the cutting and
 * the 4 % service fee.
 */
export const SAVINGS: { id: string; /** Which picture it has. */ material: string; name: TextKey; piece: string; people: number; alone: number; nestra: number; grouped?: number }[] = [
  // `grouped`: the same shared sheet, when it is one of the 10 of a larger order.
  { id: 'melamine', material: 'melamine', name: 'savingsMelamine', piece: '136 × 90 cm', people: 4, alone: 36_278, nestra: 29_534, grouped: 27_016 },
  { id: 'mdf-5', material: 'mdf', name: 'savingsMdf5', piece: '128,5 × 90 cm', people: 4, alone: 22_423, nestra: 13_221 },
  { id: 'mdf-18', material: 'mdf', name: 'savingsMdf18', piece: '136 × 90 cm', people: 4, alone: 33_292, nestra: 27_462 },
  { id: 'acrylic', material: 'acrylic', name: 'savingsAcrylic', piece: '59 × 59 cm', people: 6, alone: 49_500, nestra: 32_026 },
]
