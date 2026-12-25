import { Account, Address, Asset, hash, Horizon, Keypair, nativeToScVal, Networks, Operation, TransactionBuilder, xdr } from '@stellar/stellar-sdk'
import { base64URLStringToBuffer } from '@simplewebauthn/browser'
import { afterEach, expect, test, vi } from 'vitest'
import { written, records } from './client'

vi.mock('./network', () => ({ network: { rpc: 'https://rpc.test', history: 'https://history.test', passphrase: Networks.TESTNET, nestra: 'nestra', demo: 'demo' } }))
vi.mock('./client', async (original) => ({ ...await original<object>(), written: vi.fn(), records: vi.fn() }))
const { birthOf, findPurchase } = await import('./find')

const creatorKey = Keypair.random()
const creator = creatorKey.publicKey()
const credential = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8'
const salt = hash(Buffer.from(base64URLStringToBuffer(credential)))
afterEach(() => vi.restoreAllMocks())

/** Bytes 0, 8, 16 ... 248: some are below 16, so each one must be written with two digits. */
const wasm = Buffer.from(Array.from({ length: 32 }, (_, i) => i * 8))
const key = Buffer.from(Array.from({ length: 80 }, (_, i) => (i * 3) % 256))
const args = [nativeToScVal([['webauthn', 'name', key]], { type: [['string', 'string', 'bytes']] } as never)]

const create = (options: { salt?: Buffer; executable?: xdr.ContractExecutable; v1?: boolean } = {}) => {
  const from = xdr.ContractIdPreimage.contractIdPreimageFromAddress(new xdr.ContractIdPreimageFromAddress({ address: new Address(creator).toScAddress(), salt: options.salt ?? salt }))
  const executable = options.executable ?? xdr.ContractExecutable.contractExecutableWasm(wasm)
  const func = options.v1
    ? xdr.HostFunction.hostFunctionTypeCreateContract(new xdr.CreateContractArgs({ contractIdPreimage: from, executable }))
    : xdr.HostFunction.hostFunctionTypeCreateContractV2(new xdr.CreateContractArgsV2({ contractIdPreimage: from, executable, constructorArgs: args }))
  return Operation.invokeHostFunction({ func, auth: [] })
}
const envelope = (...operations: xdr.Operation[]) => {
  let builder = new TransactionBuilder(new Account(creator, '1'), { fee: '100', networkPassphrase: Networks.TESTNET })
  for (const operation of operations) builder = builder.addOperation(operation)
  return builder.setTimeout(0).build()
}
const record = (transaction: { toXDR(): string }, n: number) => ({ envelope_xdr: transaction.toXDR(), hash: 'tx' + n, ledger_attr: n })

function history(sent: object[]) {
  const limit = vi.fn(() => ({ call: async () => ({ records: sent }) }))
  vi.spyOn(Horizon.Server.prototype, 'transactions').mockReturnValue({ forAccount: () => ({ order: () => ({ limit }) }) } as never)
  return limit
}

test('W7: the account is the one made with this fingerprint, in a plain transaction, with its code', async () => {
  const inner = envelope(create())
  inner.sign(creatorKey)
  const wrapped = TransactionBuilder.buildFeeBumpTransaction(Keypair.random(), '200', inner, Networks.TESTNET)
  const other = envelope(
    Operation.payment({ destination: Keypair.random().publicKey(), asset: Asset.native(), amount: '1' }),
  )
  const sent = [
    record(wrapped, 1),
    record(envelope(create({ salt: Buffer.alloc(32, 9) })), 2),
    record(envelope(create({ executable: xdr.ContractExecutable.contractExecutableStellarAsset() })), 3),
    record(envelope(create({ v1: true })), 4),
    record(envelope(create()), 5),
  ]
  // A payment is skipped too.
  sent.unshift(record(other, 0))
  const limit = history(sent)
  const birth = await birthOf(creator, credential)
  expect(limit).toHaveBeenCalledWith(200)
  expect(birth).toEqual({
    publicKey: new Uint8Array(key.subarray(0, 65)),
    creationTransactionHash: 'tx5',
    creationLedger: 5,
    birthWasmHash: wasm.toString('hex'),
    birthConstructorArgsHash: Buffer.from(hash(xdr.ScVal.scvVec(args).toXDR())).toString('hex'),
  })
})

test('W7: the first creation found with that fingerprint is the one', async () => {
  history([record(envelope(create()), 8), record(envelope(create()), 9)])
  expect((await birthOf(creator, credential))?.creationLedger).toBe(8)
})

test('W7: without a counter there is nothing to look through', async () => {
  vi.mocked(written).mockResolvedValue(undefined)
  vi.mocked(records).mockResolvedValue([] as never)
  expect(await findPurchase('me')).toBeUndefined()
  expect(records).not.toHaveBeenCalled()
})

test('W7: a counter of 1 means purchase 0 exists and is looked at', async () => {
  vi.mocked(written).mockResolvedValue(1)
  vi.mocked(records).mockImplementation(async (_, keys: xdr.ScVal[]) => keys.map(() => [['Campaign', 0], { supplier: 'demo', shared: [{ seats: [0, 1, 2].map((n) => ({ buyer: n === 2 ? 'me' : 'other' })) }] }]) as never)
  expect(await findPurchase('me')).toBe(0)
})
