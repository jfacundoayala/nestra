import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { TEXTS } from '../i18n/texts'
import { EMILY, PIECES } from '../purchase/demo'
import { money, show } from '../purchase/money'
import { CASE, LESS_THAN_BARE, LESS_THAN_LOOSE, LESS_THAN_WHOLE, LOOSE, SHARED, SHEET_CM, STEP, UNUSED, USED, WHOLE, WHOLE_BARE } from './gain'

const said = (amount: bigint) => show(amount, '.')

test('the three prices of the example are the ones the demo charges', () => {
  // A whole sheet is the first price of 42 plus the 4% service and it is not cut.
  expect(WHOLE).toBe((money('42') * 104n) / 100n)
  expect([said(WHOLE), said(LOOSE), said(SHARED)]).toEqual(['43.68', '22.00', '14.68'])
  // Her spot: 16% of a sheet at 39, plus 7.88 of preparation and cutting, plus the 4% service.
  expect(SHARED).toBe(((money('39') * 16n) / 100n + money('7.88')) * 104n / 100n)
})

test('what she pays less is recomputed from those prices', () => {
  expect(said(LESS_THAN_WHOLE.amount)).toBe('29.00')
  expect(LESS_THAN_WHOLE.percent).toBe(66)
  expect(said(LESS_THAN_LOOSE.amount)).toBe('7.32')
  expect(LESS_THAN_LOOSE.percent).toBe(33)
  // The exact shares, so a rounding never hides a change of price.
  expect(1 - 14.6848 / 43.68).toBeCloseTo(0.6638, 4)
  expect(1 - 14.6848 / 22).toBeCloseTo(0.3325, 4)
  // Without our own service on the whole sheet, which a person alone at a shop does not pay.
  expect([said(WHOLE_BARE), said(LESS_THAN_BARE.amount), LESS_THAN_BARE.percent]).toEqual(['42.00', '27.32', 65])
  // The note says where each of the three prices comes from, in both languages.
  for (const text of TEXTS.problemNoteMore) for (const part of ['{loose}', '{whole}', '{bare}', '{lessBare}', '{percentBare}']) expect(text).toContain(part)
  expect(TEXTS.problemNoteMore[1]).toContain('is an example price we set and it does not come from a shop')
})

test('her piece is about 15% of the sheet, so alone about 85% stays unused', () => {
  const { w, h } = PIECES[EMILY]!
  expect([w, h]).toEqual([460, 304])
  expect((w * h) / (1200 * 800)).toBeCloseTo(0.1457, 4)
  expect([USED, UNUSED]).toEqual([15, 85])
  expect(SHEET_CM).toBe('120 × 80 cm')
})

test('the step per sheet is the reason and not the saving of the person', () => {
  expect(STEP.map(said)).toEqual(['43.68', '40.56'])
})

test('the real case says what the field notes say', () => {
  expect(CASE).toEqual({ wood: 70_000, transport: 50_000, extra: 71 })
  for (const text of TEXTS.caseWoodText) expect(text).toMatch(/0[.,]90 × 2[.,]40 m/)
  // Three of the four are her own team, and it says so. What it does not show is in the field notes, one link away.
  expect(TEXTS.caseMates[0]).toContain('sus tres compañeros de equipo y con una persona de afuera')
  expect(TEXTS.caseMates[1]).toContain('her three teammates and with one person outside the team')
})

test('delivery is a possibility and the gains nobody measured are told as that', () => {
  expect(TEXTS.gainCarryText[0]).toMatch(/podría/)
  expect(TEXTS.gainCarryText[1]).toMatch(/could/)
  expect(TEXTS.gainsChecked[0]).toContain('lo que buscamos evitar')
  expect(TEXTS.gainsChecked[1]).toContain('what we want to avoid')
})

test('what is read without running the page says the same figures, and says them in English', () => {
  const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
  const [head, body] = page.split('</head>') as [string, string]
  // The card of a link and what a program reads each tell both comparisons. The price per board only fits in the page.
  for (const part of [head, body]) for (const amount of [...[SHARED, WHOLE, LOOSE].map(said), `${LESS_THAN_WHOLE.percent}% less`, `${LESS_THAN_LOOSE.percent}% less`]) expect(part).toContain(amount)
  for (const amount of STEP.map(said)) expect(body).toContain(amount)
  expect(page).toContain('<html lang="en">')
  // One line is in Spanish, for a person whose page did not load, and it says so.
  const spanish = page.split('\n').filter((line) => /[áéíóúñ¿¡]|\bplaca\b/i.test(line))
  expect(spanish.map((line) => line.trim())).toEqual(['<p lang="es">NESTRA no terminó de cargar. Volvé a cargar la página.</p>'])
})

