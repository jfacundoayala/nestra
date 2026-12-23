import { Account, Keypair, Networks, rpc, StrKey } from '@stellar/stellar-sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('./network', () => ({ network: { rpc: 'https://rpc.test', passphrase: Networks.TESTNET } }))
const { Failed, happened, send, Unsure } = await import('./client')

const me = Keypair.random()
const call = { contract: StrKey.encodeContract(Buffer.alloc(32, 1)), method: 'buy', args: [] }
const at = rpc.Server.prototype
const status = (value: string) => ({ status: value }) as never
const lost = new TypeError('Failed to fetch')

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(at, 'getAccount').mockImplementation(async (who) => new Account(who, '1'))
  vi.spyOn(at, 'prepareTransaction').mockImplementation(async (transaction) => transaction as never)
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })
async function sent() {
  const answer = send(me, call).then((done) => done.hash, (error) => error)
  await vi.advanceTimersByTimeAsync(90_000)
  return answer
}

test('a lost answer is not a lost purchase, and it is the same transaction that is asked for', async () => {
  const sending = vi.spyOn(at, 'sendTransaction').mockRejectedValueOnce(lost).mockResolvedValue(status('DUPLICATE'))
  vi.spyOn(at, 'getTransaction').mockRejectedValueOnce(lost).mockResolvedValueOnce(status('NOT_FOUND')).mockResolvedValue(status('SUCCESS'))
  expect(await sent()).toMatch(/^[0-9a-f]{64}$/)
  const hashes = sending.mock.calls.map(([transaction]) => String(transaction.hash()))
  expect(new Set(hashes).size).toBe(1)
})

test('a second copy that the network refuses does not hide that the first one got in', async () => {
  vi.spyOn(at, 'sendTransaction').mockRejectedValueOnce(lost).mockResolvedValue(status('ERROR'))
  vi.spyOn(at, 'getTransaction').mockResolvedValue(status('SUCCESS'))
  expect(await sent()).toMatch(/^[0-9a-f]{64}$/)
})

test('without any answer it says that it does not know, once the network cannot take it any more', async () => {
  vi.spyOn(at, 'sendTransaction').mockRejectedValue(lost)
  const asked = vi.spyOn(at, 'getTransaction').mockRejectedValue(lost)
  const error = await sent()
  expect(error).toBeInstanceOf(Unsure)
  asked.mockResolvedValue(status('SUCCESS'))
  expect(await happened((error as InstanceType<typeof Unsure>).hash)).toBe(true)
})

test('refused or failed are sure answers: nothing moved', async () => {
  vi.spyOn(at, 'getTransaction').mockResolvedValue(status('FAILED'))
  vi.spyOn(at, 'sendTransaction').mockResolvedValue(status('PENDING'))
  expect(await sent()).toBeInstanceOf(Failed)
  vi.spyOn(at, 'sendTransaction').mockResolvedValue(status('ERROR'))
  expect(String(await sent())).toContain('buy: ERROR')
})
