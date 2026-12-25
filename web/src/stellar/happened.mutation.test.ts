import { rpc, xdr } from '@stellar/stellar-sdk'
import { afterEach, expect, test, vi } from 'vitest'
import { REFERENCE } from './reference'

const NESTRA = REFERENCE.nestra
const where = vi.hoisted(() => ({ nestra: '' }))
vi.mock('./network', () => ({ network: { rpc: 'https://rpc.test', passphrase: 'Test SDF Network ; September 2015', get nestra() { return where.nestra } } }))
where.nestra = NESTRA
const { readReference } = await import('./happened')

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

test('the network is asked while it still keeps the first ledger of the reference, up to the very edge', async () => {
  vi.spyOn(at, 'getHealth').mockResolvedValue(health(REFERENCE.ledger - 12))
  vi.spyOn(at, 'getEvents').mockResolvedValue(page(parsed, 6_424_749))
  expect((await readReference())?.live).toBe(true)
})
