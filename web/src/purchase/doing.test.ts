import { expect, test } from 'vitest'
import { TEXTS } from '../i18n/texts'
import { EMILY_DEPOSIT } from './demo'
import { approved, EMILY_DOES, follow, type Doing } from './doing'

const play = (steps: Parameters<typeof follow>[0], ...said: Parameters<ReturnType<typeof follow>>[]) => {
  const shown: Doing[] = []
  const say = follow(steps, (doing) => shown.push(doing))
  for (const one of said) say(...one)
  return shown.map(({ what, n, all }) => `${n}/${all} ${what}`)
}

test('each step has its number, and something that was not planned belongs to the one under way', () => {
  expect(play(approved('doingDeposit'), ['doingCheck'], ['doingApprove'], ['doingDeposit'])).toEqual(['1/3 doingCheck', '2/3 doingApprove', '3/3 doingDeposit'])
  expect(play(['doingXlm', 'doingOrder'], ['doingXlm'], ['doingMoreUsdc'], ['doingOrder'])).toEqual(['1/2 doingXlm', '1/2 doingMoreUsdc', '2/2 doingOrder'])
  // The test account already had its XLM: that step was done before, and it still counts.
  expect(play(['doingXlm', 'doingOrder'], ['doingOrder'])).toEqual(['2/2 doingOrder'])
  expect(play([], ['sellerReading'])).toEqual(['1/0 sellerReading'])
})

test('what is on its way says which operation it is, with its amount when it moves money', () => {
  expect(EMILY_DOES.deposited.values).toEqual({ deposit: EMILY_DEPOSIT })
  for (const { doing, values } of Object.values(EMILY_DOES)) {
    for (const text of TEXTS[doing]) expect((text.match(/\{\w+\}/g) ?? []).map((one) => one.slice(1, -1)), text).toEqual(Object.keys(values ?? {}))
  }
})
