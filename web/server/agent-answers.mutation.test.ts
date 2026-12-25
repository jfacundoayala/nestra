import { expect, test, vi } from 'vitest'

const net = vi.hoisted(() => ({ friendbot: 'https://friendbot.test' }))
vi.mock('../src/stellar/client', () => {
  class NoAnswer extends Error {}
  const same = (value: unknown) => value
  return { NoAnswer, address: same, u32: same, i128: same, fund: async () => {}, read: async () => undefined, send: async () => ({ hash: '' }),
    net: { nestra: 'nestra', demo: 'demo', permit: 'permit', usdc: 'usdc', usdcIssuer: 'issuer', rpc: 'https://rpc.test', get friendbot() { return net.friendbot }, explorer: '' } }
})
const { json, listSpots, receipt } = await import('./agent-answers')

test('answers are JSON written with two spaces, so a person can read them too', async () => {
  expect(await json(200, { a: { b: 1 } }).text()).toBe('{\n  "a": {\n    "b": 1\n  }\n}')
})

test('the call with a limit is for the first shared sheet', async () => {
  const body = await listSpots('https://nestra.test', 5).json() as { spots: { withALimitFromYourPerson: { args: { shared: number } } }[] }
  expect(body.spots[0]!.withALimitFromYourPerson.args.shared).toBe(0)
})

test('a receipt says that the order was made', () => {
  expect(receipt({ purchase: 5, limit: 1n, owner: 'o', refund: 'r' } as never, 'mailbox', 'https://nestra.test', {}).ordered).toBe(true)
})
