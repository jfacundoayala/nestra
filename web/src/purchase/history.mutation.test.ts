import { expect, test } from 'vitest'
import { openSpots, ROWS } from '../data/shops'
import { savedHistory, track, type Bought } from './history'

const seen = (step: string, visit: unknown, history: Bought[], taken: Record<string, number[]> = {}) => ({ step, visit, taken, history }) as never
const A = 'a'.repeat(64), B = 'b'.repeat(64)

test('the browser keeps the 50 newest purchases', () => {
  const many = Array.from({ length: 60 }, (_, n) => ({ n, material: 'mdf', amount: '1', state: 'open' }))
  expect(savedHistory(many)).toHaveLength(50)
  expect(savedHistory(many.slice(0, 49))).toHaveLength(49)
})

test('a cleared history stays clear while the sheets do not move', () => {
  const row = ROWS[0]!
  const taken = { [row.id]: [openSpots(row)[0]!] }
  expect(track(seen('none', undefined, [], taken), seen('none', undefined, [], taken))).toEqual([])
})

test('a purchase on Stellar already in the list is written over, not added again', () => {
  const visit = { id: 5, demo: 'D', links: {} }
  const kept: Bought = { n: 1, material: 'mdf', amount: '1', state: 'open', purchase: 5, demo: 'D' }
  const after = track(seen('deposited', visit, [kept]), seen('closed', visit, [kept]))
  expect(after).toHaveLength(1)
  expect(after[0]).toMatchObject({ n: 1, purchase: 5, demo: 'D' })
})

test('the same step with a new transaction keeps the new one', () => {
  const kept: Bought = { n: 1, material: 'mdf', amount: '1', state: 'open', purchase: 5, demo: 'D', hash: A }
  const after = track(seen('deposited', { id: 5, demo: 'D', links: { deposited: A } }, [kept]), seen('deposited', { id: 5, demo: 'D', links: { deposited: B } }, [kept]))
  expect(after).toHaveLength(1)
  expect(after[0]!.hash).toBe(B)
})

test('an older entry of the same number from another publish of the demo is not written over', () => {
  const visit = { id: 5, demo: 'D', links: {} }
  const old: Bought = { n: 1, material: 'mdf', amount: '1', state: 'done', purchase: 5, demo: 'OLD' }
  const after = track(seen('deposited', visit, [old]), seen('closed', visit, [old]))
  expect(after).toHaveLength(2)
  expect(after[1]).toEqual(old)
})
