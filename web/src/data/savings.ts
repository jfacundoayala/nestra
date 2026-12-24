import type { TextKey } from '../i18n/texts'

/**
 * Prices published by Argentine shops, read on 23 December 2026, in pesos.
 * The sums are in scripts/prices.py, which stops if a number here is not the
 * same: each one pays for the part of the sheet they use, plus the cutting and
 * the 4 % service fee.
 */
export const SAVINGS: { id: string; name: TextKey; piece: string; people: number; alone: number; nestra: number; grouped?: number }[] = [
  // `grouped`: the same shared sheet, when it is one of the 10 of a larger order.
  { id: 'melamine', name: 'savingsMelamine', piece: '180 × 90 cm', people: 3, alone: 48_015, nestra: 37_926, grouped: 34_569 },
  { id: 'mdf-5', name: 'savingsMdf5', piece: '100 × 90 cm', people: 6, alone: 17_450, nestra: 11_827 },
  { id: 'mdf-18', name: 'savingsMdf18', piece: '180 × 90 cm', people: 3, alone: 44_062, nestra: 35_164 },
  { id: 'acrylic', name: 'savingsAcrylic', piece: '59 × 59 cm', people: 6, alone: 49_500, nestra: 32_026 },
]
