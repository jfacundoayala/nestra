import { expect, test } from 'vitest'
import { labelsOf, readPlan } from './plan'

const at = (piece: number) => ({ piece, x: 0, y: 0, w: 1, h: 1 })

test('copies of a piece are numbered, a single piece and the spare are not', () => {
  const plan = { pieces: [{ w: 10, h: 10, count: 2 }, { w: 20, h: 20, count: 1 }], spare: { w: 5, h: 5 } }
  expect(labelsOf([at(0), at(0), at(1), at(2)], plan)).toEqual(['A1', 'A2', 'B', 'R'])
  expect(labelsOf([at(0), at(1), at(0)], { pieces: plan.pieces })).toEqual(['A1', 'B', 'A2'])
})

test('the edges of what a link may carry are taken', () => {
  expect(readPlan('mdf/20x30x10')?.pieces).toEqual([{ w: 20, h: 30, count: 10 }])
  expect(readPlan('mdf/5000x30')?.pieces).toEqual([{ w: 5000, h: 30, count: 1 }])
  expect(readPlan('mdf/5001x30')).toBeUndefined()
  expect(readPlan(`mdf/${Array(8).fill('20x30').join(',')}`)?.pieces).toHaveLength(8)
})
