import { expect, test } from 'vitest'
import { TEXTS } from '../i18n/texts'
import { decodeRaw } from '../stellar/events'
import { REFERENCE } from '../stellar/reference'
import { TIERS } from './demo'
import { money } from './money'
import { dayText, demoCast, finished, fromTheStart, sheetsOf, SIMULATED_CAST, simulatedStory, storyLines, storyTotals, whenText, type Told } from './story'
import { txLink } from './proof'

/** The finished purchase the test network recorded (stellar/reference.ts). */
const real = REFERENCE.events.map((one) => decodeRaw(one)!)
const DEMO = 'CAHYEA6Q7KF47NT3LCG3PXALW46FROLMZTAB6OOX4TWEIY6FHP3YDCKJ'
const EMILY = 'CCVTQB3HJO4F2AGWDP4R6HWD4NWYW5FN6UZJSOG5I5PLHXS42JZM25AX'

test('the sums of the recorded purchase add up exactly', () => {
  const sums = storyTotals(real)
  expect(sums).toEqual({ deposited: money('284.72'), back: money('41.36'), shop: money('187.20'), workshop: money('37.44'), service: money('18.72'), held: 0n })
  expect(sums.back + sums.shop + sums.workshop + sums.service).toBe(sums.deposited)
  expect(fromTheStart(real)).toBe(true)
  expect(finished(real)).toBe(true)
  // One record less and it is not finished: the money of that part is still in the contract.
  expect(finished(real.slice(0, -1))).toBe(false)
  expect(storyTotals(real.slice(0, -1)).held).toBe(money('81.12'))
})

test('the people of the demo are named by where its contract puts them', () => {
  const cast = demoCast(real, DEMO)
  expect([...cast.values()].sort()).toEqual(['emily', 'maker', 'mike', 'sarah', 'signShop'])
  expect(cast.get(EMILY)).toBe('emily')
  // Somebody else's purchase: the last spot is not called Emily. Another shop: nobody is named.
  expect(demoCast(real, DEMO, 'last').get(EMILY)).toBe('last')
  expect(demoCast(real, 'CANOTHERSHOP').size).toBe(0)
  expect(demoCast(real, undefined).size).toBe(0)
})

test('each record becomes a line with its amount, its time and its transaction', () => {
  const lines = storyLines(real, demoCast(real, DEMO), TIERS)
  expect(lines.map((line) => line.text)).toEqual([
    'storyCreated', 'storyWorkshopSet', 'storySharedOpened', 'storySeatTaken', 'storySeatTaken', 'storyJoined', 'storyJoined',
    'storySeatTaken', 'storySheetFull', 'storyClosedStep', 'storyReturned', 'storyReady', 'storyPaidConfirmed',
    'storyReturned', 'storyPaidConfirmed', 'storyReturned', 'storyPaidConfirmed', 'storyReturned', 'storyPaidConfirmedWhole', 'storyReturned', 'storyPaidConfirmedWhole',
  ])
  expect(lines.every((line) => line.at?.startsWith('2026-12-24T03:3') && /^[0-9a-f]{64}$/.test(line.hash!))).toBe(true)
  // Emily takes the last spot, the sheet is full, and the price goes down one step: 43.68 to 40.56 with the service.
  expect(lines[7]).toMatchObject({ who: { role: 'emily' }, n: 3, money: { amount: money('20') }, hash: 'b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed' })
  expect(lines[9]).toMatchObject({ n: 5, before: 4, money: { price: money('40.56'), was: money('43.68') } })
  expect(lines[10]).toMatchObject({ who: { role: 'emily' }, money: { amount: money('5.3152') } })
  // Her pickup: 13.56 leave the contract and 1.13 stay set aside. Together they are her 14.68.
  expect(lines[12]).toMatchObject({ who: { role: 'emily' }, money: { shop: money('5.9904'), workshop: money('7.5648'), fee: money('1.1296') } })
  expect(money('5.9904') + money('7.5648') + money('1.1296')).toBe(money('20') - money('5.3152'))
})

test('the step of the price is only told when the published prices give it', () => {
  const closed = (tiers?: typeof TIERS) => storyLines(real, new Map(), tiers).find((line) => line.text.startsWith('storyClosed'))!
  expect(closed().text).toBe('storyClosed')
  expect(closed()).toMatchObject({ n: 5, money: { price: money('40.56') } })
  // Prices that do not give what the contract wrote say nothing about a step.
  expect(closed([{ minUnits: 3, price: money('42') }, { minUnits: 5, price: money('38') }]).text).toBe('storyClosed')
  expect(closed([{ minUnits: 5, price: money('39') }]).text).toBe('storyClosed')
  // Without names, each one is their address.
  expect(storyLines(real)[7]!.who).toEqual({ address: EMILY })
})

test('a purchase that fails, a complaint and a late payment are told as what they are', () => {
  const at = (second: number) => new Date(second * 1000).toISOString()
  const told: Told[] = [
    { kind: 'created', supplier: 'shop' },
    { kind: 'joined', buyer: 'a', qty: 1, deposit: 50n },
    { kind: 'joined', buyer: 'b', qty: 2, deposit: 100n },
    { kind: 'seat_taken', shared: 0, seat: 0, buyer: 'c', deposit: 30n, complete: true },
    { kind: 'shared_dropped', shared: 0 },
    { kind: 'closed', price: 0n },
    { kind: 'ready', reviewUntil: 1000n },
    { kind: 'disputed', buyer: 'a' },
    { kind: 'paid', buyer: 'a', supplier: 40n, workshop: 0n, fee: 4n, at: at(900) },
    { kind: 'paid', buyer: 'b', supplier: 80n, workshop: 0n, fee: 8n, at: at(900) },
    { kind: 'paid', buyer: 'c', supplier: 10n, workshop: 9n, fee: 1n, at: at(1000) },
    { kind: 'owed', workshop: 'w', amount: 9n },
    { kind: 'undone', buyer: 'c' },
    { kind: 'collected', to: 't', amount: 13n },
  ]
  expect(storyLines(told).map((line) => line.text)).toEqual([
    'storyCreated', 'storyJoinedOne', 'storyJoined', 'storySeatTaken', 'storySheetFull', 'storySharedDropped', 'storyClosedFailed', 'storyReady', 'storyDisputed',
    // After a complaint it may have been the arbiter. In time and without one, only the buyer could. Once the time is over, anyone.
    'storyPaidWhole', 'storyPaidConfirmedWhole', 'storyPaid', 'storyOwed', 'storyUndone', 'storyCollected',
  ])
  // A shared sheet left out does not count.
  expect(sheetsOf(told)).toEqual({ whole: 3, shared: 0 })
  expect(sheetsOf(real)).toEqual({ whole: 4, shared: 1 })
  // Records that start in the middle: the network forgot the first ones, and nothing is called finished.
  expect(fromTheStart(real.slice(3))).toBe(false)
  expect(finished(real.slice(3))).toBe(false)
  expect(finished([])).toBe(false)
})

test('without the first records the closing says the price and no number of sheets', () => {
  // The search started at her deposit: the whole sheets and the two earlier spots are not in the list.
  const late = real.slice(real.findIndex((one) => one.kind === 'seat_taken' && one.complete))
  expect(late[0]!.kind).toBe('seat_taken')
  const closed = storyLines(late, new Map(), TIERS).find((line) => line.text.startsWith('storyClosed'))!
  expect(closed.text).toBe('storyClosedPrice')
  expect(closed.n).toBeUndefined()
  expect(closed.money).toEqual({ price: money('40.56') })
  expect(TEXTS.storyClosedPrice[1]).toBe('The group order closed. Each sheet costs {price} with the service included.')
})

test('a purchase that failed and gave everything back is finished, with nothing held', () => {
  const told: Told[] = [
    { kind: 'created', supplier: 'shop' },
    { kind: 'seat_taken', shared: 0, seat: 0, buyer: 'a', deposit: 75n, complete: false },
    { kind: 'closed', price: 0n },
  ]
  // Closed and not claimed yet: the deposit is still in the contract.
  expect(storyTotals(told).held).toBe(75n)
  expect(finished(told)).toBe(false)
  const back: Told[] = [...told, { kind: 'returned', buyer: 'a', amount: 75n }]
  expect(storyTotals(back)).toEqual({ deposited: 75n, back: 75n, shop: 0n, workshop: 0n, service: 0n, held: 0n })
  expect(finished(back)).toBe(true)
  // Before it closes nothing is finished, even with nothing deposited.
  expect(finished([{ kind: 'created', supplier: 'shop' }])).toBe(false)
})

test('what the workshop could not receive is not counted as paid: it is still held', () => {
  const told: Told[] = [
    { kind: 'created', supplier: 'shop' },
    { kind: 'seat_taken', shared: 0, seat: 0, buyer: 'a', deposit: 20n, complete: true },
    { kind: 'closed', price: 10n },
    { kind: 'paid', buyer: 'a', supplier: 10n, workshop: 9n, fee: 1n },
  ]
  expect(storyTotals(told)).toMatchObject({ workshop: 9n, held: 0n })
  expect(finished(told)).toBe(true)
  const owed: Told[] = [...told, { kind: 'owed', workshop: 'w', amount: 9n }]
  expect(storyTotals(owed)).toEqual({ deposited: 20n, back: 0n, shop: 10n, workshop: 0n, service: 1n, held: 9n })
  expect(finished(owed)).toBe(false)
})

test('the simulation tells the same purchase, with the same numbers the network recorded', () => {
  const whole = simulatedStory('picked')
  expect(whole.every((one) => one.at === undefined && one.hash === undefined)).toBe(true)
  expect(storyTotals(whole)).toEqual(storyTotals(real))
  expect(finished(whole)).toBe(true)
  const lines = storyLines(whole, SIMULATED_CAST, TIERS)
  expect(lines.map((line) => line.text).sort()).toEqual(storyLines(real, demoCast(real, DEMO), TIERS).map((line) => line.text).sort())
  expect(lines.find((line) => line.text === 'storyClosedStep')).toMatchObject({ n: 5, before: 4, money: { price: money('40.56'), was: money('43.68') } })
  // It goes as far as the person went, and it is never finished before the pickup.
  const steps = ['none', 'deposited', 'closed', 'refunded', 'ready', 'reported', 'picked', 'undone', 'returned'] as const
  expect(steps.map((step) => simulatedStory(step).length)).toEqual([7, 8, 9, 10, 11, 12, 20, 10, 11])
  expect(steps.filter((step) => finished(simulatedStory(step)))).toEqual(['picked'])
  expect(storyTotals(simulatedStory('none'))).toMatchObject({ deposited: money('264.72'), back: 0n, held: money('264.72') })
  // Undone: everything she put in comes back and the shop gets nothing from her.
  expect(storyTotals(simulatedStory('returned'))).toMatchObject({ back: money('20'), shop: 0n, held: money('264.72') })
})

test('times are told in the time of the network, and links only for real transactions', () => {
  expect(whenText('2026-12-24T03:38:24Z', true)).toBe('24 Dec 2026 · 03:38:24 UTC')
  expect(whenText('2026-12-24T03:38:24Z', false)).toBe('24 dic 2026 · 03:38:24 UTC')
  expect(whenText('not a date', true)).toBe('')
  expect(dayText('2026-12-24', true)).toBe('24 December 2026')
  expect(dayText('2026-12-24', false)).toBe('24 de diciembre de 2026')
  const hash = 'b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed'
  expect(txLink('https://stellar.expert/explorer/testnet', hash)).toBe(`https://stellar.expert/explorer/testnet/tx/${hash}`)
  expect(txLink(undefined, hash)).toBeUndefined()
  expect(txLink('https://stellar.expert/explorer/testnet', undefined)).toBeUndefined()
  expect(txLink('https://stellar.expert/explorer/testnet', 'javascript:alert(1)')).toBeUndefined()
})

test('every line has its text in both languages, and names everything it is given', () => {
  const told: Told[] = [...real, { kind: 'disputed', buyer: 'a' }, { kind: 'undone', buyer: 'a' }, { kind: 'owed', workshop: 'w', amount: 1n }, { kind: 'shared_dropped', shared: 0 }, { kind: 'collected', to: 't', amount: 1n }, { kind: 'closed', price: 0n }, { kind: 'joined', buyer: 'a', qty: 1, deposit: 1n }]
  for (const line of [...storyLines(told, demoCast(real, DEMO), TIERS), ...storyLines(real)]) {
    for (const text of TEXTS[line.text]) {
      const asked = [...text.matchAll(/\{(\w+)\}/g)].map((found) => found[1]!)
      const given = [...Object.keys(line.money ?? {}), ...(line.who ? ['who'] : []), ...(line.n !== undefined ? ['n'] : []), ...(line.before !== undefined ? ['before'] : [])]
      expect(asked.filter((name) => !given.includes(name)), `${line.text}: ${text}`).toEqual([])
      // A line that moves money says how much.
      expect(Object.keys(line.money ?? {}).filter((name) => !asked.includes(name)), `${line.text}: ${text}`).toEqual([])
    }
  }
  // Nothing on this screen says that anybody saved money, and what is not real says so.
  expect(TEXTS.storyNotSaving[1]).toBe('The amounts are a calculation on test USDC. Nobody saved real money.')
  expect(TEXTS.storyAutomatic[1]).toMatch(/automatic characters of the demo\. They are not real people/)
})
