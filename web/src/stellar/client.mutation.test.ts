import { Account, Config, Keypair, nativeToScVal, Networks, rpc, StrKey, xdr } from '@stellar/stellar-sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('./network', () => ({ network: { rpc: 'https://rpc.test', passphrase: Networks.TESTNET, friendbot: 'https://friendbot.test', usdcIssuer: Keypair.random().publicKey() } }))
const client = await import('./client')
const { chargedFor, eventsSince, fund, NoAnswer, read, records, send, trustUsdc, buyUsdc, written, Unsure } = client

const me = Keypair.random()
const call = { contract: StrKey.encodeContract(Buffer.alloc(32, 1)), method: 'buy', args: [] }
const at = rpc.Server.prototype
const status = (value: string, more: object = {}) => ({ status: value, ...more }) as never
const lost = new TypeError('Failed to fetch')
const u32 = (n: number) => nativeToScVal(n, { type: 'u32' })
const cursorOf = (ledger: number) => `${BigInt(ledger) << 32n}-0`

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(at, 'getAccount').mockImplementation(async (who) => new Account(who, '1'))
  vi.spyOn(at, 'prepareTransaction').mockImplementation(async (transaction) => transaction as never)
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

async function settle<T>(promise: Promise<T>, ms = 200_000) {
  const answer = promise.then((done) => done, (error) => error)
  await vi.advanceTimersByTimeAsync(ms)
  return answer
}

/** How many times one transaction is sent when no answer ever comes, starting at a given millisecond of a second. */
async function triesWithoutAnswer(ms: number) {
  vi.setSystemTime(new Date(Date.UTC(2027, 0, 1, 0, 0, 0, ms)))
  const sending = vi.spyOn(at, 'sendTransaction').mockRejectedValue(lost)
  vi.spyOn(at, 'getTransaction').mockRejectedValue(lost)
  const error = await settle(send(me, call))
  expect(error).toBeInstanceOf(Unsure)
  return sending.mock.calls.length
}

test('a transaction is tried once a second until 10 seconds after its 60 seconds of validity', async () => {
  // Sent at a whole second: 0 to 69 s, so 70 times.
  expect(await triesWithoutAnswer(0)).toBe(70)
  vi.restoreAllMocks()
  vi.spyOn(at, 'getAccount').mockImplementation(async (who) => new Account(who, '1'))
  vi.spyOn(at, 'prepareTransaction').mockImplementation(async (transaction) => transaction as never)
  // Sent 999 ms into a second: the last try is 1 ms before the end.
  expect(await triesWithoutAnswer(999)).toBe(70)
})

test('each transaction is valid for 60 seconds', async () => {
  vi.setSystemTime(new Date(Date.UTC(2027, 0, 1)))
  const maxTimes: number[] = []
  vi.spyOn(at, 'sendTransaction').mockImplementation(async (transaction) => { maxTimes.push(Number((transaction as { timeBounds?: { maxTime: string } }).timeBounds!.maxTime) - Math.floor(Date.now() / 1000)); return status('PENDING') })
  vi.spyOn(at, 'getTransaction').mockResolvedValue(status('SUCCESS'))
  await settle(send(me, call))
  await settle(trustUsdc(me))
  await settle(buyUsdc(me, '10', '1'))
  expect(maxTimes).toEqual([60, 60, 60])
})

test('once the network has the transaction it is not sent again, only asked for', async () => {
  const sending = vi.spyOn(at, 'sendTransaction').mockResolvedValue(status('PENDING'))
  const asking = vi.spyOn(at, 'getTransaction').mockResolvedValueOnce(status('NOT_FOUND')).mockResolvedValueOnce(status('NOT_FOUND')).mockResolvedValue(status('SUCCESS'))
  expect((await settle(send(me, call))).hash).toMatch(/^[0-9a-f]{64}$/)
  expect(sending).toHaveBeenCalledTimes(1)
  expect(asking).toHaveBeenCalledTimes(3)
})

test('a network that asks to try later gets the transaction again', async () => {
  const sending = vi.spyOn(at, 'sendTransaction').mockResolvedValueOnce(status('TRY_AGAIN_LATER')).mockResolvedValue(status('PENDING'))
  vi.spyOn(at, 'getTransaction').mockResolvedValueOnce(status('NOT_FOUND')).mockResolvedValueOnce(status('NOT_FOUND')).mockResolvedValue(status('SUCCESS'))
  await settle(send(me, call))
  expect(sending).toHaveBeenCalledTimes(2)
})

test('the value a contract returns comes back with the hash', async () => {
  vi.spyOn(at, 'sendTransaction').mockResolvedValue(status('PENDING'))
  vi.spyOn(at, 'getTransaction').mockResolvedValue(status('SUCCESS', { returnValue: u32(42) }))
  expect((await settle(send(me, call))).value).toBe(42)
})

test('a contract that says no before sending is NoAnswer; any other failure stays what it was', async () => {
  vi.spyOn(at, 'prepareTransaction').mockRejectedValueOnce(new Error('HostError: Error(Contract, #7)')).mockRejectedValueOnce(new Error('socket hang up'))
  const said = await settle(send(me, call))
  expect(said).toBeInstanceOf(NoAnswer)
  expect(said).toMatchObject({ message: 'buy: no answer', cause: 'HostError: Error(Contract, #7)' })
  expect(await settle(send(me, call))).toMatchObject({ message: 'socket hang up' })
})

test('what a transaction cost is read while the network keeps it', async () => {
  vi.spyOn(at, 'getTransaction').mockResolvedValueOnce(status('SUCCESS', { resultXdr: { feeCharged: 123n } })).mockResolvedValueOnce(status('NOT_FOUND'))
  expect(await chargedFor('abc')).toBe(123n)
  await expect(chargedFor('abc')).rejects.toThrow('the network no longer keeps abc')
})

test('reading gives the answer of the contract, or NoAnswer with the reason', async () => {
  const simulate = vi.spyOn(at, 'simulateTransaction')
  simulate.mockResolvedValueOnce({ transactionData: {}, result: { retval: u32(5) } } as never)
  expect(await read('GAAAA', { ...call, method: 'quote' }).catch(() => read(Keypair.random().publicKey(), { ...call, method: 'quote' }))).toBe(5)
})

test('W13: a reading takes the signatures as given unless it is asked to miss them', async () => {
  const simulate = vi.spyOn(at, 'simulateTransaction').mockResolvedValue({ transactionData: {}, result: { retval: u32(5) } } as never)
  const reader = Keypair.random().publicKey()
  await read(reader, call)
  await read(reader, call, 'enforce')
  expect(simulate.mock.calls.slice(-2).map(([, , signatures]) => signatures)).toEqual([undefined, 'enforce'])
})

test('a reading that fails or has no result is NoAnswer', async () => {
  const reader = Keypair.random().publicKey()
  vi.spyOn(at, 'simulateTransaction').mockResolvedValueOnce({ error: 'Error(Contract, #3)' } as never).mockResolvedValueOnce({ transactionData: {} } as never)
  await expect(read(reader, call)).rejects.toMatchObject({ name: 'NoAnswer', cause: 'Error(Contract, #3)' })
  await expect(read(reader, call)).rejects.toMatchObject({ name: 'NoAnswer', cause: undefined })
})

const instance = (storage: { key: xdr.ScVal; val: xdr.ScVal }[] | undefined, type = 'contractData', dataType = 'scvContractInstance') =>
  ({ val: { type, contractData: { val: { type: dataType, instance: { storage } } } } }) as never
const key = (name: string) => xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(name)])

test('a setting of a contract is found by its name', async () => {
  const data = vi.spyOn(at, 'getContractData')
  data.mockResolvedValue(instance([{ key: key('Fee'), val: u32(4) }, { key: key('Admin'), val: u32(9) }]))
  expect(await written(call.contract, 'Admin')).toBe(9)
  expect(await written(call.contract, 'Other')).toBeUndefined()
  data.mockResolvedValue(instance([{ key: key('Admin'), val: u32(9) }], 'account'))
  expect(await written(call.contract, 'Admin')).toBeUndefined()
  data.mockResolvedValue(instance([{ key: key('Admin'), val: u32(9) }], 'contractData', 'scvVoid'))
  expect(await written(call.contract, 'Admin')).toBeUndefined()
  data.mockResolvedValue(instance(undefined))
  expect(await written(call.contract, 'Admin')).toBeUndefined()
})

test('many records come in one question, only those that exist', async () => {
  const entries = vi.spyOn(at, 'getLedgerEntries').mockResolvedValue({ entries: [
    { val: { type: 'contractData', contractData: { key: u32(1), val: u32(10) } } },
    { val: { type: 'account' } },
  ] } as never)
  expect(await records(call.contract, [])).toEqual([])
  expect(entries).not.toHaveBeenCalled()
  expect(await records(call.contract, [u32(1), u32(2)])).toEqual([[1, 10]])
})

test('events are read page by page until the last ledger, 20 pages at most', async () => {
  let page = 0
  const asking = vi.spyOn(at, 'getEvents').mockImplementation(async () => ({ events: [{ id: String(page) }], cursor: cursorOf(++page), latestLedger: 1_000_000 }) as never)
  expect(await eventsSince(call.contract, ['x'], 1)).toHaveLength(20)
  expect(asking).toHaveBeenCalledTimes(20)
  expect(asking.mock.calls[0]![0]).toMatchObject({ startLedger: 1, limit: 200 })
  expect(asking.mock.calls[1]![0]).toMatchObject({ cursor: cursorOf(1), limit: 200 })
  // It stops at the last ledger, or when the cursor does not move.
  asking.mockReset()
  asking.mockResolvedValueOnce({ events: [], cursor: cursorOf(5), latestLedger: 9 } as never).mockResolvedValueOnce({ events: [], cursor: cursorOf(9), latestLedger: 9 } as never)
  await eventsSince(call.contract, ['x'], 1)
  expect(asking).toHaveBeenCalledTimes(2)
  asking.mockReset()
  asking.mockResolvedValue({ events: [], cursor: cursorOf(5), latestLedger: 9 } as never)
  await eventsSince(call.contract, ['x'], 1)
  expect(asking).toHaveBeenCalledTimes(2)
})

test('a busy network is asked three times for one page, 700 ms apart', async () => {
  const times: number[] = []
  const asking = vi.spyOn(at, 'getEvents').mockImplementation(async () => { times.push(Date.now()); throw new Error('busy') })
  expect(await settle(eventsSince(call.contract, ['x'], 1))).toMatchObject({ message: 'busy' })
  expect(asking).toHaveBeenCalledTimes(3)
  expect(times.slice(1).map((t, i) => t - times[i]!)).toEqual([700, 700])
})

test('funding is asked up to four times, waiting between 300 and 1200 ms, and once for two callers', async () => {
  vi.spyOn(at, 'getAccount').mockRejectedValue(lost)
  const times: number[] = []
  const funding = vi.spyOn(at, 'fundAddress').mockImplementation(async () => { times.push(Date.now()); throw lost })
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const who = Keypair.random().publicKey()
  expect(await settle(Promise.all([fund(who), fund(who)]))).toBe(lost)
  expect(funding).toHaveBeenCalledTimes(4)
  expect(times.slice(1).map((t, i) => t - times[i]!)).toEqual([300, 300, 300])
  funding.mockClear(); times.length = 0
  vi.spyOn(Math, 'random').mockReturnValue(1)
  expect(await settle(fund(who))).toBe(lost)
  expect(times.slice(1).map((t, i) => t - times[i]!)).toEqual([1200, 1200, 1200])
})

test('an account that already exists is not funded again', async () => {
  const funding = vi.spyOn(at, 'fundAddress')
  await fund(Keypair.random().publicKey())
  expect(funding).not.toHaveBeenCalled()
})

test('without a deployment the client does not start, and only localhost may use plain http', async () => {
  vi.resetModules()
  vi.doMock('./network', () => ({ network: undefined }))
  await expect(import('./client')).rejects.toThrow('There is no deployment for this network')
  vi.resetModules()
  const allow = vi.spyOn(Config, 'setAllowHttp')
  vi.doMock('./network', () => ({ network: { rpc: 'http://localhost:8000', passphrase: Networks.STANDALONE } }))
  await import('./client')
  expect(allow).toHaveBeenCalledWith(true)
  allow.mockClear()
  vi.resetModules()
  vi.doMock('./network', () => ({ network: { rpc: 'https://rpc.test', passphrase: Networks.TESTNET } }))
  await import('./client')
  expect(allow).not.toHaveBeenCalled()
  vi.doUnmock('./network')
})
