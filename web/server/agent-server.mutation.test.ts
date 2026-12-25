import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const net = vi.hoisted(() => ({ friendbot: 'https://friendbot.test' }))
vi.mock('../src/stellar/client', () => {
  class NoAnswer extends Error {}
  const same = (value: unknown) => value
  return { NoAnswer, address: same, u32: same, i128: same, fund: async () => {}, read: async () => undefined, send: async () => ({ hash: '' }),
    net: { nestra: 'nestra', demo: 'demo', permit: 'permit', usdc: 'usdc', usdcIssuer: 'issuer', rpc: 'https://rpc.test', get friendbot() { return net.friendbot }, explorer: '' } }
})
const { mayAsk } = await import('./agent-server')

const from = (ip: string) => new Request('https://nestra.test', { headers: { 'x-real-ip': ip } })
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }) })
afterEach(() => { vi.useRealTimers() })

test('the door for agents takes 120 questions a minute from one address and 1,200 from everybody', () => {
  const start = 60_000 * 1000
  vi.setSystemTime(start)
  for (let i = 0; i < 120; i++) expect(mayAsk(from('one'))).toBe(true)
  expect(mayAsk(from('one'))).toBe(false)
  for (let i = 0; i < 1080; i++) expect(mayAsk(from('ip' + (i % 100)))).toBe(true)
  expect(mayAsk(from('another'))).toBe(false)
  vi.setSystemTime(start + 59_999)
  expect(mayAsk(from('another'))).toBe(false)
  vi.setSystemTime(start + 60_000)
  expect(mayAsk(from('one'))).toBe(true)
})
