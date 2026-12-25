import { expect, test } from 'vitest'
import { TEXTS } from '../i18n/texts'
import { CASES, simulateCase, type CaseTold } from './cases'

test('while a line of the story has not arrived, the page has a step to name', () => {
  for (const { story, doing } of Object.values(CASES)) {
    expect(doing).toHaveLength(story.length)
    for (const step of doing) for (const text of TEXTS[step]) expect(text.endsWith('…'), text).toBe(true)
  }
})

test('the first step is always the setting up, and each case names its own wait', () => {
  expect(CASES.NoDelivery.doing).toEqual(['caseSetUp', 'caseDeadline', 'caseDeadline'])
  expect(CASES.NobodyCame.doing).toEqual(['caseSetUp', 'caseClosing', 'caseSarah', 'caseMike'])
})

test('the simulation tells as many lines as the story has', async () => {
  for (const which of ['NoDelivery', 'NobodyCame'] as const) {
    const told: CaseTold[] = []
    await simulateCase(which, (one) => told.push(one))
    expect(told).toHaveLength(CASES[which].story.length)
  }
})
