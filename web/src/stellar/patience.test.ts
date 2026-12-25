import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { patience } from './patience'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })
/** How many times it asks, with this long between one and the next. */
function asks(more: () => boolean, every: number) {
  let times = 0
  do { times++; vi.setSystemTime(Date.now() + every) } while (more() && times < 1000)
  return times
}

test('it stops when the time is up, also with a network that takes the whole wait to say nothing', () => {
  expect(asks(patience(60_000), 2_000)).toBe(30)
  expect(asks(patience(60_000), 17_000)).toBe(4)
})

test('a phone that was put away still asks when it wakes up, and it never goes on for ever', () => {
  const more = patience(20_000)
  vi.setSystemTime(Date.now() + 1_000)
  expect(more()).toBe(true)
  vi.setSystemTime(Date.now() + 3_600_000)
  expect(more()).toBe(true)
  expect(asks(more, 1_000)).toBe(14)
  expect(asks(patience(60_000), 3_600_000)).toBe(12)
})
