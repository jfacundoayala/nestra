import { expect, test } from 'vitest'
import { allOffers, type Offer } from './offers'
import { drawn, DRAWN, home, slabOf, START, THIN, thickOf, turned } from './slab'

const offer = (id: string) => allOffers([]).find((one) => one.id === id)!

test('a sheet or an offcut is drawn with its own size and the thickness its material states', () => {
  expect(slabOf(offer('mdf-three'))).toEqual({ w: 1200, h: 800, material: 'mdf', mm: 3 })
  expect(slabOf(offer('marble-two'))).toEqual({ w: 1200, h: 600, material: 'marble', mm: 20 })
  expect(slabOf(offer('eucalyptus'))).toEqual({ w: 300, h: 200, material: 'eucalyptus', mm: 15 })
})

test('paint, paper and boxes of tiles are never drawn as a slab', () => {
  for (const id of ['paint-four', 'tiles-four', 'tiles-three', 'reams']) expect(slabOf(offer(id)), id).toBeNull()
})

test('a material that states no thickness is drawn without claiming one', () => {
  expect(thickOf('granite')).toBeUndefined()
  const slab = slabOf({ id: 'x', kind: 'offcut', look: 'wood', material: 'granite', size: { w: 500, h: 250 }, tag: 'forSale' } satisfies Offer)!
  expect(slab.mm).toBeUndefined()
  expect(drawn(slab)).toEqual({ w: DRAWN, h: DRAWN / 2, d: THIN, bigger: false })
  expect(slabOf({ id: 'x', kind: 'offcut', look: 'wood', material: 'mdf', tag: 'forSale' })).toBeNull()
})

test('the drawing keeps the proportions, and says when the thickness is drawn bigger', () => {
  // 3 mm on a 1200 mm sheet would be less than a pixel.
  expect(drawn({ w: 1200, h: 800, material: 'mdf', mm: 3 })).toEqual({ w: 132, h: 88, d: THIN, bigger: true })
  // 15 mm on a 300 mm offcut is seen as it is.
  expect(drawn({ w: 300, h: 200, material: 'eucalyptus', mm: 15 })).toEqual({ w: 132, h: 88, d: 7, bigger: false })
  // Taller than wide: the longest side is the one that fits.
  expect(drawn({ w: 600, h: 1200, material: 'marble', mm: 20 })).toMatchObject({ w: 66, h: 132 })
})

test('going back to the start takes the short way round, from any turn', () => {
  expect([START, 45, 345, 720 + START, -330, 209, 211].map(home)).toEqual([START, START, 360 + START, 720 + START, -330, START, 360 + START])
  for (const any of [-1000, -15, 0, 100, 4000]) expect(turned(home(any))).toBe(START)
})

test('an angle is always told from 0 to 359', () => {
  expect([0, 30, 360, 375, -15, -720.2].map(turned)).toEqual([0, 30, 0, 15, 345, 0])
})
