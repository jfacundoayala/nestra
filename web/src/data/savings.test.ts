import { expect, test } from 'vitest'
import { EMILY_ALONE, EMILY_DEAL } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { REAMS } from './offers'
import { SAVINGS } from './savings'

/** Our listing rule: less than this is not worth anybody's time. */
const MINIMUM = 0.04
const LISTED: [string, number | bigint, number | bigint][] = [
  ...SAVINGS.map(({ id, alone, nestra }): [string, number, number] => [id, alone, nestra]),
  ['the last spot', EMILY_ALONE, EMILY_DEAL.cost],
  ...REAMS.tiers.map(({ minUnits, price }): [string, bigint, bigint] => [`reams from ${minUnits}`, REAMS.alone, withFee(price)]),
]

test.each(LISTED)('B1: %s saves the buyer at least 4%, fee included', (_, alone, ours) => {
  expect(1 - Number(ours) / Number(alone)).toBeGreaterThanOrEqual(MINIMUM)
})
