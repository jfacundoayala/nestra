import { expect, test } from 'vitest'
import { WORDS } from '../data/words'
import { EMILY_DEAL, snapshot } from '../purchase/demo'
import { show, withFee } from '../purchase/money'
import { clockOf, linkTo } from './index'
import { TEXTS } from './texts'

const all = [...Object.values(TEXTS), ...WORDS.flatMap(({ title, words }) => [title, ...words.flatMap(({ word, means }) => [word, means])])]

test('every text is there in both languages', () => {
  for (const [spanish, english] of all) {
    expect(spanish.trim()).not.toBe('')
    expect(english.trim()).not.toBe('')
  }
})

test('what we never say is not on the page', () => {
  for (const [spanish, english] of all) {
    expect(spanish.toLowerCase(), spanish).not.toMatch(/\bhueco|\bgratis\b|entrenad/)
    expect(english.toLowerCase(), english).not.toMatch(/\bfree\b|\btrained\b|stellar enforces/)
    // No semicolons and no long dashes in what a person reads.
    for (const text of [spanish, english]) expect(text, text).not.toMatch(/[;—]/)
  }
})

test('the fingerprint and the agent limit are told as what was checked', () => {
  // The fingerprint was tried with a simulated one, never on a real phone (docs/roadmap.md).
  expect(TEXTS.openKnownHelp[1]).toBe('It opens with the same fingerprint or face. We tested it with a simulated fingerprint and not yet on a real phone.')
  // The limit is the token allowance of the permit contract (stellar/permit.ts), not the network.
  for (const text of TEXTS.limitOver) expect(text).not.toMatch(/Stellar/)
  // One label, one action: on the agent screen nothing creates a trial account.
  expect(TEXTS.agentTryOpen).not.toEqual(TEXTS.enterTrial)
  for (const [spanish] of all) expect(spanish, spanish).not.toMatch(/\baquí\b/i)
})

test('the glossary explains the sheet, the cut and the spot', () => {
  const words = WORDS.flatMap(({ words }) => words.map(({ word }) => word.join(' / ')))
  for (const word of ['Placa / Sheet', 'Corte / Cutting', 'Lugar / Spot']) expect(words).toContain(word)
})

test('the figures of the drop and of the pickup are the ones the prices give', () => {
  // 43.68 to 40.56 per sheet is said in the page's description (index.html), which cannot read the code.
  expect([show(withFee(snapshot(false).price), '.'), show(withFee(snapshot(true).price), '.')]).toEqual(['43.68', '40.56'])
  // Two transfers leave the contract and the fee stays in it (pay, contracts/nestra/src/lib.rs).
  expect(show(EMILY_DEAL.shop + EMILY_DEAL.workshop, '.')).toBe('13.56')
  expect(EMILY_DEAL.shop + EMILY_DEAL.workshop + EMILY_DEAL.nestra).toBe(EMILY_DEAL.cost)
})

test('a link to send carries the language being read, and the simulation only when it is one', () => {
  expect(linkTo('https://x.app', '#/last-spot', false, false)).toBe('https://x.app/?lang=es#/last-spot')
  expect(linkTo('https://x.app', '#/cut/mdf/690x760', true, true)).toBe('https://x.app/?simulation&lang=en#/cut/mdf/690x760')
  // What is before the # never hides the screen, and the page reads both back.
  const { searchParams, hash } = new URL(linkTo('https://x.app', '#/join/41/0/mdf/690x760', true, false))
  expect([searchParams.get('lang'), searchParams.has('simulation'), hash]).toEqual(['en', false, '#/join/41/0/mdf/690x760'])
})

test('a closing time says its day when it is not today, because a sheet can stay open for a week', () => {
  const today = new Date(2026, 11, 25, 10, 0)
  const at = (day: number) => new Date(2026, 11, day, 14, 30).getTime() / 1000
  expect(clockOf(at(25), false, today)).toBe('14:30')
  expect(clockOf(at(26), false, today)).toBe('14:30 del sábado 26')
  expect(clockOf(at(26), true, today)).toBe('02:30 PM on Saturday 26')
  // The day goes with its number, so the first of next month is never taken for today.
  const lastDay = new Date(2026, 11, 31, 10, 0)
  expect(clockOf(new Date(2027, 0, 1, 14, 30).getTime() / 1000, false, lastDay)).toBe('14:30 del viernes 1')
  expect(clockOf(new Date(2027, 0, 7, 9, 5).getTime() / 1000, true, lastDay)).toBe('09:05 AM on Thursday 7')
})
