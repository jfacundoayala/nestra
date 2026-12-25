import { nativeToScVal, rpc, xdr } from '@stellar/stellar-sdk'
import { afterEach, expect, test, vi } from 'vitest'
import { REFERENCE } from './reference'

const NESTRA = REFERENCE.nestra
const where = vi.hoisted(() => ({ nestra: '' }))
vi.mock('./network', () => ({ network: { rpc: 'https://rpc.test', passphrase: 'Test SDF Network ; September 2015', get nestra() { return where.nestra } } }))
where.nestra = NESTRA
const { readPurchase, readReference } = await import('./happened')

const at = rpc.Server.prototype
const health = (oldestLedger: number) => ({ status: 'healthy', latestLedger: 6_424_749, oldestLedger, ledgerRetentionWindow: 120_960 }) as never
/** The saved events, as the library hands them over: already taken out of their encoding. */
const parsed = REFERENCE.events.map((one, i) => ({
  id: `${i}`, type: 'contract', ledger: one.ledger, ledgerClosedAt: one.ledgerClosedAt, transactionIndex: 0, operationIndex: 0, txHash: one.txHash,
  topic: one.topic.map((topic) => xdr.ScVal.fromXDR(topic, 'base64')), value: xdr.ScVal.fromXDR(one.value, 'base64'),
}))
const cursor = (ledger: number) => `${BigInt(ledger) << 32n}-1`
const page = (events: unknown[], ledger: number) => ({ events, cursor: cursor(ledger), latestLedger: 6_424_749, oldestLedger: 6_303_769 }) as never

afterEach(() => { vi.restoreAllMocks(); where.nestra = NESTRA })

test('a purchase is read from its first transaction on, page after page, until the last ledger', async () => {
  vi.spyOn(at, 'getHealth').mockResolvedValue(health(6_303_769))
  const asked = vi.spyOn(at, 'getTransaction').mockResolvedValueOnce({ status: 'NOT_FOUND' } as never).mockResolvedValue({ status: 'SUCCESS', ledger: 6_411_966 } as never)
  const events = vi.spyOn(at, 'getEvents')
    .mockResolvedValueOnce(page(parsed.slice(0, 8), 6_421_965))
    .mockResolvedValueOnce(page(parsed.slice(8), 6_424_749))
  const told = await readPurchase(496, [undefined, 'aa'.repeat(32), 'bb'.repeat(32)])
  expect(told).toHaveLength(20)
  expect(told[0]).toMatchObject({ kind: 'created', purchase: 496, at: '2026-12-24T03:38:09Z', hash: REFERENCE.events[0]!.txHash })
  // The first transaction was forgotten, so it starts at the second one. Then it goes on from where each page stopped.
  expect(asked.mock.calls.map(([hash]) => hash)).toEqual(['aa'.repeat(32), 'bb'.repeat(32)])
  const filters = [{ type: 'contract', contractIds: [NESTRA], topics: [['*', nativeToScVal(496, { type: 'u32' }).toXDR('base64')]] }]
  expect(events.mock.calls.map(([request]) => request)).toEqual([
    { filters, startLedger: 6_411_966, limit: 200 },
    { filters, cursor: cursor(6_421_965), limit: 200 },
  ])
})

test('without a transaction to start from, it looks through everything the network still keeps', async () => {
  vi.spyOn(at, 'getHealth').mockResolvedValue(health(6_303_769))
  const events = vi.spyOn(at, 'getEvents').mockResolvedValue(page([], 6_424_749))
  expect(await readPurchase(3)).toEqual([])
  expect(events.mock.calls[0]![0]).toMatchObject({ startLedger: 6_303_781 })
})

test('a question the network refuses is asked again, and one that keeps failing is an error, not an empty story', async () => {
  vi.useFakeTimers()
  vi.spyOn(at, 'getHealth').mockResolvedValue(health(6_303_769))
  const events = vi.spyOn(at, 'getEvents').mockRejectedValueOnce(new Error('request exceeded processing limit threshold')).mockResolvedValue(page(parsed, 6_424_749))
  const reading = readPurchase(496)
  await vi.advanceTimersByTimeAsync(5000)
  expect(await reading).toHaveLength(20)
  events.mockReset().mockRejectedValue(new Error('down'))
  const failing = readPurchase(496).then(() => 'read', () => 'failed')
  await vi.advanceTimersByTimeAsync(5000)
  expect(await failing).toBe('failed')
  expect(events).toHaveBeenCalledTimes(3)
  vi.useRealTimers()
})

test('the finished purchase is read live while the network keeps it', async () => {
  vi.spyOn(at, 'getHealth').mockResolvedValue(health(6_303_769))
  const events = vi.spyOn(at, 'getEvents').mockResolvedValue(page(parsed, 6_424_749))
  const reference = await readReference()
  expect(reference?.live).toBe(true)
  expect(reference?.events).toHaveLength(20)
  expect(events.mock.calls[0]![0]).toMatchObject({ startLedger: REFERENCE.ledger })
})

test('once the network forgot it, or does not answer, the saved copy is shown and it says so', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  // More than a week later its first ledger is older than the oldest one kept. Nothing is asked for.
  vi.spyOn(at, 'getHealth').mockResolvedValue(health(REFERENCE.ledger + 1))
  const events = vi.spyOn(at, 'getEvents')
  const old = await readReference()
  expect(old).toMatchObject({ live: false })
  expect(old?.events).toHaveLength(20)
  expect(events).not.toHaveBeenCalled()
  // The network keeps it but answers with less than what was saved: the saved copy.
  vi.spyOn(at, 'getHealth').mockResolvedValue(health(6_303_769))
  events.mockResolvedValue(page(parsed.slice(0, 5), 6_424_749))
  expect(await readReference()).toMatchObject({ live: false })
  // The network is down.
  vi.spyOn(at, 'getHealth').mockRejectedValue(new TypeError('Failed to fetch'))
  expect((await readReference())?.events).toHaveLength(20)
})

test('another deployment has no saved purchase', async () => {
  where.nestra = 'CANOTHER'
  expect(await readReference()).toBeUndefined()
})
