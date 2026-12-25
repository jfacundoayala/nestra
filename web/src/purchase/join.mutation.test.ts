import { expect, test } from 'vitest'
import { joinProblem, readJoin, writeJoin, type Offered } from './join'
import { money } from './money'
import { groupsOf, OWN_TIERS, spotsOf } from './own'

const PLAN = 'mdf/690x760,460x456,460x304'
const link = readJoin(writeJoin(41, [0, 2], PLAN).slice(5))!
const offer = (change: Partial<Offered> = {}): Offered => ({
  open: true, sold: false, deadline: 1000, tiers: OWN_TIERS, stock: 2, most: 1, deliverySecs: 3600, whole: 1, sheets: 1,
  seats: spotsOf(groupsOf(link.placed, link.mine), money('3')).map((seat, index) => ({ ...seat, reserved: false, ...(index === 0 && { buyer: 'first' }) })), ...change,
})
const WEEK = 7 * 86_400

test('a deadline exactly at the edge of a week plus five minutes is still fine', () => {
  expect(joinProblem(link, offer({ deadline: WEEK + 300 }), 0)).toBeUndefined()
  expect(joinProblem(link, offer({ deadline: WEEK + 301 }), 0)).toBe('joinClock')
})

test('the clock of the phone counts in milliseconds and the deadline in seconds', () => {
  const now = 1_000_000 // 1000 seconds
  expect(joinProblem(link, offer({ deadline: 1000 + WEEK + 300 }), now)).toBeUndefined()
  expect(joinProblem(link, offer({ deadline: 1000 + WEEK + 301 }), now)).toBe('joinClock')
})

test('a link that names a piece the plan does not have opens nothing, even next to a good one', () => {
  expect(readJoin('41/0-5/' + PLAN)).toBeUndefined()
  expect(readJoin('41/5-0/' + PLAN)).toBeUndefined()
})
