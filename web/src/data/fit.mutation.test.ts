import { expect, test } from 'vitest'
import { EMILY, PIECES } from '../purchase/demo'
import { FIT_START, fitOf } from './fit'
import type { Offer } from './offers'

const offcut = (w: number, h: number) => ({ id: 'x', kind: 'offcut', look: 'wood', material: 'mdf', size: { w, h }, tag: 'forSale', split: { pays: 1n, owner: 1n } }) as Offer
// An offcut is free up to its edges.
const inside = (placed: { x: number; y: number; w: number; h: number }[], w: number, h: number) =>
  placed.every((one) => one.x >= 0 && one.y >= 0 && one.x + one.w <= w && one.y + one.h <= h)

test('one piece too big is enough to say no, even if the others fit', () => {
  expect(fitOf([{ w: 100, h: 100, count: 1 }, { w: 400, h: 50, count: 1 }], offcut(300, 200))?.state).toBe('no')
})

test('a square wider than the short side does not fit', () => {
  expect(fitOf([{ w: 210, h: 210, count: 1 }], offcut(300, 200))?.state).toBe('no')
})

test('pieces that fit only with some of them turned are found', () => {
  const got = fitOf([{ w: 90, h: 172, count: 1 }, { w: 372, h: 280, count: 1 }], offcut(414, 458))
  expect(got?.state).toBe('turned')
  expect(inside(got!.placed!, 414, 458)).toBe(true)
})

test('the search never uses more room than the offcut has', () => {
  const got = fitOf([{ w: 108, h: 14, count: 1 }, { w: 112, h: 128, count: 1 }, { w: 32, h: 148, count: 1 }], offcut(142, 298))
  expect(got?.state).toBe('check')
})

test('Cut opens with one copy of the example piece, not turned', () => {
  const { w, h } = PIECES[EMILY]!
  expect(FIT_START).toBe(`mdf/${w}x${h}`)
})
