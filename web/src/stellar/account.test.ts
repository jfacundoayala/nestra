import { contract, Keypair } from '@stellar/stellar-sdk'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** From the tap to the fingerprint. The library and the network are small ones here, and the real ones are in e2e/chain.spec.ts (A16 and W3). */
const world = vi.hoisted(() => ({
  /** What happened, in order. */
  list: [] as string[],
  /** What the library does with what we give it to sign. */
  sign: async (_ask: () => Promise<unknown>) => {},
  create: async (_ask: () => Promise<unknown>): Promise<object> => ({}),
  born: [] as unknown[],
  approve: async () => {},
}))
vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: async () => { world.list.push('fingerprint'); await world.approve(); return 'approved' },
  startRegistration: async () => { world.list.push('new fingerprint'); return { id: 'c' } },
}))
vi.mock('smart-account-kit', () => ({
  IndexedDBStorage: class { save = async () => {} },
  SmartAccountKit: class {
    contractId?: string
    constructor(readonly options: { webAuthn: { startAuthentication: (options: object) => Promise<unknown>; startRegistration: (options: object) => Promise<unknown> } }) {}
    connectWallet = async ({ contractId }: { contractId: string }) => { this.contractId = contractId }
    sign = () => world.sign(() => this.options.webAuthn.startAuthentication({}))
    createWallet = () => world.create(() => this.options.webAuthn.startRegistration({ optionsJSON: { user: {} } }))
  },
}))
vi.mock('./client', () => {
  class NoAnswer extends Error { override name = 'NoAnswer' }
  return { net: {}, server: 'our server', NoAnswer, send: async (_: unknown, call: { method: string }, extra: unknown) => { world.list.push(`send ${call.method} ${JSON.stringify(extra)}`); return { hash: 'hash' } } }
})
vi.mock('./guard', () => ({ assertIsWhatWasTapped: (auth: unknown[], tapped: { call: { method: string } }) => { world.list.push(`guard ${tapped.call.method} ${JSON.stringify(auth)}`); if (auth[0] === 'another') throw Object.assign(new Error('no'), { name: 'NotWhatWasTapped' }) } }))
vi.mock('./find', () => ({ addressFor: () => 'CNEW', birthOf: async () => { const one = world.born.shift(); if (one instanceof Error) throw one; return one }, creatorIn: () => undefined, markOf: () => 'mark' }))
const { createAccount, sendAs } = await import('./account')

const payer = Keypair.random().secret()
const call = { contract: 'C', method: 'take', args: [] }
const account = { address: 'CME', credential: 'c' }
const said: string[] = []
const say = (what: string) => { said.push(what) }
const take = () => sendAs(account, payer, call, { doing: 'doingDeposit', say }).catch((error: Error) => `${error.name} ${error.message}`)

/** What the network says that has to be signed for the call. */
let asked: string[]
beforeEach(() => {
  vi.useFakeTimers()
  asked = ['mine']
  said.length = 0
  Object.assign(world, { list: [], born: [], approve: async () => {}, sign: async (ask: () => Promise<unknown>) => { await ask(); asked[0] += ' signed' } })
  vi.spyOn(contract.AssembledTransaction, 'build').mockImplementation(async ({ server }) => {
    world.list.push(`ask ${server}`)
    return { simulationData: {}, built: { operations: [{ auth: asked }] } } as never
  })
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

test('what goes to the fingerprint is what was looked at just before, and what is sent is what came out of it', async () => {
  expect(await take()).toBe('hash')
  expect(world.list).toEqual(['ask our server', 'guard take ["mine"]', 'fingerprint', 'send take {"approved":["mine signed"]}'])
  expect(said).toEqual(['doingCheck', 'doingApprove', 'doingDeposit'])
})

test('when it is not what they tapped, nobody is asked for a fingerprint and nothing is sent', async () => {
  asked = ['another']
  expect(await take()).toBe('NotWhatWasTapped no')
  expect(world.list).toEqual(['ask our server', 'guard take ["another"]'])
})

test('the person takes the time they need to approve, and the network does not', async () => {
  world.approve = () => new Promise((done) => setTimeout(done, 300_000))
  const slow = take()
  await vi.advanceTimersByTimeAsync(300_000)
  expect(await slow).toBe('hash')

  // The library asks the network something before the fingerprint, and nobody answers.
  world.list = []
  asked = ['mine']
  let answer = () => {}
  world.sign = async (ask) => { await new Promise<void>((done) => { answer = done }); await ask() }
  const silent = take()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(await silent).toBe('Error the network does not answer')
  // The answer comes when the person already read that it failed: no window opens on its own.
  answer()
  await vi.advanceTimersByTimeAsync(1000)
  expect(world.list).toEqual(['ask our server', 'guard take ["mine"]'])
})

test('an account that was sent and got no answer is looked for, and the person approves once', async () => {
  world.create = async (ask) => { await ask(); return { contractId: 'CNEW', credentialId: 'c', submitResult: { success: false, error: 'Transaction confirmation timed out' } } }
  world.born = [undefined, new Error('429'), { publicKey: 'k' }]
  const made = createAccount(payer, say)
  await vi.advanceTimersByTimeAsync(5000)
  expect(await made).toEqual({ address: 'CNEW', credential: 'c' })
  expect([world.list, said]).toEqual([['new fingerprint'], ['doingApprove', 'doingAccount']])
  // One that never appears is a failure, and it says so in less than a minute.
  world.born = []
  const never = createAccount(payer, say).catch((error: unknown) => error)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(await never).toBe('Transaction confirmation timed out')
})

test('an account whose answer never comes is looked for too, and a silent network does not keep anybody waiting for minutes', async () => {
  // What a phone does when it changes from one network to another: the question stays open for ever.
  const never = () => new Promise<never>(() => {})
  world.create = async (ask) => { await ask(); return never() }
  world.born = [{ publicKey: 'k' }]
  const made = createAccount(payer, say)
  await vi.advanceTimersByTimeAsync(61_000)
  expect([await made, world.list]).toEqual([{ address: 'CNEW', credential: 'c' }, ['new fingerprint']])

  // Nobody tells whether it was born either.
  world.born = Array.from({ length: 20 }, never)
  const silent = createAccount(payer, say).catch((error: Error) => error.message)
  await vi.advanceTimersByTimeAsync(130_000)
  expect(await Promise.race([silent, 'still waiting'])).toBe('the network does not answer')
})

test('an account that was not sent is a failure at once', async () => {
  world.create = async (ask) => { await ask(); throw new Error('the network refused the question') }
  const from = Date.now()
  expect(await createAccount(payer, say).catch((error: Error) => error.message)).toBe('the network refused the question')
  expect(Date.now() - from).toBe(0)
})
