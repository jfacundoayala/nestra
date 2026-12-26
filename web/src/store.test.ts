import { beforeEach, expect, test, vi } from 'vitest'
import { ROWS } from './data/shops'
import { EMILY_DEAL, EMILY_DEPOSIT } from './purchase/demo'
import { savedHistory, track } from './purchase/history'
import { keepOwn, keptOwn } from './ownStore'
import type { KeptSheet } from './purchase/own'
import { network } from './stellar/network'
import { buyAgain, forget, inThat, latest, remembers, restart, update, type Visit } from './store'

const visit = (id?: number): Visit => ({ nestra: 'nestra', demo: 'demo', secret: 'secret', id, links: {} })
const saved = (one?: Visit) => ({ step: 'none' as const, visit: one, list: [], favourites: [], held: [], posts: [], taken: {}, history: [], trips: {} })

test('W8: what happened in a purchase is not written in another, nor after starting over', () => {
  const paid = inThat(visit(1), () => ({ step: 'deposited' }))
  expect(paid(saved(visit(1)))).toEqual({ step: 'deposited' })
  for (const other of [visit(2), visit(), undefined]) expect(paid(saved(other))).toEqual({})
})

// The browser's memory, played by a map.
const kept = new Map<string, string>()
beforeEach(() => {
  kept.clear()
  Object.assign(globalThis, { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) } })
})
const keptNow = () => JSON.parse([...kept.values()][0]!)
const HASH = 'ab'.repeat(32)

test('H1: what somebody saved before there was a history opens with an empty one', () => {
  update({ list: ['a cut'] })
  const [key, old] = [...kept.entries()][0]!
  const { history: _, ...before } = JSON.parse(old)
  kept.set(key, JSON.stringify(before))
  expect(latest()).toMatchObject({ list: ['a cut'], history: [] })
  // And one that this page could not have written is left out.
  kept.set(key, JSON.stringify({ ...before, history: [{ n: 1, material: 'mdf', amount: '5', state: 'done' }, { n: 2, material: 'mdf', amount: 'much', state: 'done' }, { n: 3, material: 'mdf', amount: '5', state: 'lost' }, { n: 4, material: 'mdf', amount: '5', state: 'open', hash: 'javascript:1' }, null, 'x'] }))
  expect(latest().history).toEqual([{ n: 1, material: 'mdf', amount: '5', state: 'done' }])
  expect(savedHistory('nothing')).toEqual([])
})

test('H2: the demo purchase is written when she joins, when it ends, and again in the next one', () => {
  expect(latest().history).toEqual([])
  update({ step: 'deposited' })
  expect(latest().history).toEqual([{ n: 1, material: 'mdf', amount: String(EMILY_DEPOSIT), state: 'open' }])
  for (const step of ['closed', 'refunded', 'ready'] as const) update({ step })
  expect(latest().history).toEqual([{ n: 1, material: 'mdf', amount: String(EMILY_DEAL.cost), state: 'open' }])
  update({ step: 'picked' })
  expect(keptNow().history).toEqual([{ n: 1, material: 'mdf', amount: String(EMILY_DEAL.cost), state: 'done' }])
  buyAgain()
  update({ step: 'deposited' })
  expect(latest().history.map(({ n, state }) => [n, state])).toEqual([[2, 'open'], [1, 'done']])
})

test('H3: on Stellar each purchase is known by its number and keeps the transaction of its last step', () => {
  const at = (step: 'none' | 'deposited' | 'undone' | 'returned', links = {}, history = [] as ReturnType<typeof track>) => ({ ...saved({ ...visit(7), links }), step, history })
  const joined = track(at('none'), at('deposited', { deposited: HASH }))
  expect(joined).toEqual([{ n: 1, material: 'mdf', amount: String(EMILY_DEPOSIT), state: 'open', purchase: 7, demo: 'demo', hash: HASH }])
  // It came undone: until she takes her money it is not back, and the contract's word has no transaction.
  const undone = track(at('deposited', {}, joined), at('undone', {}, joined))
  expect(undone[0]).toMatchObject({ state: 'open', hash: HASH })
  const back = track(at('undone', {}, undone), at('returned', { returned: 'cd'.repeat(32) }, undone))
  expect(back).toEqual([{ n: 1, material: 'mdf', amount: String(EMILY_DEPOSIT), state: 'back', purchase: 7, demo: 'demo', hash: 'cd'.repeat(32) }])
  // Nothing moved: nothing is written.
  expect(track(at('returned', {}, back), at('returned', {}, back))).toBe(back)
  // Another purchase is another line.
  const other = { ...at('deposited', {}, back), visit: visit(8) }
  expect(track(at('none', {}, back), other).map((one) => one.purchase)).toEqual([8, 7])
})

test('H3: a demo published again starts its numbers over, and the purchase from before stays in the history', () => {
  const on = (demo: string, step: 'none' | 'deposited' | 'refunded', history: ReturnType<typeof track>) => ({ ...saved({ ...visit(7), demo }), step, history })
  const first = track(on('one', 'none', []), on('one', 'deposited', []))
  // The same number, from another contract: a new line, and the old one is as it was.
  const again = track(on('two', 'none', first), on('two', 'deposited', first))
  expect(again.map(({ n, purchase, demo }) => [n, purchase, demo])).toEqual([[2, 7, 'two'], [1, 7, 'one']])
  const paid = track(on('two', 'deposited', again), on('two', 'refunded', again))
  expect(paid.map(({ n, amount }) => [n, amount])).toEqual([[2, String(EMILY_DEAL.cost)], [1, String(EMILY_DEPOSIT)]])
  // What was saved before the contract was written: it is read, it follows a purchase that was going on and takes its contract.
  const old = savedHistory([{ n: 1, material: 'mdf', amount: '5', state: 'open', purchase: 7 }, { n: 2, material: 'mdf', amount: '5', state: 'open', purchase: 7, demo: 5 }])
  expect(old).toEqual([{ n: 1, material: 'mdf', amount: '5', state: 'open', purchase: 7 }])
  expect(track(on('one', 'deposited', old), on('one', 'refunded', old))).toEqual([{ n: 1, material: 'mdf', amount: String(EMILY_DEAL.cost), state: 'open', purchase: 7, demo: 'one', hash: undefined }])
  // A purchase that starts now is never one of those.
  expect(track(on('two', 'none', old), on('two', 'deposited', old)).map((one) => one.n)).toEqual([2, 1])
})

test('H4: a simulated sheet is written when a spot is taken, when it fills and when the spot is left', () => {
  const row = ROWS.find((one) => one.id === 'mdf-three')! // one person waits, two spots are open
  const take = (spots: number[]) => update(({ taken }) => ({ taken: { ...taken, [row.id]: spots } }))
  take([1])
  expect(latest().history).toMatchObject([{ n: 1, material: 'mdf', state: 'open', sheet: row.id }])
  expect(latest().history[0]).not.toHaveProperty('hash')
  take([])
  expect(latest().history.map((one) => one.state)).toEqual(['back'])
  take([1])
  take([1, 2])
  expect(latest().history.map((one) => one.state)).toEqual(['done', 'back'])
  // Trying the sheet again does not undo what was completed.
  take([])
  expect(latest().history.map((one) => one.state)).toEqual(['done', 'back'])
})

test('H5: clearing the history leaves the rest, and it stays clear until a purchase moves', () => {
  update({ step: 'deposited', favourites: ['a'] })
  forget()
  expect(latest()).toMatchObject({ step: 'deposited', favourites: ['a'], history: [] })
  update({ favourites: [] })
  expect(latest().history).toEqual([])
  update({ step: 'closed' })
  expect(latest().history).toHaveLength(1)
  restart()
  expect(latest()).toMatchObject({ step: 'none', history: [] })
})

test('starting over keeps the key a deposit of Cut has to come back to, and only until it is back', () => {
  const { nestra, demo } = network!
  const mine: Visit = { nestra, demo, secret: 'the browser key', id: 3, links: {} }
  const sheet: KeptSheet = { nestra, plan: '', pieces: [], seat: 0, deposit: '5', id: 41, buyer: 'G', deadline: 1000, links: { take: HASH }, done: [] }
  for (const again of [restart, buyAgain]) {
    update({ step: 'picked', visit: mine })
    keepOwn(sheet)
    again()
    expect([latest().visit?.secret, latest().visit?.id]).toEqual(['the browser key', undefined])
    expect(keptOwn(nestra)).toEqual(sheet)
  }
  // Starting over in the middle of opening one: the deposit goes out later, from that same key.
  update({ step: 'picked', visit: mine })
  keepOwn({ ...sheet, buyer: undefined, links: {}, done: ['shop', 'create'] })
  restart()
  expect([latest().visit?.secret, keptOwn(nestra)?.id]).toEqual(['the browser key', 41])
  keepOwn({ ...sheet, returned: '5' })
  restart()
  expect([latest().visit, keptOwn(nestra)]).toEqual([undefined, undefined])
})

test('a browser that keeps nothing says so before anybody pays, and one that keeps things is left as it was', async () => {
  expect(remembers()).toBe(true)
  expect(kept.size).toBe(0)
  vi.resetModules()
  const no = () => { throw new Error('denied') }
  Object.assign(globalThis, { localStorage: { getItem: () => null, setItem: no, removeItem: no } })
  expect((await import('./store')).remembers()).toBe(false)
})

test('a browser with room for a letter and not for the sheet of Cut says that it keeps nothing', () => {
  const { nestra } = network!
  const sheet: KeptSheet = { nestra, plan: '', pieces: [], seat: 0, deposit: '5', id: 41, buyer: 'G', deadline: 1000, links: {}, done: [] }
  const small = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { if (value.length > 5) throw new Error('full'); kept.set(key, value) }, removeItem: (key: string) => void kept.delete(key) }
  expect(remembers()).toBe(true)
  Object.assign(globalThis, { localStorage: small })
  keepOwn(sheet)
  expect([remembers(), keptOwn(nestra)]).toEqual([false, sheet])
  keepOwn(undefined)
  expect(remembers()).toBe(true)
  // The same with what the page itself saves.
  update({ list: ['a long cut'] })
  expect(remembers()).toBe(false)
})

test('what another tab writes does not erase the purchase that a full browser left only in this page', async () => {
  let hears: (event: { key: string | null }) => void = () => {}
  Object.assign(globalThis, { window: globalThis, addEventListener: (_: string, hear: typeof hears) => { hears = hear } })
  vi.resetModules()
  const page = await import('./store')
  page.update({ list: ['from before'] })
  const [key, before] = [...kept.entries()][0]!
  const works = localStorage.setItem
  localStorage.setItem = () => { throw new Error('full') }
  page.update({ visit: { ...visit(7), nestra: network!.nestra, demo: network!.demo } })
  kept.set(key, before)
  hears({ key })
  expect(page.latest().visit?.id).toBe(7)
  // With room again both tabs share what is saved.
  localStorage.setItem = works
  page.update({ list: ['mine'] })
  kept.set(key, JSON.stringify({ ...JSON.parse(kept.get(key)!), list: ['theirs'] }))
  hears({ key })
  expect(page.latest()).toMatchObject({ list: ['theirs'], visit: { id: 7 } })
})
