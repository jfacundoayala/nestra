import { expect, test } from 'vitest'
import { inThat, unlessAnother, type Visit } from './store'

const visit = (id?: number): Visit => ({ nestra: 'nestra', demo: 'demo', secret: 'secret', id, links: {} })
const saved = (one?: Visit) => ({ step: 'none' as const, visit: one, list: [], favourites: [], held: [], posts: [] })

test('W8: a purchase that another tab prepared first is never replaced, because it may hold a deposit', () => {
  const prepared = unlessAnother((now) => ({ visit: { ...now, ...visit(), id: 2 } }))
  expect(prepared(saved(visit(1)))).toEqual({})
  expect(prepared(saved(visit(0)))).toEqual({}) // the first purchase of all is one too
  expect(prepared(saved(visit())).visit?.id).toBe(2)
  expect(prepared(saved()).visit?.id).toBe(2)
})

test('W8: what happened in a purchase is not written in another, nor after starting over', () => {
  const paid = inThat(visit(1), () => ({ step: 'deposited' }))
  expect(paid(saved(visit(1)))).toEqual({ step: 'deposited' })
  for (const other of [visit(2), visit(), undefined]) expect(paid(saved(other))).toEqual({})
})
