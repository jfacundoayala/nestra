import { expect, test } from 'vitest'
import { foundIn, joinProblem, readJoin, writeJoin, type Offered } from './join'
import { money } from './money'
import { groupsOf, OWN_TIERS, spotsOf } from './own'

const PLAN = 'mdf/690x760,460x456,460x304'
const link = readJoin(writeJoin(41, [0, 2], PLAN).slice(5))!
const offer = (change: Partial<Offered> = {}): Offered => ({
  open: true, sold: false, deadline: 1000, tiers: OWN_TIERS, stock: 2, most: 1, deliverySecs: 3600, whole: 1, sheets: 1,
  seats: spotsOf(groupsOf(link.placed, link.mine), money('3')).map((seat, index) => ({ ...seat, reserved: false, ...(index === 0 && { buyer: 'first' }) })), ...change,
})

test('a link carries the purchase, the pieces already taken and the plan, and nothing about the person', () => {
  expect(writeJoin(41, [0, 2], PLAN)).toBe(`join/41/0-2/${PLAN}`)
  expect([link.id, link.mine, link.plan, link.placed.length, link.sheet]).toEqual([41, [0, 2], PLAN, 3, { w: 1200, h: 800 }])
  expect(readJoin(`7/1/acrylic/500x500x2/turn/1830x2600/spare150x100`)).toMatchObject({ id: 7, mine: [1], material: 'acrylic', sheet: { w: 1830, h: 2600 } })
})

test('a link the page could not have written opens nothing', () => {
  for (const text of ['', '41', `x/0/${PLAN}`, `-1/0/${PLAN}`, `41//${PLAN}`, `41/0-0/${PLAN}`, `41/3/${PLAN}`, `41/0-1-2/${PLAN}`, '41/0/mdf/690x760', '41/0/gold/1x1,2x2', '41/0/mdf/1100x700x2'])
    expect(readJoin(text), text).toBeUndefined()
})

test('with what the contract keeps the spot can be taken, until it closes', () => {
  expect(joinProblem(link, offer(), 999_999)).toBeUndefined()
  expect(joinProblem(link, offer(), 1_000_000)).toBe('joinClosed')
  expect(joinProblem(link, offer({ open: false }), 0)).toBe('joinClosed')
  expect(joinProblem(link, offer({ sold: true }), 0)).toBe('joinClosed')
  expect(joinProblem(link, offer({ seats: offer().seats.map((seat) => ({ ...seat, buyer: 'somebody' })), sold: true }), 0)).toBe('joinTaken')
})

test('a sheet where this account already has a spot can be followed from another browser, also when it is full or closed', () => {
  const pieces = link.placed.map(({ w, h }, index) => ({ label: String(index), w, h }))
  const yours = { seat: 1, buyer: 'me', limit: '75' }
  const kept = { id: 41, plan: PLAN, pieces, mine: [0, 2], buyer: 'me', deposit: '75' }
  expect(foundIn(link, pieces, offer({ yours, open: false, sold: true, deadline: 1 }))).toEqual({ ...kept, seat: 1, joined: true })
  // Whoever opened it is waiting for the other person, so they did not join it.
  expect(foundIn(link, pieces, offer({ yours: { ...yours, seat: 0 } }))).toEqual({ ...kept, seat: 0 })
  expect(foundIn(link, pieces, offer())).toBeUndefined()
  // A link that says other sizes would draw a sheet that is not theirs.
  expect(foundIn({ ...link, mine: [0] }, pieces, offer({ yours }))).toBeUndefined()
})

test('an offer with the same areas and other terms is not the one the page describes, so nobody pays in it', () => {
  const [mine, theirs] = offer().seats
  const odd: Partial<Offered>[] = [
    { deliverySecs: 30 * 86_400 }, { stock: 3 }, { most: 2 }, { sheets: 2 }, // the money would wait longer, or the price would not drop
    { whole: 0 }, { seats: [{ ...mine!, buyer: undefined }, theirs!] }, // nobody else paid yet
    { seats: [mine!, { ...theirs!, reserved: true }] }, { seats: [mine!, { ...theirs!, work: money('600') }] }, // kept for another person, or an absurd cut
  ]
  for (const change of odd) expect(joinProblem(link, offer(change), 0), Object.keys(change).join()).toBe('joinOther')
  // A sheet can stay open for a week. A date further away may also be a wrong clock, and the page says so.
  expect(joinProblem(link, offer({ deadline: 7 * 86_400 }), 0)).toBeUndefined()
  expect(joinProblem(link, offer({ deadline: 7 * 86_400 + 301 }), 0)).toBe('joinClock')
  expect(joinProblem(link, offer({ deadline: 30 * 86_400 }), 0)).toBe('joinClock')
})

test('a link that changed a size, the pieces taken or the purchase is refused before anybody pays', () => {
  const other = (text: string) => joinProblem(readJoin(text)!, offer(), 0)
  expect(other('41/0-2/mdf/690x760,460x455,460x304')).toBe('joinOther')
  expect(other(`41/0/${PLAN}`)).toBe('joinOther')
  expect(joinProblem(link, offer({ seats: [] }), 0)).toBe('joinOther')
  expect(joinProblem(link, offer({ tiers: [{ minUnits: 1, price: money('43') }, OWN_TIERS[1]!] }), 0)).toBe('joinOther')
})
