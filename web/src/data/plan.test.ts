import { expect, test } from 'vitest'
import { readPlan, writePlan } from './plan'

test('W10: a plan travels whole inside its link', () => {
  const plan = { material: 'acrylic', pieces: [{ w: 690, h: 760, count: 1 }, { w: 150, h: 100, count: 4 }], turn: true }
  expect(writePlan(plan)).toBe('acrylic/690x760,150x100x4/turn')
  expect(readPlan(writePlan(plan))).toEqual(plan)
  expect(readPlan('mdf/20x30')).toEqual({ material: 'mdf', pieces: [{ w: 20, h: 30, count: 1 }], turn: false })
})

test.each(['', 'mdf', 'mdf/', 'gold/20x30', 'mdf/0x30', 'mdf/6000x30', 'mdf/20x30x0', 'mdf/20x30x11', 'mdf/20x30,', 'mdf/-20x30', 'mdf/2e3x30', 'mdf/<b>x30', `mdf/${Array(9).fill('20x30').join(',')}`])('W10: %j is not a plan', (text) => {
  expect(readPlan(text)).toBeUndefined()
})
