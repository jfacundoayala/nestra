import { afterEach, expect, test, vi } from 'vitest'

const net = vi.hoisted(() => ({ friendbot: 'https://friendbot.test' }))
const made = vi.hoisted(() => ({ options: [] as unknown[] }))
vi.mock('@x402/stellar', () => ({ createEd25519Signer: () => ({}) }))
vi.mock('@x402/stellar/exact/facilitator', () => ({ ExactStellarScheme: class { constructor(_: unknown, options: unknown) { made.options.push(options) } } }))
vi.mock('../src/stellar/client', () => {
  class NoAnswer extends Error {}
  const same = (value: unknown) => value
  return { NoAnswer, address: same, u32: same, i128: same, fund: async () => {}, read: async () => undefined, send: async () => ({ hash: '' }),
    net: { nestra: 'nestra', demo: 'demo', permit: 'permit', usdc: 'usdc', usdcIssuer: 'issuer', rpc: 'https://rpc.test', get friendbot() { return net.friendbot }, explorer: '' } }
})
afterEach(() => { vi.resetModules(); made.options = [] })

test('the facilitator pays at most 0.5 XLM per payment, with an inclusion fee of 0.001 XLM, and no local history', async () => {
  // Loading the library is most of this test. A busy computer needs more than the usual 5 seconds.
  await import('./agent-facilitator')
  expect(made.options).toEqual([{ rpcConfig: { url: 'https://rpc.test', horizonUrl: undefined }, maxTransactionFeeStroops: 5_000_000, inclusionFeeStroops: 10_000 }])
}, 20_000)

test('on a network inside this computer it uses the local history', async () => {
  net.friendbot = 'http://localhost:8000/friendbot'
  await import('./agent-facilitator')
  expect(made.options[0]).toMatchObject({ rpcConfig: { horizonUrl: 'http://localhost:8000' } })
  net.friendbot = 'https://friendbot.test'
})
