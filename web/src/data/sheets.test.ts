import { expect, test } from 'vitest'
import { coverage, pack, SHEET } from '../layout/pack'
import { MATERIALS } from './offers'
import { formatFor, formatOf, FORMATS, LONGEST, OTHER, sheetRight, sheetWrong } from './sheets'

test('the first sheet is the one of the demo and every sheet can be planned on', () => {
  expect(FORMATS[0]!.size).toEqual(SHEET)
  expect(FORMATS[0]!.shop).toBeUndefined()
  for (const { size, shop, id, materials } of FORMATS) {
    expect(sheetRight(size)).toBe(true)
    expect(formatOf(size, materials?.[0])).toBe(id)
    if (id !== 'demo') expect(shop).toBeTruthy()
  }
  expect(formatOf({ w: 2000, h: 1000 })).toBe(OTHER)
})

test('a sheet has sides of 100 to 5000 mm, in whole numbers', () => {
  for (const bad of [{ w: 99, h: 800 }, { w: 800, h: 5001 }, { w: 0, h: 0 }, { w: 800.5, h: 800 }, { w: NaN, h: 800 }])
    expect(sheetRight(bad)).toBe(false)
  for (const bad of [{ w: 99, h: 800 }, { w: 800, h: 5001 }]) expect(sheetWrong(bad)).toBe('sheetBad')
  expect(sheetRight({ w: 100, h: 600 })).toBe(true)
  expect(sheetRight({ w: 5000, h: 5000 })).toBe(true)
})

test('a sheet too long for its width is refused, because its plan could not be read', () => {
  expect(LONGEST).toBe(6)
  for (const long of [{ w: 100, h: 5000 }, { w: 5000, h: 100 }, { w: 500, h: 3001 }]) expect(sheetWrong(long)).toBe('sheetLong')
  for (const fine of [{ w: 500, h: 3000 }, { w: 3000, h: 500 }]) expect(sheetWrong(fine)).toBeUndefined()
})

test('a format names a material only when the list has that very one', () => {
  for (const { materials } of FORMATS) for (const material of materials ?? []) expect(MATERIALS.map((m) => m.id)).toContain(material)
  // The list has melamine of 18 mm, but its MDF is 3 mm.
  expect(FORMATS.filter((f) => f.materials).map((f) => [f.id, f.materials])).toEqual([['board-18', ['melamine']], ['acrylic', ['acrylic']], ['aluminium', ['aluminium']], ['pvc', ['pvc']]])
})

test('acrylic and PVC measure the same, and the material says which shop publishes it', () => {
  const both = { w: 1220, h: 2440 }
  expect(FORMATS.filter(({ size }) => size.w === both.w && size.h === both.h).map(({ id }) => id)).toEqual(['acrylic', 'pvc'])
  expect([formatOf(both, 'pvc'), formatOf(both, 'acrylic'), formatOf(both, 'mdf'), formatOf(both)]).toEqual(['pvc', 'acrylic', 'acrylic', 'acrylic'])
  expect([formatFor(both, 'pvc')?.shop, formatFor(both, 'mdf')]).toEqual(['Polgraf', undefined])
  expect([formatOf({ w: 1000, h: 2000 }), formatFor({ w: 1000, h: 2000 }, 'aluminium')?.shop]).toEqual(['aluminium', 'Alumina Argentina'])
})

// The four pieces of scripts/prices.py for MDF 5.5 mm: (1830 - 30) / 2 by (2600 - 30) / 2.
test('four quarters fill a published sheet and not the one of the demo', () => {
  const [quarters, sheet] = [[{ w: 900, h: 1285, count: 4 }], { w: 1830, h: 2600 }]
  const placed = pack(quarters, false, sheet)!
  expect(placed).toHaveLength(4)
  expect(coverage(placed, sheet).toFixed(2)).toBe('97.23')
  expect(pack(quarters, true)).toBeNull()
})
