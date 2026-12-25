import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { limit } from './limit'

const from = (ip: string) => new Request('https://nestra.test', { headers: { 'x-real-ip': ip } })
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }) })
afterEach(() => { vi.useRealTimers() })

test('each person may ask exactly as many times as allowed in one period', () => {
  vi.setSystemTime(5_000)
  const may = limit(2, 100, 1000)
  expect([may(from('a')), may(from('a')), may(from('a')), may(from('b'))]).toEqual([true, true, false, true])
})

test('everybody together may ask exactly as many times as allowed in one period', () => {
  vi.setSystemTime(5_000)
  const may = limit(10, 2, 1000)
  expect([may(from('a')), may(from('b')), may(from('c'))]).toEqual([true, true, false])
})

test('the count starts at nothing also in the very first period', () => {
  vi.setSystemTime(500)
  const may = limit(10, 2, 1000)
  expect([may(from('a')), may(from('b')), may(from('c'))]).toEqual([true, true, false])
})

test('a period lasts from its first millisecond to its last, and the next one starts over', () => {
  vi.setSystemTime(7_000)
  const may = limit(1, 100, 1000)
  expect(may(from('a'))).toBe(true)
  vi.setSystemTime(7_999)
  expect(may(from('a'))).toBe(false)
  vi.setSystemTime(8_000)
  expect(may(from('a'))).toBe(true)
})
