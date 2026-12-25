import { expect, test } from 'vitest'
import type { Option } from './compare'
import { within } from './budget'
import { admitted, type Answers } from './guide'

const box: Answers = { make: 'box', place: 'inside', weight: 'light', finish: 'any' }
const option = (material: string, cost: bigint) => ({ offer: { id: material + cost, material }, cost }) as unknown as Option

test('a price equal to the budget is inside it, for the admitted and the other materials', () => {
  const ours = admitted(box)[0]!
  const all = [option(ours, 100n), option(ours, 101n), option('gold', 100n), option('gold', 101n)]
  const got = within(all, 100n, box)
  expect(got.shown.map(({ cost }) => cost)).toEqual([100n])
  expect(got.other).toBe(1)
  expect(got.from).toBe(100n)
})
