import { expect, test } from 'vitest'
import { inThat, type Visit } from './store'

const visit = (id?: number): Visit => ({ nestra: 'nestra', demo: 'demo', secret: 'secret', id, links: {} })
const saved = (one?: Visit) => ({ step: 'none' as const, visit: one, list: [], favourites: [], held: [], posts: [], taken: {} })

test('W8: what happened in a purchase is not written in another, nor after starting over', () => {
  const paid = inThat(visit(1), () => ({ step: 'deposited' }))
  expect(paid(saved(visit(1)))).toEqual({ step: 'deposited' })
  for (const other of [visit(2), visit(), undefined]) expect(paid(saved(other))).toEqual({})
})
