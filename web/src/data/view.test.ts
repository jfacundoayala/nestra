import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { allOffers, closeOf, MATERIALS, turnOf } from './offers'
import { TELL } from './tell'
import { apart, CLOSEST, frameOf, FRAMES, moved, pinched, placeOf, shownOf, STEP, thickOf, WHOLE, zoomed } from './view'

test('an angle shows the nearest frame, and a whole turn goes back to the first one', () => {
  expect([0, 4, 5, 10, 90, 354, 355, 360, 370].map(frameOf)).toEqual([0, 0, 1, 1, 9, 35, 0, 0, 1])
  expect([-10, -4, -90, -360, -3610].map(frameOf)).toEqual([35, 0, 27, 0, 35])
  for (let frame = 0; frame < FRAMES; frame++) expect(frameOf(frame * STEP)).toBe(frame)
})

test('the frames are read as a page, six in each row', () => {
  expect([0, 5, 6, 20, 35].map(placeOf)).toEqual([{ column: 0, row: 0 }, { column: 5, row: 0 }, { column: 0, row: 1 }, { column: 2, row: 3 }, { column: 5, row: 5 }])
})

test('the picture never gets smaller than its frame nor closer than it has detail for', () => {
  expect(zoomed(WHOLE, 0.2)).toEqual(WHOLE)
  expect(zoomed(WHOLE, 2)).toEqual({ scale: 2, x: 0, y: 0 })
  expect(zoomed(WHOLE, 99).scale).toBe(CLOSEST)
  // Back to its whole size it is in its place again, wherever it was.
  expect(zoomed({ scale: 3, x: 1, y: -1 }, 1)).toEqual(WHOLE)
})

test('what somebody points at stays under the finger while it comes closer', () => {
  const at = { x: 0.25, y: -0.1 }
  const near = zoomed(WHOLE, 2, at)
  // The point of the picture that was there: (at - moved) / scale.
  expect([(at.x - near.x) / near.scale, (at.y - near.y) / near.scale]).toEqual([at.x, at.y])
  const nearer = zoomed(near, 3, at)
  expect((at.x - nearer.x) / nearer.scale).toBeCloseTo(at.x)
})

test('it moves only as far as its own edges, and whole it does not move', () => {
  expect(moved(WHOLE, 0.3, -0.3)).toEqual(WHOLE)
  const near = zoomed(WHOLE, 2)
  expect(moved(near, 0.2, -0.1)).toEqual({ scale: 2, x: 0.2, y: -0.1 })
  expect(moved(near, 9, -9)).toEqual({ scale: 2, x: 0.5, y: -0.5 })
})

test('two fingers twice as far apart make it twice as big, and together on one point they break nothing', () => {
  const other = { x: -0.1, y: 0 }
  expect(pinched(WHOLE, { x: 0.1, y: 0 }, { x: 0.3, y: 0 }, other).scale).toBeCloseTo(2)
  expect(pinched(WHOLE, other, { x: 0.3, y: 0 }, other).scale).toBe(CLOSEST)
  expect(apart({ x: 0, y: 0 }, { x: 0.3, y: 0.4 })).toBeCloseTo(0.5)
})

test('next to the picture are the measurements of the sheet, the tile or the piece on offer', () => {
  const shown = (id: string) => shownOf(allOffers([]).find((one) => one.id === id)!)
  expect(shown('mdf-three')).toEqual({ size: { w: 1200, h: 800 }, what: 'viewSheet' })
  expect(shown('last-spot')).toEqual({ size: { w: 1200, h: 800 }, what: 'viewSheet' })
  expect(shown('granite-three')).toEqual({ size: { w: 1200, h: 600 }, what: 'viewSlab' })
  expect(shown('tiles-three').what).toBe('viewTile')
  expect(shown('tile-mural')).toEqual({ size: shown('tiles-three').size, what: 'viewTile' })
  expect(shown('plant-boxes')).toEqual({ size: { w: 1200, h: 800 }, what: 'viewEach' })
  // Fabric is a length of a roll, and leather the useful part of a hide.
  expect(shown('tarp-four')).toEqual({ size: { w: 3000, h: 1500 }, what: 'viewLength' })
  expect(shown('leather-two')).toEqual({ size: { w: 1500, h: 800 }, what: 'viewHide' })
  expect(shown('book-fair')).toEqual({ size: { w: 3000, h: 1400 }, what: 'viewEachLength' })
  expect(shown('craft-fair')).toEqual({ size: { w: 1500, h: 800 }, what: 'viewEachHide' })
  expect(shown('eucalyptus')).toEqual({ size: { w: 300, h: 200 }, what: 'viewPiece' })
})

test('every material has its pictures to turn and to look at closely, its thickness and how to tell it', () => {
  const ids: string[] = MATERIALS.map(({ id }) => id)
  expect(Object.keys(TELL).sort()).toEqual([...ids].sort())
  for (const id of ids) {
    for (const file of [turnOf(id), closeOf(id)]) expect(existsSync(`public${file}`), file).toBe(true)
    expect(thickOf(id), id).toBeGreaterThan(0)
  }
})
