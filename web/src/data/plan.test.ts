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

test('the sheet goes in the link only when it is not the one of the demo', () => {
  const plan = { material: 'mdf', pieces: [{ w: 900, h: 1285, count: 4 }], turn: false }
  expect(writePlan({ ...plan, sheet: { w: 1200, h: 800 } })).toBe('mdf/900x1285x4')
  expect(writePlan({ ...plan, sheet: { w: 1830, h: 2600 } })).toBe('mdf/900x1285x4/1830x2600')
  expect(writePlan({ ...plan, turn: true, sheet: { w: 1830, h: 2600 } })).toBe('mdf/900x1285x4/turn/1830x2600')
  for (const turn of [false, true]) {
    const whole = { ...plan, turn, sheet: { w: 2000, h: 1000 } }
    expect(readPlan(writePlan(whole))).toEqual(whole)
  }
})

test('a link from before the sheets opens on the same sheet as before', () => {
  for (const old of ['mdf/690x760,460x456,460x304', 'acrylic/300x760,460x456,460x304x2/turn'])
    expect(readPlan(old)).not.toHaveProperty('sheet')
})

test.each(['mdf/20x30/99x800', 'mdf/20x30/800x5001', 'mdf/20x30/turn/0x0', 'mdf/20x30/turn/1830x99', 'mdf/20x30/100x5000'])('%j has a sheet that no shop sells', (text) => {
  expect(readPlan(text)).toBeUndefined()
})
