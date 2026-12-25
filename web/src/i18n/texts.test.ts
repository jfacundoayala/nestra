import { expect, test } from 'vitest'
import { WORDS } from '../data/words'
import { EMILY_DEAL, snapshot } from '../purchase/demo'
import { show, withFee } from '../purchase/money'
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
