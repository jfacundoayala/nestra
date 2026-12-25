import { expect, test } from 'vitest'
import { real402 } from './proof'

const ACCOUNT = 'G' + 'A'.repeat(55)

test('purchase number zero is a real purchase and gets its link', () => {
  expect(real402('https://x.test', 0, ACCOUNT)).toBe('https://x.test/api/agents/order?purchase=0&refund=' + ACCOUNT + '&owner=' + ACCOUNT)
  expect(real402('https://x.test', -1, ACCOUNT)).toBeUndefined()
})
