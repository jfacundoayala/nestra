import { expect, test } from 'vitest'
import { EMILY_DEAL } from '../purchase/demo'
import { money } from '../purchase/money'
import { BUDGET_MAX, budgetOf, choices, within } from './budget'
import { options } from './compare'
import { admitted, QUESTIONS, type Answers } from './guide'
import { allOffers, MATERIALS } from './offers'

const ALL = QUESTIONS.reduce<Partial<Answers>[]>((list, { id, options }) => list.flatMap((one) => options.map(([value]) => ({ ...one, [id]: value }))), [{}]) as Answers[]
const box: Answers = { make: 'box', place: 'inside', weight: 'light', finish: 'any' }
const all = choices([], {}, 'none')
const ids = (list: { offer: { id: string } }[]) => list.map(({ offer }) => offer.id)

test('N1: the budget is nothing, a sum above zero with up to two decimals, or wrong', () => {
  expect(budgetOf('')).toBeUndefined()
  expect(budgetOf('15')).toBe(money('15'))
  expect(budgetOf('14.68')).toBe(money('14.68'))
  expect(budgetOf(String(BUDGET_MAX))).toBe(money('1000'))
  expect(budgetOf('.5')).toBe(money('0.50'))
  for (const wrong of ['0', '0.00', '-1', 'abc', '1001', '12.345', '1e2']) expect(budgetOf(wrong), wrong).toBe('bad')
})

test('N1: the choices are the open sheets, the last spot and the offcuts, with the price of the page and in the order of Explore', () => {
  expect(ids(all)).toEqual(allOffers([]).filter(({ kind }) => kind !== 'group').map(({ id }) => id))
  const sheets = options([], {}, 'none')
  for (const one of all) {
    if (one.offer.kind === 'offcut') {
      expect(one.cost).toBe(one.offer.split!.pays)
      expect(one.missing).toBeUndefined()
    } else expect(one).toEqual(sheets.find(({ offer }) => offer.id === one.offer.id))
  }
  expect(all.find(({ offer }) => offer.id === 'last-spot')!.cost).toBe(EMILY_DEAL.cost)
  // What a person posted is a choice too.
  const mine = choices([{ id: 'p1', material: 'mdf', w: 300, h: 200, sale: true, price: '5', place: '' }], {}, 'none').at(-1)!
  expect([mine.offer.id, mine.cost]).toEqual(['p1', money('5.20')])
})

test('N1: what nobody can take any more is not a choice', () => {
  // The last spot after the deposit, and a sheet whose spots are all taken.
  expect(ids(choices([], {}, 'deposited'))).toEqual(ids(all).filter((id) => id !== 'last-spot'))
  expect(ids(choices([], { 'mdf-two': [1] }, 'none'))).toEqual(ids(all).filter((id) => id !== 'mdf-two'))
  // With a spot still open the sheet stays.
  expect(ids(choices([], { 'mdf-three': [1] }, 'none'))).toEqual(ids(all))
  for (const { missing } of choices([], { 'mdf-two': [1], 'mdf-three': [1, 2] }, 'closed')) expect(missing).not.toBe(0)
})

test('N1: only materials the guide admits for the use are shown, and never above the budget', () => {
  for (const answers of ALL) {
    for (const max of ['1', '10', '15', '30', '1000'].map(money)) {
      const { materials, shown, other, from } = within(all, max, answers)
      expect(materials).toEqual(admitted(answers))
      for (const { offer, cost } of shown) {
        expect(materials, JSON.stringify(answers)).toContain(offer.material)
        expect(cost <= max).toBe(true)
      }
      // Nothing is left out or moved: the same order as the choices.
      expect(ids(shown)).toEqual(ids(all.filter(({ offer, cost }) => materials.includes(offer.material) && cost <= max)))
      expect(other).toBe(all.filter(({ offer, cost }) => !materials.includes(offer.material) && cost <= max).length)
      expect(shown.length + other).toBe(all.filter(({ cost }) => cost <= max).length)
      if (shown.length) expect(from! <= shown[0]!.cost).toBe(true)
      if (answers.weight === 'lots') expect([materials, shown, from]).toEqual([[], [], undefined])
    }
  }
})

test('N1: a cheaper thing of another material is counted and not offered', () => {
  // For a box the guide admits MDF, cardboard and acrylic. The eucalyptus and PVC offcuts cost 2.00 and stay out.
  const found = within(all, money('15'), box)
  expect(found.materials).toEqual(['mdf', 'greyboard', 'acrylic'])
  expect(ids(found.shown)).toEqual(['last-spot', 'acrylic', 'card-four'])
  expect(found.shown.map(({ cost }) => cost)).toEqual([EMILY_DEAL.cost, money('6.24'), money('2.86')])
  expect(ids(all.filter(({ cost }) => cost <= money('2')))).toEqual(['eucalyptus', 'pvc'])
  expect(ids(found.shown)).not.toContain('eucalyptus')
  expect(found.other).toBe(13)
  expect(found.from).toBe(money('2.86'))
})

test('N1: a larger budget only adds, and one below everything shows nothing but says the lowest price', () => {
  let before: string[] = []
  for (const max of ['1', '3', '7', '15', '20', '30', '200'].map(money)) {
    const now = ids(within(all, max, box).shown)
    for (const id of before) expect(now).toContain(id)
    before = now
  }
  expect(before.length).toBeGreaterThan(5)
  expect(within(all, money('1'), box)).toMatchObject({ shown: [], other: 0, from: money('2.86') })
})

test('N1: every material says its thickness in its name, and there is one of each', () => {
  for (const { id, mm, name } of MATERIALS) for (const text of name) expect(text, id).toContain(`${mm} mm`)
  expect(new Set(MATERIALS.map(({ id }) => id)).size).toBe(MATERIALS.length)
})
