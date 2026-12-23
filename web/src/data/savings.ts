import type { TextKey } from '../i18n/texts'

/**
 * Prices published by Argentine shops, read on 23 December 2026, in pesos.
 * The sums are in nestra-docs/docs/cuentas_precios.py: the sheet is shared by
 * the part each one uses, plus the cutting and the 4 % service fee.
 */
export const SAVINGS: { id: string; name: TextKey; piece: string; people: number; alone: number; nestra: number }[] = [
  { id: 'acrylic', name: 'savingsAcrylic', piece: '59 × 59 cm', people: 8, alone: 49_500, nestra: 32_143 },
  { id: 'mdf-5', name: 'savingsMdf5', piece: '100 × 90 cm', people: 6, alone: 17_450, nestra: 11_827 },
  { id: 'mdf-18', name: 'savingsMdf18', piece: '180 × 90 cm', people: 3, alone: 44_062, nestra: 35_164 },
]
