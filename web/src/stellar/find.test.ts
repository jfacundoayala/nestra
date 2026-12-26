import { Horizon, Networks, scValToNative, StrKey, type xdr } from '@stellar/stellar-sdk'
import { afterEach, expect, test, vi } from 'vitest'
import { records, written } from './client'

vi.mock('./network', () => ({ network: { rpc: 'https://rpc.test', history: 'https://history.test', passphrase: Networks.TESTNET, nestra: 'nestra', demo: 'demo' } }))
vi.mock('./client', async (original) => ({ ...await original<object>(), written: vi.fn(), records: vi.fn() }))
const { addressFor, birthOf, creatorIn, findPurchase, markOf, newestPurchase } = await import('./find')

const creator = StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(7))
const credential = 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8'
afterEach(() => vi.restoreAllMocks())

test('W7: the fingerprint remembers who created the account, and nothing else passes for it', () => {
  expect(creatorIn(markOf(creator))).toBe(creator)
  expect(creatorIn(undefined)).toBeUndefined()
  expect(creatorIn('TkVTVFJBOjE3OTg')).toBeUndefined() // the record of an account from before this rule
})

test('W7: the address is the one the library gives to that fingerprint', () => {
  expect(addressFor(creator, credential)).toBe('CAJQW5EBB3VJRAIWJD6Y3XMPMVOPLDBI2GBJFEIZYKZRZHTWZ7U4TUBV')
  expect(addressFor(StrKey.encodeEd25519PublicKey(new Uint8Array(32).fill(8)), credential)).not.toBe('CAJQW5EBB3VJRAIWJD6Y3XMPMVOPLDBI2GBJFEIZYKZRZHTWZ7U4TUBV')
})

test('W7: without the operation that created it there is no account', async () => {
  const call = vi.fn(async () => ({ records: [] }))
  vi.spyOn(Horizon.Server.prototype, 'transactions').mockReturnValue({ forAccount: () => ({ order: () => ({ limit: () => ({ call }) }) }) } as never)
  expect(await birthOf(creator, credential)).toBeUndefined()
  expect(call).toHaveBeenCalledOnce()
})

/** A purchase of the demo with that person in the last spot, unless it says otherwise. */
const purchase = (id: number, buyer: string, supplier = 'demo', seat = 2) =>
  [['Campaign', id], { supplier, shared: [{ seats: [0, 1, 2].map((n) => ({ buyer: n === seat ? buyer : 'other' })) }] }]

test('W7: it finds the newest purchase of that person, only in the spot this page can draw', async () => {
  vi.mocked(written).mockResolvedValue(9)
  vi.mocked(records).mockResolvedValue([purchase(3, 'me'), purchase(5, 'me'), purchase(8, 'someone'), purchase(7, 'me', 'another shop'), purchase(6, 'me', 'demo', 1)] as never)
  expect(await findPurchase('me')).toBe(5)
  expect(await findPurchase('nobody')).toBeUndefined()
})

test('W13: whoever expects it among the last ones can ask for fewer at a time', async () => {
  vi.mocked(written).mockResolvedValue(9)
  vi.mocked(records).mockClear()
  vi.mocked(records).mockResolvedValueOnce([]).mockResolvedValueOnce([purchase(5, 'me'), purchase(6, 'someone')] as never)
  expect(await newestPurchase(({ supplier }) => supplier === 'demo', 3)).toBe(6)
  expect(vi.mocked(records).mock.calls.map(([, keys]) => keys.length)).toEqual([3, 3])
})

test('W7: it asks from the newest to the first, 200 at a time, and stops when it finds one', async () => {
  const asked: number[][] = []
  const has = (...mine: number[]) => {
    asked.length = 0
    vi.mocked(records).mockImplementation(async (_, keys: xdr.ScVal[]) => {
      const ids = keys.map((key) => (scValToNative(key) as [string, number])[1])
      asked.push([ids[0]!, ids.at(-1)!])
      return ids.filter((id) => mine.includes(id)).map((id) => purchase(id, 'me')) as never
    })
  }
  vi.mocked(written).mockResolvedValue(450)
  has(30, 120)
  expect(await findPurchase('me')).toBe(120)
  expect(asked).toEqual([[449, 250], [249, 50]])
  has()
  expect(await findPurchase('me')).toBeUndefined()
  expect(asked).toEqual([[449, 250], [249, 50], [49, 0]])
  vi.mocked(written).mockResolvedValue(undefined)
  has()
  expect(await findPurchase('me')).toBeUndefined()
  expect(asked).toEqual([])
})
