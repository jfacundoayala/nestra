import { expect, test } from 'vitest'
import { FORMATS, sameSheet } from './sheets'

test('two sheets are the same only when both sides match', () => {
  expect(sameSheet({ w: 1830, h: 2600 }, { w: 1830, h: 2600 })).toBe(true)
  expect(sameSheet({ w: 1830, h: 2600 }, { w: 1830, h: 2750 })).toBe(false)
  expect(sameSheet({ w: 1830, h: 2600 }, { w: 1220, h: 2600 })).toBe(false)
})

// scripts/prices.py computes the savings on these very sizes.
test('the published formats keep their sizes in millimetres', () => {
  expect(Object.fromEntries(FORMATS.map(({ id, size }) => [id, [size.w, size.h]]))).toEqual({
    demo: [1200, 800], 'mdf-5': [1830, 2600], 'board-18': [1830, 2750], acrylic: [1220, 2440], aluminium: [1000, 2000], pvc: [1220, 2440],
  })
})
