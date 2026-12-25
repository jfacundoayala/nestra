import { afterEach, expect, test, vi } from 'vitest'
import { EMILY, EMILY_DEAL, PIECES, TIERS } from './demo'
import { money, withFee } from './money'
import { allBack, askAfter, cannotGetIn, closesAt, costFor, depositFor, GROUP_DEPOSIT, groupsOf, holds, lastsOf, MARGIN, mayForget, momentOf, QUICK, SETTLED, sureAt, MOST_OPEN_MINUTES, OPEN_CHOICES, OPEN_MINUTES, OWN_MOST, OWN_STOCK, OWN_TIERS, piecesIn, piecesWrong, sayOf, spotsOf, tooMuch, type KeptSheet, type PurchaseState } from './own'
import { forgetOwn, keepOwn, keptOwn, watchOwn } from '../ownStore'
import { seatDeal } from './prices'

afterEach(() => vi.unstubAllGlobals())
/** Each piece on its own spot. */
const each = <T>(pieces: T[]) => pieces.map((piece) => [piece])

test('each piece is a spot that weighs its area in mm², so the demo pieces weigh 60, 24 and 16 %', () => {
  const spots = spotsOf(each(PIECES), 0n)
  expect(spots.map(({ weight }) => weight)).toEqual([524_400n, 209_760n, 139_840n])
  expect(spots.map(({ weight }) => Number((weight * 100n) / 874_000n))).toEqual([60, 24, 16])
  expect(spots.every(({ work }) => work === 0n)).toBe(true)
})

test('the cutting is split like the sheet, and the last spot takes what the rounding leaves', () => {
  const spots = spotsOf(each([{ w: 100, h: 100 }, { w: 100, h: 200 }, { w: 100, h: 400 }]), money('1'))
  expect(spots.map(({ work }) => work)).toEqual([1_428_571n, 2_857_142n, 5_714_287n])
  expect(spots.reduce((sum, { work }) => sum + work, 0n)).toBe(money('1'))
})

test('with the workshop amounts of the demo, the smallest spot costs what Emily pays and asks the deposit the contract asks', () => {
  const work = [money('19.80'), money('11.32'), money('7.88')]
  const spots = spotsOf(each(PIECES), 0n).map((spot, index) => ({ ...spot, work: work[index]! }))
  expect(seatDeal(spots, EMILY, TIERS[1]!.price)).toEqual(EMILY_DEAL)
  // 16 % of 42, plus 7.88, plus 4 %: the same figure as the contract test of this plan (contracts/nestra/src/test.rs).
  expect(depositFor(spots, EMILY)).toBe(151_840_000n)
})

test('the deposit is never below what the spot costs at any price of the offer', () => {
  const spots = spotsOf(each([{ w: 333, h: 777 }, { w: 91, h: 13 }, { w: 500, h: 499 }]), money('7.77'))
  for (const index of [0, 1, 2]) for (const { price } of OWN_TIERS) expect(depositFor(spots, index)).toBeGreaterThanOrEqual(seatDeal(spots, index, price).cost)
})

test('a sheet is shared from 2 pieces up to the 40 the contract checks', () => {
  expect([1, 2, 40, 41].map(piecesWrong)).toEqual([true, false, false, true])
})

test('the pieces somebody marks are one spot and the rest are the other, and together they pay the whole sheet and the cutting', () => {
  const groups = groupsOf(PIECES, [0, 2])
  expect(groups.map((group) => group.map(({ piece }) => piece))).toEqual([[0, 2], [1]])
  const spots = spotsOf(groups, money('9'))
  expect(spots.map(({ weight }) => weight)).toEqual([664_240n, 209_760n])
  const deals = [0, 1].map((index) => seatDeal(spots, index, OWN_TIERS[1]!.price))
  expect(deals.reduce((sum, { shop, workshop, nestra }) => sum + shop + workshop + nestra, 0n)).toBe(costFor(spots, 0) + costFor(spots, 1))
  // Each spot rounds its own service up, so together they are at most two stroops above it.
  expect(costFor(spots, 0) + costFor(spots, 1) - withFee(money('48'))).toBeLessThanOrEqual(2n)
  // The first price is the highest, so there is always something to take back when it drops.
  expect([0, 1].every((index) => depositFor(spots, index) > costFor(spots, index))).toBe(true)
})

test('the offer passes the rules of the contract: one buyer cannot take what the others need for the first price', () => {
  expect(OWN_STOCK - OWN_MOST).toBeGreaterThanOrEqual(OWN_TIERS[0]!.minUnits)
  expect([OWN_TIERS.at(-1)!.minUnits, GROUP_DEPOSIT]).toEqual([OWN_STOCK, money('43.68')])
})

test('what the browser remembers is only used for the contract it was opened in', () => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value), removeItem: (key: string) => kept.delete(key) })
  const sheet: KeptSheet = { nestra: 'here', plan: 'mdf/100x100,100x200', pieces: [], seat: 0, deposit: '1', links: {}, done: [] }
  keepOwn(sheet)
  expect(keptOwn('here')).toEqual(sheet)
  expect(keptOwn('another')).toBeUndefined()
  kept.set('nestra-own-sheet', '{"nestra":"here"}')
  expect(keptOwn('here')).toBeUndefined()
  keepOwn(undefined)
  expect(kept.size).toBe(0)
})

const sent: KeptSheet = { nestra: 'here', plan: '', pieces: [], seat: 0, deposit: '1', links: {}, done: ['shop', 'create', 'workshop', 'layout', 'open', 'money'], id: 41, buyer: 'G', deadline: 1000 }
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

test('an offer can stay open for days, so a deposit without an answer stops holding the browser once nothing signed for it is good any more', () => {
  const closes = closesAt(sent)!
  const unsure = closes - 7 * 24 * 60 * 60_000
  const lost = { ...sent, stored: [spot(false)], unsure }
  expect([sureAt(sent), sureAt(lost)]).toEqual([closes, unsure + SETTLED])
  expect(mayForget({ ...lost, asked: unsure + SETTLED - 1 })).toBe(false)
  expect(mayForget({ ...lost, asked: unsure + SETTLED })).toBe(true)
  // It got in after all: the contract has the last word.
  expect(mayForget({ ...lost, stored: [spot(true)], asked: unsure + SETTLED })).toBe(false)
  // An offer that closes sooner is certain sooner.
  expect(sureAt({ ...sent, unsure: closes - 60_000 })).toBe(closes)
})

test('a deposit that the network refused can still get in when a fingerprint approved it, because the approval is good for an hour', () => {
  const whys = ['NoAnswer', 'Failed', 'Refused', 'Unsure', 'Error']
  expect(whys.map((why) => cannotGetIn(why, false))).toEqual([true, true, true, false, false])
  expect(whys.map((why) => cannotGetIn(why, true))).toEqual([true, false, false, false, false])
})

test('the page asks the contract every six seconds for ten minutes and then once a minute', () => {
  expect([0, QUICK - 1, QUICK, 7 * 24 * 60 * 60_000].map(askAfter)).toEqual([6_000, 6_000, 60_000, 60_000])
})

test('a sheet that is being opened is not forgotten, and one that ended before the deposit moved is', () => {
  const opening: KeptSheet = { ...sent, id: undefined, buyer: undefined, deadline: undefined, done: ['shop'] }
  expect(mayForget(opening)).toBe(false)
  expect(mayForget({ ...opening, unsent: true })).toBe(true)
  expect(mayForget({ ...sent, unsent: true })).toBe(true)
  // The network has the last word: if it is there after all, it stays.
  expect(mayForget({ ...sent, unsent: true, stored: [spot(true)] })).toBe(false)
})

const told = (change: Partial<PurchaseState> = {}): PurchaseState => ({ status: 'Open', sold: false, full: false, waiting: '0', back: '0', state: 0, deliverBy: 0, reviewUntil: 0, ...change })
const settled = (change: Partial<PurchaseState> = {}) => told({ status: 'Settled', sold: true, full: true, deliverBy: 5000, ...change })

test('where the purchase is comes from what the contract says', () => {
  const at = (now: PurchaseState | undefined, closed = false) => momentOf({ ...sent, told: now }, closed)
  expect([at(undefined), at(told()), at(told(), true)]).toEqual(['waiting', 'waiting', 'late'])
  expect([at(told({ sold: true, full: true })), at(told({ sold: true }), true)]).toEqual(['full', 'full'])
  expect(at(settled({ waiting: '7' }))).toBe('change')
  expect([at(settled()), at(settled({ reviewUntil: 9 }))]).toEqual(['making', 'ready'])
  expect(at(settled({ reviewUntil: 9, state: 1 }))).toBe('reported')
  // Nobody decided the complaint in time: the money is theirs again, and that goes first.
  expect(at(settled({ reviewUntil: 9, state: 1, waiting: '9' }))).toBe('change')
  expect(at(settled({ reviewUntil: 9, state: 2 }))).toBe('paid')
})

test('it is only forgotten when the shop was paid and their change is not in the contract any more', () => {
  const mine = { ...sent, stored: [spot(true)] }
  const during = [told(), settled({ waiting: '7' }), settled(), settled({ reviewUntil: 9 }), settled({ reviewUntil: 9, state: 1 }), settled({ reviewUntil: 9, state: 2, waiting: '7' })]
  for (const one of during) expect([holds({ ...mine, told: one }), mayForget({ ...mine, told: one })]).toEqual([true, false])
  const paid = { ...mine, told: settled({ reviewUntil: 9, state: 2, back: '7' }) }
  expect([holds(paid), mayForget(paid)]).toEqual([false, true])
})

test('a sheet from before there was a link still says which piece each spot is', () => {
  const pieces = [{ label: 'A', w: 1, h: 1 }, { label: 'B', w: 2, h: 2 }, { label: 'C', w: 3, h: 3 }]
  expect([0, 1, 2].map((index) => piecesIn({ pieces }, index).map(({ label }) => label))).toEqual([['A'], ['B'], ['C']])
  expect([0, 1].map((index) => piecesIn({ pieces, mine: [1] }, index).map(({ label }) => label))).toEqual([['B'], ['A', 'C']])
})

test('a sheet is only opened if both people could pay for their spot', () => {
  const pieces = [{ w: 100, h: 100 }, { w: 1000, h: 1000 }]
  const work = money('600')
  const both = (cutting: bigint) => spotsOf(groupsOf(pieces, [0]), cutting)
  expect(tooMuch(both(0n))).toBe(false)
  // Theirs is the small one and well under the most an account can get. The other one is not.
  expect(depositFor(both(work), 0)).toBeLessThan(money('500'))
  expect(tooMuch(both(work))).toBe(true)
})

test('everything came back only if what waits and what already returned are the whole deposit', () => {
  const sheet = (waiting: string, back: string) => ({ deposit: '1000', told: { waiting, back } }) as KeptSheet
  expect(allBack(sheet('1000', '0'))).toBe(true)
  expect(allBack(sheet('600', '400'))).toBe(true)
  expect(allBack(sheet('60', '40'))).toBe(false)
  expect(allBack({ deposit: '1000' } as KeptSheet)).toBe(false)
})

test('what the page says depends on who looks: whoever opened the sheet plays the shop, and whoever joined waits for nobody', () => {
  const sheet = (about: Partial<KeptSheet>) => ({ deposit: '1000', told: { waiting: '0', back: '0', full: true }, ...about }) as KeptSheet
  expect([sayOf(sheet({}), 'waiting'), sayOf(sheet({ joined: true }), 'waiting')]).toEqual(['ownSayWaiting', 'ownSayJoined'])
  expect([sayOf(sheet({ shop: 'S' }), 'making'), sayOf(sheet({}), 'making')]).toEqual(['ownSayMaking', 'ownSayMakingOther'])
  expect(sayOf(sheet({ told: { waiting: '600', back: '400' } as PurchaseState }), 'change')).toBe('ownSayAll')
  expect(sayOf(sheet({ told: { waiting: '60', back: '0' } as PurchaseState }), 'change')).toBe('ownSayChange')
})

test('whoever opens a sheet chooses how long it stays open: a quarter of an hour to try it, a day or a week, and a day is marked at first', () => {
  expect(OPEN_CHOICES).toEqual([15, 1440, 10_080])
  expect([OPEN_MINUTES, MOST_OPEN_MINUTES]).toEqual([1440, 10_080])
  // The contract takes up to 30 days (`MAX_OPEN_SECS`, contracts/nestra/src/lib.rs).
  expect(MOST_OPEN_MINUTES * 60).toBeLessThanOrEqual(30 * 86_400)
  expect(OPEN_CHOICES.map(lastsOf)).toEqual([{ text: 'ownMinutes', n: 15 }, { text: 'ownHours', n: 24 }, { text: 'ownDays', n: 7 }])
  expect(lastsOf(3)).toEqual({ text: 'ownMinutes', n: 3 }) // the local network of CI
})
