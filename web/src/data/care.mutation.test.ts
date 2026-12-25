import { expect, test } from 'vitest'
import { SMALL } from './care'

test('a small offcut is one of 20 by 20 cm', () => {
  expect(SMALL).toEqual({ w: 200, h: 200 })
})
