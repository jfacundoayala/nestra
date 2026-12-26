import { beforeEach, expect, test, vi } from 'vitest'

const [NESTRA, DEMO] = ['CNESTRA', 'CDEMO']
vi.mock('./stellar/network', () => ({ network: { network: 'testnet', nestra: 'CNESTRA', demo: 'CDEMO' } }))

const KEY = 'nestra-pending'
const saved = new Map<string, string>()
const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) }
const [A, B] = ['aa'.repeat(32), 'bb'.repeat(32)]
const deposit = { contract: NESTRA, method: 'join', args: ['nobody else needs this'] }
const until = () => Date.now() + 60_000
const unsure = () => Object.assign(new Error('no answer'), { name: 'Unsure' })
const inBrowser = () => JSON.parse(saved.get(KEY) ?? '[]') as Record<string, unknown>[]
/** What another tab does to this one when it writes. */
let hears: (event: { key: string | null }) => void = () => {}
Object.assign(globalThis, { window: globalThis, addEventListener: (_: string, hear: typeof hears) => { hears = hear } })
/** The page, opened again. */
const page = async () => { vi.resetModules(); return import('./pending') }

beforeEach(() => {
  saved.clear()
  vi.useRealTimers()
  Object.assign(globalThis, { localStorage: storage })
})

test('a step is written before it leaves, and only with what Stellar makes public', async () => {
  const { noting } = await page()
  await noting(async (note) => {
    note(deposit, 'deposited', 7, 'GEMILY')({ hash: A, until: until() })
    expect(inBrowser()).toHaveLength(1)
    expect(Object.keys(inBrowser()[0]!).sort()).toEqual(['buyer', 'contract', 'createdAt', 'expiresAt', 'hash', 'method', 'network', 'purchase', 'step'])
    expect(inBrowser()[0]).toMatchObject({ network: 'testnet', contract: NESTRA, method: 'join', purchase: 7, buyer: 'GEMILY', step: 'deposited', hash: A })
  })
  expect(inBrowser()).toEqual([]) // its answer came
})

test('without an answer it stays, also in the page opened again, until somebody knows how it ended', async () => {
  const { noting } = await page()
  await expect(noting(async (note) => { note(deposit, 'deposited', 7)({ hash: A, until: until() }); throw unsure() })).rejects.toThrow('no answer')
  const again = await page()
  expect(again.pendingIn(7).map(({ hash }) => hash)).toEqual([A])
  expect(again.pendingIn(8)).toEqual([])
  expect(again.pendingIn(undefined)).toEqual([])
  // The network does not answer either: nobody may take that for a no.
  await expect(again.askPending(7, async () => { throw new Error('down') }, () => {})).rejects.toThrow('down')
  expect(again.pendingIn(7)).toHaveLength(1)
  const arrived = vi.fn()
  await again.askPending(7, async ({ hash }) => hash === A, arrived)
  expect(arrived).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ step: 'deposited', hash: A }))
  expect(inBrowser()).toEqual([])
})

test('one that never got in goes away without a proof', async () => {
  const { noting, askPending } = await page()
  await noting(async (note) => { note(deposit, 'deposited', 7)({ hash: A, until: until() }); throw unsure() }).catch(() => {})
  const arrived = vi.fn()
  await askPending(7, async () => false, arrived)
  expect(arrived).not.toHaveBeenCalled()
  expect(inBrowser()).toEqual([])
})

test('a clear no is not a doubt, and of two steps in a row only the last one can stay', async () => {
  const { noting } = await page()
  await noting(async (note) => { note(deposit, 'deposited', 7)({ hash: A, until: until() }); throw new Error('refused') }).catch(() => {})
  expect(inBrowser()).toEqual([])
  await noting(async (note) => {
    note(deposit, 'close', 7)({ hash: A, until: until() })
    note(deposit, 'back', 7)({ hash: B, until: until() })
    throw unsure()
  }).catch(() => {})
  expect(inBrowser().map(({ hash }) => hash)).toEqual([B])
})

test('what is from another network, from other contracts, broken or a week old is not asked for', async () => {
  const one = { network: 'testnet', contract: DEMO, method: 'join', purchase: 7, step: 'deposited', hash: A, expiresAt: until(), createdAt: Date.now() }
  const others = [{ ...one, network: 'public' }, { ...one, contract: 'COTHER' }, { ...one, expiresAt: Date.now() - 8 * 24 * 3600_000 }, { ...one, hash: 5 }, { ...one, buyer: 5 }, { ...one, purchase: 'x' }, null, 'x']
  saved.set(KEY, JSON.stringify([one, ...others]))
  expect((await page()).pendingIn(7)).toEqual([one])
  for (const broken of ['{', '{}', 'null']) {
    saved.set(KEY, broken)
    expect((await page()).pendingIn(7)).toEqual([])
  }
})

test('a browser that saves nothing remembers it while the page is open', async () => {
  const no = () => { throw new Error('denied') }
  Object.assign(globalThis, { localStorage: { getItem: no, setItem: no } })
  const { noting, pendingIn } = await page()
  await noting(async (note) => { note(deposit, 'deposited', 7)({ hash: A, until: until() }); throw unsure() }).catch(() => {})
  await noting(async (note) => { note(deposit, 'deposited', 7)({ hash: B, until: until() }); throw unsure() }).catch(() => {})
  expect(pendingIn(7).map(({ hash }) => hash)).toEqual([A, B])
})

test('what another tab writes does not erase what a full browser left only in this page', async () => {
  const other = { network: 'testnet', contract: DEMO, method: 'join', purchase: 9, step: 'deposited', hash: B, expiresAt: until(), createdAt: Date.now() }
  Object.assign(globalThis, { localStorage: { ...storage, setItem: (key: string, value: string) => { if (value.length > (saved.get(key) ?? '[]').length) throw new Error('full'); saved.set(key, value) } } })
  const { noting, pendingIn, askPending } = await page()
  await noting(async (note) => { note(deposit, 'deposited', 7)({ hash: A, until: until() }); throw unsure() }).catch(() => {})
  expect(inBrowser()).toEqual([])
  saved.set(KEY, JSON.stringify([other]))
  hears({ key: KEY })
  expect([pendingIn(7), pendingIn(9)].map((some) => some.map(({ hash }) => hash))).toEqual([[A], [B]])
  // Another tab knows how its own ended, and this page asks for the one that only it has.
  saved.set(KEY, '[]')
  hears({ key: null })
  expect(pendingIn(9)).toEqual([])
  await askPending(7, async () => true, () => {})
  expect(pendingIn(7)).toEqual([])
})

test('a step kept only in this page is forgotten there too once the browser takes it', async () => {
  let full = true
  Object.assign(globalThis, { localStorage: { ...storage, setItem: (key: string, value: string) => { if (full) throw new Error('full'); saved.set(key, value) } } })
  const { noting, pendingIn, askPending } = await page()
  await noting(async (note) => { note(deposit, 'deposited', 7)({ hash: A, until: until() }); throw unsure() }).catch(() => {})
  full = false
  await noting(async (note) => { note(deposit, 'deposited', 8)({ hash: B, until: until() }); throw unsure() }).catch(() => {})
  expect(inBrowser().map(({ hash }) => hash)).toEqual([A, B])
  // Another tab asks for the first one and writes that it ended.
  saved.set(KEY, JSON.stringify(inBrowser().filter(({ hash }) => hash !== A)))
  hears({ key: KEY })
  expect(pendingIn(7)).toEqual([])
  await askPending(8, async () => true, () => {})
  expect(inBrowser()).toEqual([])
})
