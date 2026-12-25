import { afterEach, expect, test, vi } from 'vitest'
import { EMILY, EMILY_DEAL, PIECES, TIERS } from './demo'
import { money } from './money'
import { closesAt, depositFor, forgetOwn, holds, keepOwn, keptOwn, MARGIN, mayForget, spotsOf, spotsWrong, watchOwn, type OwnSheet } from './own'
import { seatDeal } from './prices'

afterEach(() => vi.unstubAllGlobals())

test('each piece is a spot that weighs its area in mm², so the demo pieces weigh 60, 24 and 16 %', () => {
  const spots = spotsOf(PIECES, 0n)
  expect(spots.map(({ weight }) => weight)).toEqual([524_400n, 209_760n, 139_840n])
  expect(spots.map(({ weight }) => Number((weight * 100n) / 874_000n))).toEqual([60, 24, 16])
  expect(spots.every(({ work }) => work === 0n)).toBe(true)
})

test('the cutting is split like the sheet, and the last spot takes what the rounding leaves', () => {
  const spots = spotsOf([{ w: 100, h: 100 }, { w: 100, h: 200 }, { w: 100, h: 400 }], money('1'))
  expect(spots.map(({ work }) => work)).toEqual([1_428_571n, 2_857_142n, 5_714_287n])
  expect(spots.reduce((sum, { work }) => sum + work, 0n)).toBe(money('1'))
})

test('with the workshop amounts of the demo, the smallest spot costs what Emily pays and asks the deposit the contract asks', () => {
  const work = [money('19.80'), money('11.32'), money('7.88')]
  const spots = spotsOf(PIECES, 0n).map((spot, index) => ({ ...spot, work: work[index]! }))
  expect(seatDeal(spots, EMILY, TIERS[1]!.price)).toEqual(EMILY_DEAL)
  // 16 % of 42, plus 7.88, plus 4 %: the same figure as the contract test of this plan (contracts/nestra/src/test.rs).
  expect(depositFor(spots, EMILY)).toBe(151_840_000n)
})

test('the deposit is never below what the spot costs at any price of the offer', () => {
  const spots = spotsOf([{ w: 333, h: 777 }, { w: 91, h: 13 }, { w: 500, h: 499 }], money('7.77'))
  for (const index of [0, 1, 2]) for (const { price } of TIERS) expect(depositFor(spots, index)).toBeGreaterThanOrEqual(seatDeal(spots, index, price).cost)
})

test('the contract takes 2 to 6 spots', () => {
  expect([1, 2, 6, 7].map(spotsWrong)).toEqual([true, false, false, true])
})

test('what the browser remembers is only used for the contract it was opened in', () => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) })
  const sheet: OwnSheet = { nestra: 'here', plan: 'mdf/100x100,100x200', pieces: [], seat: 0, deposit: '1', links: {}, done: [] }
  keepOwn(sheet)
  expect(keptOwn('here')).toEqual(sheet)
  expect(keptOwn('another')).toBeUndefined()
  kept.set('nestra-own-sheet', '{"nestra":"here"}')
  expect(keptOwn('here')).toBeUndefined()
  keepOwn(undefined)
  expect(kept.size).toBe(0)
})

const sent: OwnSheet = { nestra: 'here', plan: '', pieces: [], seat: 0, deposit: '1', links: {}, done: ['shop', 'create', 'workshop', 'layout', 'open', 'money'], id: 41, buyer: 'G', deadline: 1000 }
const spot = (mine: boolean) => ({ weight: '1', work: '0', mine, ...(mine && { limit: '1' }) })

test('forgetting looks at what is kept now, and who watches hears of each change', () => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) })
  vi.stubGlobal('addEventListener', () => {})
  vi.stubGlobal('removeEventListener', () => {})
  let heard = 0
  const stop = watchOwn(() => { heard++ })
  keepOwn(sent) // another tab, or the screen the person left, got to the deposit
  forgetOwn('here')
  expect([keptOwn('here'), heard]).toEqual([sent, 1])
  keepOwn({ ...sent, returned: '1' })
  forgetOwn('here')
  expect([keptOwn('here'), heard]).toEqual([undefined, 3])
  stop()
  keepOwn(sent)
  expect(heard).toBe(3)
})

test('a browser that saves nothing keeps the sheet as long as the page', () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw new Error('full') }, removeItem: () => {} })
  keepOwn(sent)
  expect(keptOwn('here')).toEqual(sent)
  keepOwn(undefined)
  expect(keptOwn('here')).toBeUndefined()
})

test('a deposit whose answer got lost is still theirs once the contract shows it', () => {
  expect(holds(sent)).toBe(false)
  const found = { ...sent, stored: [spot(false), spot(true)], asked: 5 }
  expect([holds(found), mayForget(found)]).toEqual([true, false])
  expect(holds({ ...sent, stored: [{ ...spot(false), limit: '1' }] })).toBe(false) // somebody else's
  const back = { ...found, returned: '1' }
  expect([holds(back), mayForget(back)]).toEqual([false, true])
})

test('while a deposit can still arrive the browser does not forget the sheet, not even if the spot looks empty', () => {
  const closes = closesAt(sent)!
  expect(closes).toBe(1_000_000 + MARGIN)
  expect(mayForget(sent)).toBe(false)
  expect(mayForget({ ...sent, stored: [spot(false)], asked: closes - 1 })).toBe(false)
  expect(mayForget({ ...sent, stored: [spot(false)], asked: closes })).toBe(true)
})

test('a sheet that is being opened is not forgotten, and one that ended before the deposit moved is', () => {
  const opening: OwnSheet = { ...sent, id: undefined, buyer: undefined, deadline: undefined, done: ['shop'] }
  expect(mayForget(opening)).toBe(false)
  expect(mayForget({ ...opening, unsent: true })).toBe(true)
  expect(mayForget({ ...sent, unsent: true })).toBe(true)
  // The network has the last word: if it is there after all, it stays.
  expect(mayForget({ ...sent, unsent: true, stored: [spot(true)] })).toBe(false)
})
