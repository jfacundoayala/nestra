import { Keypair, StrKey } from '@stellar/stellar-sdk'
import { x402Client, type SpendControls } from '@x402/core/client'
import { decodePaymentRequiredHeader, encodePaymentSignatureHeader } from '@x402/core/http'
import { beforeEach, expect, test, vi } from 'vitest'

/**
 * The door for agents when something fails halfway. The network and the x402
 * library are played by `chain`; the real ones are in e2e/agent.spec.ts.
 */
const MAILBOX = StrKey.encodeContract(new Uint8Array(32).fill(7) as Buffer)
const OTHER = StrKey.encodeContract(new Uint8Array(32).fill(9) as Buffer)
const REFUND = Keypair.random().publicKey()
const LINK = `https://nestra.test/api/agents/order?purchase=5&refund=${REFUND}`

const chain = vi.hoisted(() => ({
  /** Calls that fail, once each: 'get_order', 'enter'… */
  down: [] as string[], sent: [] as string[], prepared: 0, saved: undefined as unknown,
  isIn: false, taken: false, paid: 200_000_000n, owner: '', mailbox: 0n, status: 'Open', returned: 0n, ready: 0n,
  /** Someone else takes the spot while this agent pays. */
  late: false,
  shop: 'demo',
  /** Preparing a purchase waits for this. */
  slow: undefined as Promise<void> | undefined,
  /** The payment library asks the network and nobody answers. */
  silent: '' as '' | 'verify' | 'settle',
  /** Runs while the payment is being checked: what another request does in the meantime. */
  meanwhile: undefined as (() => void) | undefined,
  /** The payment becomes the order right after the first look. */
  enters: false,
  /** The refund address stopped taking USDC. */
  stuck: false,
  valid: true, settle: { success: true, transaction: 'paid-tx' } as { success: boolean; transaction: string; errorReason?: string },
  after: [] as Promise<unknown>[],
  /** What the contract would give back now. */
  back: 0n,
  /** USDC the server sent on: from, to and amount. */
  transfers: [] as unknown[][],
}))
const fails = vi.hoisted(() => (method: string) => {
  const at = chain.down.indexOf(method)
  if (at < 0) return
  chain.down.splice(at, 1)
  throw new Error('the network did not answer')
})

vi.mock('@vercel/functions', () => ({
  waitUntil: (work: Promise<unknown>) => chain.after.push(work),
  getCache: () => ({ get: async () => chain.saved ?? null, set: async (_: string, value: unknown) => { chain.saved = value } }),
}))
vi.mock('@x402/stellar', () => ({ createEd25519Signer: () => ({}) }))
vi.mock('@x402/stellar/exact/facilitator', () => ({
  ExactStellarScheme: class {
    verify = async () => {
      if (chain.silent === 'verify') await new Promise(() => {})
      chain.meanwhile?.()
      return chain.valid ? { isValid: true } : { isValid: false, invalidReason: 'worthless' }
    }
    settle = async () => {
      if (chain.silent === 'settle') await new Promise(() => {})
      chain.sent.push('settle')
      if (chain.settle.success) chain.mailbox = 200_000_000n
      if (chain.late) chain.taken = true
      return { network: 'stellar:testnet', ...chain.settle }
    }
  },
}))
vi.mock('../src/stellar/contract', async (original) => ({ ...await original<object>(), orderArg: () => 'order' }))
vi.mock('../src/stellar/visit', () => ({
  prepare: async () => { chain.prepared++; await chain.slow; return 5 },
  finish: async () => { chain.sent.push('finish') },
}))
vi.mock('../src/stellar/client', () => {
  class NoAnswer extends Error {}
  const same = (value: unknown) => value
  return {
    NoAnswer, address: same, u32: same, i128: same, fund: async () => {}, server: { httpClient: { interceptors: { request: { use: () => 0 } } } },
    // Circle's test USDC, the asset the live site asks for: the official client knows it as a dollar.
    net: { gate: 'gate', nestra: 'nestra', demo: 'demo', usdc: 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA', usdcIssuer: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5', rpc: '', friendbot: 'https://friendbot.test', explorer: '' },
    read: async (_: string, { method }: { method: string }) => {
      fails(method)
      if (method === 'address_of') return MAILBOX
      if (method === 'authorized') return true
      if (method === 'claim') {
        if (chain.status === 'Open' || !chain.back) throw new NoAnswer()
        return chain.back
      }
      if (method === 'balance') {
        const had = chain.mailbox
        if (chain.enters) Object.assign(chain, { enters: false, isIn: true, taken: true })
        return had
      }
      if (method === 'get_order') return { purchase: 5, shared: 0, seat: 2, limit: chain.paid, owner: chain.owner || REFUND, refund: chain.owner || REFUND }
      const seat = { buyer: chain.isIn ? MAILBOX : chain.taken ? OTHER : null, limit: chain.paid, returned: chain.returned, state: 0 }
      return { supplier: chain.shop, status: [chain.status], stock: 5, deadline: 9_999_999_999n, review_until: chain.ready, orders: [], shared: [{ seats: [seat, seat, seat] }] }
    },
    send: async (_: unknown, { method, args }: { method: string; args: unknown[] }) => {
      fails(method)
      chain.sent.push(method)
      if (method === 'transfer') chain.transfers.push(args)
      if (method === 'enter') {
        const enough = chain.mailbox >= 200_000_000n && !chain.taken
        if (!chain.stuck) chain.mailbox = 0n
        if (enough) chain.isIn = chain.taken = true
        return { hash: 'enter-tx', value: enough }
      }
      if (method === 'settle') [chain.status, chain.back] = ['Settled', 53_152_000n]
      if (method === 'collect') {
        chain.returned += chain.back
        chain.mailbox += chain.back
        chain.back = 0n
        const value = chain.stuck ? 0n : chain.mailbox
        chain.mailbox -= value
        return { hash: 'collect-tx', value }
      }
      if (method === 'ready') chain.ready = 1n
      return { hash: `${method}-tx`, value: 53_152_000n }
    },
  }
})

const { handle } = await import('./agents')
let signed = 0
/** The official client signs a new payment each time. Only a request that is sent again carries the same one. */
const newPayment = () => encodePaymentSignatureHeader({ x402Version: 2, payload: { signed: ++signed }, accepted: {} } as never)
const get = async (paying: boolean | string = false, url = LINK) => {
  const answer = await handle(new Request(url, { headers: paying ? { 'PAYMENT-SIGNATURE': paying === true ? newPayment() : paying } : {} }))
  return { status: answer.status, headers: answer.headers, body: await answer.json() as Record<string, string> }
}
const later = () => Promise.all(chain.after)

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
  Object.assign(chain, { meanwhile: undefined, enters: false, stuck: false, slow: undefined, down: [], sent: [], isIn: false, taken: false, paid: 200_000_000n, owner: '', late: false, shop: 'demo', mailbox: 0n, status: 'Open', returned: 0n, ready: 0n, silent: '', valid: true, settle: { success: true, transaction: 'paid-tx' }, after: [], back: 0n, transfers: [] })
})

test('an agent pays, is in, gets the change, and the shop has it ready', async () => {
  expect((await get()).status).toBe(402)
  const { status, body } = await get(true)
  expect([status, body.change, body.payment]).toEqual([200, '5.32 USDC', 'paid-tx'])
  await later()
  expect(chain.sent).toEqual(['settle', 'enter', 'settle', 'collect', 'ready', 'finish'])
})

test('a network that fails is never read as "nothing was charged"', async () => {
  await get(true)
  for (const method of ['get_order', 'get']) {
    chain.down = [method]
    const { status, body } = await get()
    expect(JSON.stringify(body), method).not.toMatch(/Nothing was charged|already sent/)
    expect([status, body.change ?? 'not sent yet'].join(), method).toMatch(/503|not sent yet/)
  }
})

test('if the last step fails after paying, opening the link again finishes it without paying twice', async () => {
  chain.down = ['enter']
  expect((await get(true)).status).toBe(202)
  expect((await get()).status).toBe(200)
  expect(chain.sent.filter((step) => step === 'settle')).toHaveLength(2) // one payment, and the purchase that closes
})

test('a payment that was sent and is not confirmed yet is told, with its transaction', async () => {
  chain.settle = { success: false, transaction: 'slow-tx', errorReason: 'late' }
  const { status, body, headers } = await get(true)
  expect([status, body.payment]).toEqual([202, 'slow-tx'])
  expect(headers.get('PAYMENT-RESPONSE')).toBeTruthy()
})

test('a payment whose sending got no answer may have arrived, so nobody is asked to pay again', async () => {
  chain.settle = { success: false, transaction: '', errorReason: 'unexpected_settle_error' }
  const lost = await get(true)
  expect([lost.status, lost.body.payment, lost.headers.get('PAYMENT-REQUIRED')]).toEqual([202, undefined, null])
  // The network said no: nothing arrived, and the price is told again.
  chain.settle.errorReason = 'settle_exact_stellar_transaction_submission_failed'
  const refused = await get(true)
  expect(refused.status).toBe(402)
  expect(refused.headers.get('PAYMENT-REQUIRED')).toBeTruthy()
})

test('the same payment sent twice is never answered with the price again', async () => {
  // The first one took the spot while this one was being checked, and its signature is worth nothing now.
  Object.assign(chain, { valid: false, meanwhile: () => { chain.isIn = chain.taken = true } })
  const again = await get(true)
  expect([again.status, again.headers.get('PAYMENT-REQUIRED'), again.body.error]).toEqual([202, null, expect.stringContaining('you will not pay twice')])
  // It arrived and nobody used it yet.
  Object.assign(chain, { isIn: false, taken: false, meanwhile: () => { chain.mailbox = 200_000_000n } })
  expect((await get(true)).status).toBe(202)
})

test('a payment that may still be arriving is not asked for again by the same server', async () => {
  const payment = newPayment()
  chain.settle = { success: false, transaction: '', errorReason: 'unexpected_settle_error' }
  expect((await get(payment)).status).toBe(202)
  chain.settle.errorReason = 'settle_exact_stellar_transaction_submission_failed'
  expect([(await get(payment)).status, (await get(true)).status]).toEqual([202, 402])
})

test('whoever looks while the payment becomes the order gets the receipt and not "the spot is gone"', async () => {
  chain.enters = true
  const { status, body } = await get()
  expect([status, body.ordered]).toEqual([200, true])
})

test('the change is told as it moved: once, and never as sent while it waits', async () => {
  Object.assign(chain, { isIn: true, taken: true })
  const both = await Promise.all([get(), get()])
  expect(both.map(({ body }) => body.change).sort()).toEqual(['5.32 USDC', 'already sent to your refund address'])
  Object.assign(chain, { stuck: true, back: 146_848_000n })
  expect((await get()).body.change).toMatch(/^waiting in your order/)
  expect((await get()).body.change).toMatch(/^waiting in your order/)
  chain.stuck = false
  expect((await get()).body.change).toMatch(/14\.68 USDC|already sent/)
  expect(chain.mailbox).toBe(0n)
})

test('a payment library that never answers is not waited for, and does not hold the line of the others', async () => {
  vi.useFakeTimers()
  try {
    chain.silent = 'verify'
    const unchecked = get(true)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(await unchecked).toMatchObject({ status: 402, body: { error: 'That payment could not be checked. This request did not charge you anything. If you had already paid, open this same link again: you will not pay twice.' } })

    chain.silent = 'settle'
    const unsure = get(true)
    await vi.advanceTimersByTimeAsync(1_000)
    chain.silent = ''
    const next = get(true)
    await vi.advanceTimersByTimeAsync(100_000)
    // It may have been sent, so this one is never told that nothing was charged.
    expect(await unsure).toMatchObject({ status: 202, body: { error: expect.stringContaining('Open this same link again') } })
    expect((await next).status).toBe(200)
  } finally {
    vi.useRealTimers()
  }
})

test.each(['', '0x5', '5e0', ' 5', '-5', '5.0', '4294967296', 'NaN'])('the purchase is only digits, and "%s" is not one', async (purchase) => {
  const { status, body } = await get(true, `https://nestra.test/api/agents/order?purchase=${encodeURIComponent(purchase)}&refund=${REFUND}`)
  expect([status, body.error, chain.sent]).toEqual([400, 'purchase: a number from /api/agents', []])
})

test('a receipt opened twice at once gets the order ready once', async () => {
  Object.assign(chain, { isIn: true, taken: true, status: 'Settled' })
  await Promise.all([get(), get()])
  await Promise.all(chain.after)
  expect(chain.sent.filter((step) => step === 'ready')).toHaveLength(1)
  expect(chain.sent.filter((step) => step === 'finish')).toHaveLength(1)
})

test('G12: the receipt of an order made with a limit never asks for money, whatever the agent paid in', async () => {
  // Not in yet: no price and no x402 door.
  const early = await get(true, `${LINK}&receipt=1`)
  expect([early.status, early.headers.get('PAYMENT-REQUIRED'), chain.sent]).toEqual([404, null, []])
  Object.assign(chain, { isIn: true, taken: true, paid: 300_000_000n })
  const { status, body } = await get(false, `${LINK}&receipt=1`)
  expect([status, body.mostYouCanPay, body.change]).toEqual([200, '30.00 USDC', '5.32 USDC'])
})

test('the order of another person is not shown as yours', async () => {
  Object.assign(chain, { isIn: true, taken: true, owner: OTHER })
  expect((await get(false, `${LINK}&receipt=1`)).status).toBe(404)
  expect((await get(true)).status).toBe(410)
})

test('only the purchases of our own shop are sold here', async () => {
  chain.shop = 'someone else'
  expect((await get(true)).status).toBe(410)
  expect(chain.sent).toEqual([])
})

test('G4: a short payment goes back, the answer says so, and the order can still be paid', async () => {
  chain.mailbox = 100_000_000n
  const { status, body } = await get()
  expect([status, body.error]).toEqual([402, expect.stringContaining('An earlier payment was smaller than the deposit, and it was returned')])
  expect(chain.mailbox).toBe(0n)
  // A stranger sends a crumb to get in the way, and the agent pays all the same.
  chain.mailbox = 1n
  expect((await get(true)).status).toBe(200)
})

test('an order that came undone after the change gets the rest too', async () => {
  await get(true)
  expect((await get()).body.change).toBe('already sent to your refund address')
  chain.back = 146_848_000n
  expect((await get()).body.change).toBe('14.68 USDC')
})

test('somebody who asks without end is told to wait, and the others are not', async () => {
  const from = (who: string) => handle(new Request('https://nestra.test/api/agents/nothing', { headers: { 'x-real-ip': who } }))
  const answers = await Promise.all(Array.from({ length: 121 }, () => from('1.1.1.1')))
  expect(answers.filter(({ status }) => status === 429)).toHaveLength(1)
  expect(answers.at(-1)!.headers.get('retry-after')).toBe('60')
  // It may have paid before, so it is not told that nothing was ever charged.
  expect((await answers.at(-1)!.json()).error).toContain('If you had already paid, open the same link')
  expect((await from('2.2.2.2')).status).toBe(404)
})

test('G4: if someone takes the spot while the agent pays, the money goes back and the answer says so', async () => {
  chain.late = true
  const { status, body } = await get(true)
  expect([status, body.payment, body.refundTransaction]).toEqual([409, 'paid-tx', 'enter-tx'])
  expect(chain.mailbox).toBe(0n)
})

test('the shop is asked again until it has the goods ready', async () => {
  vi.spyOn(globalThis, 'setTimeout').mockImplementation(((go: () => void) => go()) as never) // no waiting between tries
  chain.down = ['ready']
  await get(true)
  await later()
  expect(chain.ready).toBe(1n)
  // Three failures in a row: opening the order later tries once more.
  Object.assign(chain, { ready: 0n, down: ['ready', 'ready', 'ready'] })
  await get()
  await later()
  expect(chain.ready).toBe(0n)
  await get()
  await later()
  expect(chain.ready).toBe(1n)
})

test('a payment that is worth nothing is refused before it stands in line', async () => {
  chain.valid = false
  const { status, body } = await get(true)
  expect([status, body.error]).toEqual([402, 'worthless. This request did not charge you anything. If you had already paid, open this same link again: you will not pay twice.'])
  expect(chain.sent).toEqual([])
})

test('a server that has just started shows the purchase another one prepared', async () => {
  await get(false, 'https://nestra.test/api/agents')
  const before = chain.prepared
  vi.resetModules()
  const { handle: fresh } = await import('./agents')
  expect(((await (await fresh(new Request('https://nestra.test/api/agents'))).json()) as { spots: { purchase: number }[] }).spots[0]!.purchase).toBe(5)
  expect(chain.prepared).toBe(before)
})

/** A server that has just started, with no purchase that another one prepared. */
async function listOnNewServer() {
  chain.saved = undefined
  vi.resetModules()
  const { handle: fresh } = await import('./agents')
  const answer = await fresh(new Request('https://nestra.test/api/agents'))
  return { status: answer.status, ...(await answer.json() as { spots: { purchase: number }[] }) }
}

test('the USDC the demo gives the server goes back to the demo', async () => {
  await listOnNewServer()
  expect(chain.transfers).toEqual([[expect.stringMatching(/^G/), 'demo', 200_000_000n]])
})

test('ten that ask while a purchase is being prepared get that one', async () => {
  chain.saved = undefined
  vi.resetModules()
  const { handle: fresh } = await import('./agents')
  const before = chain.prepared
  let ready = () => {}
  chain.slow = new Promise((done) => { ready = done })
  const asked = Array.from({ length: 10 }, () => fresh(new Request('https://nestra.test/api/agents')))
  await vi.waitFor(() => expect(chain.prepared).toBe(before + 1))
  ready()
  for (const answer of await Promise.all(asked)) expect((await answer.json() as { spots: { purchase: number }[] }).spots[0]!.purchase).toBe(5)
  expect(chain.prepared).toBe(before + 1)
  const lines = vi.mocked(console.log).mock.calls.map(([line]) => JSON.parse(line as string) as Record<string, unknown>)
  expect(lines).toHaveLength(10)
  expect(lines.filter(({ joined }) => !joined)).toHaveLength(1)
  expect(lines.filter(({ cold_start }) => cold_start)).toHaveLength(1)
  expect(chain.transfers).toHaveLength(1)
})

test('a purchase that could not be prepared is tried again by the next one who asks', async () => {
  chain.saved = undefined
  vi.resetModules()
  const { handle: fresh } = await import('./agents')
  chain.slow = Promise.reject(new Error('the network did not answer'))
  expect((await fresh(new Request('https://nestra.test/api/agents'))).status).toBe(503)
  chain.slow = undefined
  expect((await fresh(new Request('https://nestra.test/api/agents'))).status).toBe(200)
})

test('each question to the list leaves one line with its times, and nothing of who asked', async () => {
  chain.saved = undefined
  vi.resetModules()
  const { handle: fresh } = await import('./agents')
  const ask = () => fresh(new Request('https://nestra.test/api/agents?refund=GSOMEBODY', { headers: { 'x-vercel-id': 'gru1::abc', 'x-real-ip': '203.0.113.9', 'PAYMENT-SIGNATURE': 'signed' } }))
  await ask()
  await ask()
  const lines = vi.mocked(console.log).mock.calls.map(([line]) => line as string)
  const [first, second] = lines.map((line) => JSON.parse(line) as Record<string, unknown>)
  expect(Object.keys(first!)).toEqual(['route', 'request_id', 'status', 'cold_start', 'cache_hit', 'joined', 'is_free_ms', 'cache_read_ms', 'prepare_ms', 'rpc_count', 'total_ms'])
  expect(first).toMatchObject({ request_id: 'gru1::abc', status: 200, cold_start: true, cache_hit: false })
  expect(second).toMatchObject({ cold_start: false, cache_hit: true, prepare_ms: 0 })
  expect(lines.join()).not.toMatch(/GSOMEBODY|203\.0|signed/)
})

test('the purchase is sold even if that USDC cannot go back', async () => {
  chain.down = ['transfer']
  const { status, spots } = await listOnNewServer()
  expect([status, spots[0]!.purchase, chain.down, chain.transfers]).toEqual([200, 5, [], []])
  expect(console.error).toHaveBeenCalled()
})

test('an agent in a web page may send its payment, and only GET is answered', async () => {
  const asked = await handle(new Request(LINK, { method: 'OPTIONS' }))
  expect([asked.status, asked.headers.get('access-control-allow-headers')]).toEqual([204, 'PAYMENT-SIGNATURE'])
  expect((await handle(new Request(LINK, { method: 'POST' }))).status).toBe(405)
  expect((await handle(new Request('https://nestra.test/api/agents', { method: 'HEAD' }))).status).toBe(200)
})

/**
 * The spend limits of the official client, the real ones, against the 402 this
 * server sends. Only the signing is left out: it needs the network.
 */
async function officialClient(spendControls?: SpendControls) {
  const { findDefaultAsset, USDC_TESTNET_ADDRESS } = await vi.importActual<typeof import('@x402/stellar')>('@x402/stellar')
  const { headers } = await get()
  const required = decodePaymentRequiredHeader(headers.get('PAYMENT-REQUIRED')!)
  expect(required.accepts[0]!.asset).toBe(USDC_TESTNET_ADDRESS)
  const signed: string[] = []
  const scheme = { scheme: 'exact', findDefaultAsset, createPaymentPayload: async (x402Version: number, { amount }: { amount: string }) => { signed.push(amount); return { x402Version, payload: {} } } }
  const pay = () => x402Client.fromConfig({ schemes: [{ network: 'stellar:testnet', client: scheme }], spendControls }).createPaymentPayload(required)
  return { pay, signed }
}

test('the official x402 client refuses the deposit as it comes, and the list says so and gives the setting that lets it pay', async () => {
  const asIs = await officialClient()
  await expect(asIs.pay()).rejects.toThrow('rejected by spendControls.maxAmountPerPayment ($1')
  expect(asIs.signed).toEqual([])

  const list = await (await handle(new Request('https://nestra.test/api/agents'))).json() as { howToPay: string; spendControls: SpendControls; beforeYouPay: string[] }
  expect(list.howToPay).not.toContain('any client')
  expect(list.howToPay).toContain('any x402 v2 client that supports scheme "exact" on stellar:testnet')
  expect(list.howToPay).toMatch(/20\.00 USDC, above the default limit of 1 dollar.*"spendControls"/)
  const allowed = await officialClient(list.spendControls)
  expect((await allowed.pay()).accepted).toMatchObject({ scheme: 'exact', network: 'stellar:testnet', amount: '200000000' })
  expect(allowed.signed).toEqual(['200000000'])
  // The same in dollars, as the guide for the judges writes it. One dollar less is not enough.
  await expect((await officialClient({ maxAmountPerPayment: '$20' })).pay()).resolves.toBeTruthy()
  await expect((await officialClient({ maxAmountPerPayment: '$19' })).pay()).rejects.toThrow('spendControls.maxAmountPerPayment ($19')
})

test('the setting the list gives allows this deposit and nothing more', async () => {
  const { spendControls } = await (await handle(new Request('https://nestra.test/api/agents'))).json() as { spendControls: SpendControls }
  const { pay, signed } = await officialClient(spendControls)
  const required = decodePaymentRequiredHeader((await get()).headers.get('PAYMENT-REQUIRED')!)
  const client = (asset: string, amount: string) => x402Client.fromConfig({ schemes: [{ network: 'stellar:testnet', client: { scheme: 'exact', createPaymentPayload: async (x402Version: number) => ({ x402Version, payload: {} }) } }], spendControls })
    .createPaymentPayload({ ...required, accepts: [{ ...required.accepts[0]!, asset, amount }] })
  await expect(client(required.accepts[0]!.asset, '200000001')).rejects.toThrow('spendControls.allowedAssets maxAmountPerPayment')
  await expect(client(OTHER, '1')).rejects.toThrow('only default assets or entries in spendControls.allowedAssets')
  await pay()
  expect(signed).toEqual(['200000000'])
})

test('the list says what an agent needs before it can pay, and the 402 says why a client may refuse', async () => {
  const { beforeYouPay } = await (await handle(new Request('https://nestra.test/api/agents'))).json() as { beforeYouPay: string[] }
  expect(beforeYouPay).toEqual([
    expect.stringContaining('https://friendbot.test?addr='),
    expect.stringContaining('trustline to USDC (classic asset USDC:GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5)'),
    expect.stringMatching(/20\.00 USDC of test USDC: https:\/\/faucet\.circle\.com/),
  ])
  const { status, body } = await get()
  expect([status, body.error]).toEqual([402, 'Payment required, with x402 v2: the payment goes in the header PAYMENT-SIGNATURE, not in X-PAYMENT. The deposit is 20.00 USDC, above the default limit of 1 dollar per payment of the official x402 client: see howToPay at https://nestra.test/api/agents'])
})
