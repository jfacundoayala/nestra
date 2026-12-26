import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { TEXTS } from '../i18n/texts'
import { BY_HAND } from './byHand'

const model = readFileSync(new URL('../../../docs/business-model.md', import.meta.url), 'utf8')

test('every purchase shared by hand has its year and a source that the documents cite too', () => {
  expect(BY_HAND.length).toBeGreaterThan(0)
  expect(BY_HAND.length).toBeLessThanOrEqual(3)
  for (const { where, href } of BY_HAND) {
    expect(href).toMatch(/^https:\/\//)
    expect(model, href).toContain(`](${href})`)
    for (const text of TEXTS[where]) expect(text).toMatch(/ · 202\d$/)
  }
})

test('nobody is shown as using or supporting NESTRA', () => {
  expect(TEXTS.byHandLead[0]).toContain('No tienen relación con NESTRA')
  expect(TEXTS.byHandLead[1]).toContain('They have no relation with NESTRA')
  // The cases themselves never name it.
  for (const { where, what, source } of BY_HAND) for (const key of [where, what, source]) expect(TEXTS[key].join(' ')).not.toMatch(/NESTRA/)
})

test('the linen has the two prices of its source, and the average saving of Olavarría is not said', () => {
  expect(TEXTS.byHandRugsText[0]).toMatch(/25 dólares.*43,50/)
  expect(TEXTS.byHandRugsText[1]).toMatch(/25 dollars.*43\.50/)
  // The note with the 60% does not say if that purchase was fabric.
  for (const text of TEXTS.byHandOlavarriaText) expect(text).not.toMatch(/60|%/)
})
