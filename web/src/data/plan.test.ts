import { expect, test, vi } from 'vitest'
import { allPieces, CARRIED, carried, carry, dropCarried, readPlan, writePlan } from './plan'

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

test('N2: the spare piece goes last in the link, and only when there is one', () => {
  const plan = { material: 'mdf', pieces: [{ w: 900, h: 1285, count: 2 }], turn: true, sheet: { w: 1830, h: 2600 }, spare: { w: 150, h: 100 } }
  expect(writePlan(plan)).toBe('mdf/900x1285x2/turn/1830x2600/spare150x100')
  expect(readPlan(writePlan(plan))).toEqual(plan)
  const small = { material: 'mdf', pieces: [{ w: 20, h: 30, count: 1 }], turn: false, spare: { w: 20, h: 30 } }
  expect(writePlan(small)).toBe('mdf/20x30/spare20x30')
  expect(readPlan(writePlan(small))).toEqual(small)
  expect(readPlan('mdf/20x30/turn/spare5000x1')).toEqual({ ...small, turn: true, spare: { w: 5000, h: 1 } })
  // Without one, the links are the ones from before.
  expect(writePlan({ ...plan, spare: undefined })).toBe('mdf/900x1285x2/turn/1830x2600')
  expect(writePlan({ ...small, spare: undefined })).toBe('mdf/20x30')
  expect(readPlan('mdf/20x30')).not.toHaveProperty('spare')
  expect(readPlan('mdf/20x30/turn/1830x2600')).not.toHaveProperty('spare')
})

test.each(['mdf/20x30/spare0x5', 'mdf/20x30/spare6000x5', 'mdf/20x30/spare5x5/turn', 'mdf/20x30/spare5x5/spare5x5', 'mdf/20x30/spare5x5/1830x2600', 'mdf/20x30/spare5', 'mdf/20x30/spare5x5x2', 'mdf/20x30/spare-5x5', 'mdf/20x30/spare12345x5'])('N2: %j has a spare piece the page would not write', (text) => {
  expect(readPlan(text)).toBeUndefined()
})

test('N2: all the pieces are the ones entered and then the spare, once', () => {
  const pieces = [{ w: 20, h: 30, count: 3 }]
  expect(allPieces({ pieces })).toBe(pieces)
  expect(allPieces({ pieces, spare: { w: 5, h: 6 } })).toEqual([...pieces, { w: 5, h: 6, count: 1 }])
})

test('N3: a plan is carried from Cut whole, and without a place to keep it nothing breaks', () => {
  // Tests run without a browser: there is nowhere to keep it.
  const plan = { material: 'mdf', pieces: [{ w: 460, h: 304, count: 1 }], turn: false, spare: { w: 100, h: 50 } }
  expect(() => carry(plan)).not.toThrow()
  expect(carried()).toBeUndefined()
  expect(() => dropCarried()).not.toThrow()
  const kept = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) })
  expect(carried()).toBeUndefined()
  carry(plan)
  expect(kept.get(CARRIED)).toBe('mdf/460x304/spare100x50')
  expect(carried()).toEqual(plan)
  // What somebody else wrote there is read like a link: only a plan of ours is taken.
  kept.set(CARRIED, 'gold/1x1')
  expect(carried()).toBeUndefined()
  carry(plan)
  dropCarried()
  expect(carried()).toBeUndefined()
  vi.unstubAllGlobals()
})
