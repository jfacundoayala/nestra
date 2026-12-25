import { getCache, waitUntil } from '@vercel/functions'
import { Keypair, StrKey, type xdr } from '@stellar/stellar-sdk'
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from '@x402/core/http'
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types'
import { createEd25519Signer } from '@x402/stellar'
import { ExactStellarScheme } from '@x402/stellar/exact/facilitator'
import { EMILY, EMILY_DEAL, EMILY_DEPOSIT, PIECES } from '../src/purchase/demo'
import { show } from '../src/purchase/money'
import { address, fund, net, NoAnswer, read, send, u32, type Call } from '../src/stellar/client'
import { orderArg, type Campaign, type Order } from '../src/stellar/contract'
import { finish, prepare } from '../src/stellar/visit'
import { limit } from './limit'

/**
 * The door for AI agents: any of them can find the open spot and take it by
 * paying with x402. NESTRA has no agent of its own (docs/agents.md).
 *
 * This server decides nothing about the money. The payment goes to a mailbox
 * whose address comes from the order, and the contract checks what arrived. If
 * this server stopped halfway, anyone could finish the order by calling `enter`.
 */
const NETWORK = 'stellar:testnet'
/** Pays the network fees and nothing else. A new one each time, with test XLM. */
const secret = Keypair.random().secret()
const payer = Keypair.fromSecret(secret)
const signer = createEd25519Signer(secret, NETWORK)
const x402 = new ExactStellarScheme([signer], {
  rpcConfig: { url: net.rpc, horizonUrl: new URL(net.friendbot).hostname === 'localhost' ? 'http://localhost:8000' : undefined },
  // The first payment to a mailbox also pays for storing its balance.
  maxTransactionFeeStroops: 5_000_000,
  inclusionFeeStroops: 10_000,
})

const ask = <T>(contract: string, method: string, ...args: xdr.ScVal[]) => read<T>(payer.publicKey(), { contract, method, args })
/**
 * What to think when a contract says no. If it was the network that failed, we
 * know nothing: an agent that already paid must never read "nothing was charged".
 */
const refused = <T>(instead: T) => (error: unknown): T => {
  if (error instanceof NoAnswer) return instead
  throw error
}
const balance = (who: string) => ask<bigint>(net.usdc, 'balance', address(who))
/** An address that never held USDC cannot get any: its change would be stuck in the mailbox. */
const canReceive = (who: string) => ask<boolean>(net.usdc, 'authorized', address(who)).catch(refused(false))
const campaignOf = (purchase: number) => ask<Campaign>(net.nestra, 'get', u32(purchase)).catch(refused(undefined))
/** Nobody should pay for a spot without time left to get in. */
const MARGIN_SECS = 120
/** The same questions `take` asks. Only our own shop: anyone can publish in the contract. */
async function isFree(purchase: number) {
  const c = await campaignOf(purchase)
  if (!c || c.supplier !== net.demo || c.status[0] !== 'Open' || Number(c.deadline) < Date.now() / 1000 + MARGIN_SECS) return false
  const whole = c.shared.filter(({ seats }) => seats.length && seats.every((seat) => seat.buyer)).length
  const units = c.orders.reduce((sum, { qty }) => sum + qty, whole)
  return units < c.stock && c.shared[0]?.seats.length === 3 && !c.shared[0].seats[EMILY]!.buyer
}

// One step at a time: everything is signed by the same account.
let line: Promise<unknown> = Promise.resolve()
function inLine<T>(work: () => Promise<T>): Promise<T> {
  const mine = line.then(work)
  line = mine.catch(() => {})
  return mine
}

/** The purchase with an open spot that agents see. When it fills up, there is another. */
let open: number | undefined
/** The servers come and go. Each new one looks here before it prepares another purchase. */
const SHARED = `open-purchase-${net.nestra}`
async function openPurchase() {
  if (open !== undefined && (await isFree(open))) return open
  return inLine(async () => {
    open = (await getCache().get(SHARED).catch(() => undefined)) as number | undefined ?? open
    if (open === undefined || !(await isFree(open))) {
      open = await prepare({ nestra: net.nestra, demo: net.demo, secret, links: {} })
      await getCache().set(SHARED, open, { ttl: 20 * 86_400 }).catch(console.error)
    }
    return open
  })
}

/** Reading the list and the orders costs questions to the network, so nobody may ask without end. */
const mayAsk = limit(120, 1200, 60_000)

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'PAYMENT-REQUIRED, PAYMENT-RESPONSE', ...headers } })
const usdc = (value: bigint) => `${show(value, '.')} USDC`
/**
 * The official client refuses any payment above 1 dollar until its user raises
 * the limit, and the deposit is more. This is the smallest setting that lets it
 * through: this asset, on this network, up to the deposit and not a cent more.
 */
const spendControls = { allowedAssets: [{ network: NETWORK, asset: net.usdc, maxAmountPerPayment: String(EMILY_DEPOSIT) }] }
const ABOVE_DEFAULT = `The deposit is ${usdc(EMILY_DEPOSIT)}, above the default limit of 1 dollar per payment of the official x402 client`
const proof = (kind: 'tx' | 'contract', id: string) => (net.explorer ? `${net.explorer}/${kind}/${id}` : id)

async function listSpots(origin: string) {
  const purchase = await openPurchase()
  const { w, h } = PIECES[EMILY]!
  return json(200, {
    about: 'NESTRA. Buy just what you need at a better price, without wasting material. Several people share one sheet.',
    notice: 'Stellar testnet. Test USDC, not real money. People, shops and prices are made up.',
    spots: [{
      purchase,
      material: 'MDF 3 mm',
      piece: { widthMm: w, heightMm: h },
      youDeposit: usdc(EMILY_DEPOSIT),
      expectedCost: usdc(EMILY_DEAL.cost),
      included: 'cutting and service fee',
      whatIsNotSpent: 'goes back to your refund address',
      pickup: 'Taller Norte workshop, Resistencia, Argentina. Only the owner can confirm the pickup. The shop is paid then, or when the time to report a problem ends and the owner has said nothing.',
      order: `${origin}/api/agents/order?purchase=${purchase}&refund={your Stellar address}&owner={address of the person who picks it up, optional}`,
      withALimitFromYourPerson: {
        contract: net.permit,
        call: 'buy',
        args: { owner: '{address of your user}', purchase, shared: 0, seat: EMILY, limit: String(EMILY_DEPOSIT) },
        types: { owner: 'address', purchase: 'u32', shared: 'u32', seat: 'u32', limit: 'i128' },
        then: `${origin}/api/agents/order?purchase=${purchase}&owner={address of your user}&refund={address of your user}&receipt=1`,
      },
    }],
    howToPay: `With x402: GET the order link with any x402 v2 client that supports scheme "exact" on ${NETWORK}, for example @x402/fetch with @x402/stellar. You pay no network fee. ${ABOVE_DEFAULT}: ask your user first, then pass "spendControls" from this answer in the client config.`,
    spendControls,
    beforeYouPay: [
      `A Stellar testnet account with test XLM: ${net.friendbot}?addr={your G… address}`,
      `A trustline to USDC (classic asset USDC:${net.usdcIssuer}), on the paying account and, if it is another G… address, on the refund address.`,
      `At least ${usdc(EMILY_DEPOSIT)} of test USDC: https://faucet.circle.com (choose Stellar), or a path payment from test XLM.`,
    ],
    howToUseALimit: [
      `If your user gave you a spending limit at ${origin}/#/agent, you need no USDC, only a little test XLM for the network fee (${net.friendbot}?addr=your G… address).`,
      'Sign the contract call in withALimitFromYourPerson with the key they allowed and the arguments exactly as given.',
      'Then GET "then": it closes the purchase, sends the unspent money to your user and gives you the receipt. It never asks for money.',
      `Each order counts its whole deposit, ${usdc(EMILY_DEPOSIT)}, against the limit. Error 302 means that the deposit is more than what is left, and no money moved.`,
      'If you do not know whether the call went through, GET "then" before buying again.',
      'Every error, and how to see what is left: https://github.com/jfacundoayala/nestra/blob/main/docs/agents.md#with-a-limit',
    ],
  })
}

function readOrder(query: URLSearchParams): Order | string {
  const purchase = Number(query.get('purchase') ?? NaN)
  const refund = query.get('refund') ?? ''
  const owner = query.get('owner') || refund
  const valid = (who: string) => StrKey.isValidEd25519PublicKey(who) || StrKey.isValidContract(who)
  if (!Number.isInteger(purchase) || purchase < 0 || purchase > 0xffffffff) return 'purchase: a number from /api/agents'
  if (!valid(refund)) return 'refund: the Stellar address where unspent money goes back (G… or C…)'
  if (!valid(owner)) return 'owner: the Stellar address of the person who picks it up (G… or C…)'
  return { purchase, shared: 0, seat: EMILY, limit: EMILY_DEPOSIT, owner, refund }
}

/** A server that has just started has no XLM yet. */
const act = (call: Call) => inLine(async () => {
  await fund(payer.publicKey())
  return send(payer, call)
})
const enter = (order: Order) => act({ contract: net.gate, method: 'enter', args: [orderArg(order)] })

/**
 * The made-up shop has it ready and the other people pick theirs up. It happens
 * after we answer, and `waitUntil` keeps the server awake. Without this step the
 * owner could not confirm, so opening the order again also tries it again.
 */
const getReady = (purchase: number) => waitUntil(inLine(async () => {
  let ours = false
  for (let tries = 1; ; tries++) {
    try {
      await fund(payer.publicKey())
      if ((await campaignOf(purchase))?.review_until === 0n) {
        ours = true
        await send(payer, { contract: net.demo, method: 'ready', args: [u32(purchase)] })
      } else if (!ours) return // another visit to the same order did it while this one waited
      return await finish({ id: purchase, nestra: net.nestra, demo: net.demo, secret, links: {} })
    } catch (error) {
      if (tries === 3) throw error
      await new Promise((done) => setTimeout(done, 1000 * tries))
    }
  }
}).catch(console.error))

/** Closes the purchase, which is now full, and sends the change back. Anyone can do it, so it is safe to repeat. */
async function sendChange({ purchase }: Order, mailbox: string): Promise<Record<string, string>> {
  try {
    if ((await campaignOf(purchase))?.status[0] === 'Open') await act({ contract: net.nestra, method: 'settle', args: [u32(purchase)] })
    // The change and, if the purchase came undone, all the rest. The contract says no when it is nothing.
    const waiting = await ask<bigint>(net.nestra, 'claim', u32(purchase), address(mailbox)).catch(refused(0n))
    const sent = waiting > 0n && (await act({ contract: mailbox, method: 'collect', args: [] }))
    const now = (await campaignOf(purchase))!
    const { returned, limit } = now.shared[0]!.seats[EMILY]!
    if (now.review_until === 0n && returned < limit) getReady(purchase)
    return sent ? { change: usdc(sent.value as bigint), changeSent: proof('tx', sent.hash) } : { change: 'already sent to your refund address' }
  } catch (error) {
    console.error(error)
    return { change: 'not sent yet. Open this same link again to get it.' }
  }
}
const receipt = (order: Order, mailbox: string, origin: string, links: Record<string, string>) => ({
  ordered: true,
  purchase: order.purchase,
  mostYouCanPay: usdc(order.limit),
  owner: order.owner,
  refund: order.refund,
  yourOrderOnStellar: proof('contract', mailbox),
  seeYourOrder: `${origin}/#/order/${mailbox}`,
  ...links,
  next: 'Give seeYourOrder to the owner. After picking up the piece they confirm there and the shop is paid, or report a problem. An owner with another wallet signs confirm() or dispute() on the order contract. If the owner says nothing before the time to report a problem ends, the shop is paid.',
})

/**
 * The order of this person that has the spot. We ask who is in and not for the
 * address we would give: with a limit, an agent may have paid another amount.
 */
async function orderIn({ purchase, owner, refund }: Order): Promise<{ order: Order; mailbox: string } | undefined> {
  const mailbox = (await campaignOf(purchase))?.shared[0]?.seats[EMILY]?.buyer
  if (!mailbox || !StrKey.isValidContract(mailbox)) return
  const order = await ask<Order>(mailbox, 'get_order').catch(refused(undefined))
  if (order?.owner !== owner || order.refund !== refund) return
  // Anyone can copy a mailbox. Only the ones our gate made have this address.
  if ((await ask<string>(net.gate, 'address_of', orderArg(order))) !== mailbox) return
  return { order, mailbox }
}

async function takeSpot(request: Request, url: URL) {
  const order = readOrder(url.searchParams)
  if (typeof order === 'string') return json(400, { error: order })
  // Asking again is safe: an order that is in gets its receipt, and money that
  // arrived while we were not looking is used now. Nobody pays twice.
  const there = await orderIn(order)
  if (there) {
    if ((await balance(there.mailbox)) > 0n) await enter(there.order) // paid twice: the second one goes back
    return json(200, receipt(there.order, there.mailbox, url.origin, await sendChange(order, there.mailbox)))
  }
  const mailbox = await ask<string>(net.gate, 'address_of', orderArg(order))
  const arrived = await balance(mailbox)
  let before = ''
  if (arrived > 0n) {
    const late = await enter(order)
    if (late.value) return json(200, receipt(order, mailbox, url.origin, { spotTaken: proof('tx', late.hash), ...(await sendChange(order, mailbox)) }))
    if (arrived >= order.limit) return json(409, { error: 'The spot was no longer available. Your money was returned.', refundTransaction: proof('tx', late.hash) })
    // A short payment goes back, and so does the crumb a stranger may send to get in the way. The order goes on.
    before = `An earlier payment was smaller than the deposit, and it was returned: ${proof('tx', late.hash)}. `
  }
  // Whoever only wants the receipt is never asked for money.
  if (url.searchParams.has('receipt')) return json(404, { error: `${before}This order is not part of the purchase, at least not yet. There is nothing to pay here.`, seeOpenSpots: `${url.origin}/api/agents` })
  if (!(await isFree(order.purchase))) return json(410, { error: `${before}That spot is no longer open. Nothing was charged.`, seeOpenSpots: `${url.origin}/api/agents` })

  if (!(await canReceive(order.refund))) return json(400, { error: 'refund: that address cannot receive USDC yet. Create a USDC trustline for it first. Nothing was charged.' })
  const requirements: PaymentRequirements = {
    scheme: 'exact', network: NETWORK, asset: net.usdc, amount: String(EMILY_DEPOSIT), payTo: mailbox, maxTimeoutSeconds: 60, extra: { areFeesSponsored: true },
  }
  const mustPay = (error: string, headers: Record<string, string> = {}) => {
    const required = { x402Version: 2, error, resource: { url: url.href, description: 'A spot on a shared MDF sheet', mimeType: 'application/json' }, accepts: [requirements] }
    return json(402, required, { 'PAYMENT-REQUIRED': encodePaymentRequiredHeader(required), ...headers })
  }
  const header = request.headers.get('PAYMENT-SIGNATURE')
  if (!header) return mustPay(`${before}Payment required. ${ABOVE_DEFAULT}: see howToPay at ${url.origin}/api/agents`)
  let payment: PaymentPayload
  try {
    payment = decodePaymentSignatureHeader(header)
  } catch {
    return mustPay('That payment header cannot be read')
  }
  // Checked before standing in line, so payments that are worth nothing delay nobody.
  const checked = await x402.verify(payment, requirements).catch(() => undefined)
  if (!checked?.isValid) return mustPay(checked?.invalidReason ?? 'That payment could not be checked. Nothing was charged.')
  const settled = await inLine(async () => {
    await fund(payer.publicKey())
    return x402.settle(payment, requirements)
  })
  const paid = { 'PAYMENT-RESPONSE': encodePaymentResponseHeader(settled) }
  if (!settled.success) {
    // The library gives no hash when the answer to its sending got lost, and then the payment may have arrived.
    const lost = !settled.transaction && settled.errorReason === 'unexpected_settle_error'
    if (!settled.transaction && !lost) return mustPay(settled.errorReason ?? 'The payment did not go through', paid)
    return json(202, { error: 'We could not confirm your payment yet. Open this same link again: if it arrived it will be used, and you will not pay twice.', ...(settled.transaction && { payment: proof('tx', settled.transaction) }) }, paid)
  }
  const links = { payment: proof('tx', settled.transaction) }
  try {
    const entered = await enter(order)
    if (entered.value) return json(200, receipt(order, mailbox, url.origin, { ...links, spotTaken: proof('tx', entered.hash), ...(await sendChange(order, mailbox)) }), paid)
    return json(409, { error: 'The spot was no longer available. Your money was returned.', ...links, refundTransaction: proof('tx', entered.hash) }, paid)
  } catch (error) {
    console.error(error)
    return json(202, { error: 'Your payment arrived, but you do not have the spot yet. Open this same link again: you will not pay twice.', ...links }, paid)
  }
}

/** Everything under /api/agents. */
export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url)
  // An agent that runs in a web page asks first whether it may send its payment.
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET', 'access-control-allow-headers': 'PAYMENT-SIGNATURE', 'access-control-max-age': '86400' } })
  // Someone checking that the link works. It prepares nothing.
  if (request.method === 'HEAD') return new Response(null, { headers: { 'content-type': 'application/json' } })
  if (request.method !== 'GET') return json(405, { error: 'Only GET' }, { allow: 'GET, HEAD, OPTIONS' })
  if (!mayAsk(request)) return json(429, { error: 'Too many requests. This request did not charge you anything. If you had already paid, open the same link in a minute: you will not pay twice.' }, { 'retry-after': '60' })
  try {
    if (url.pathname === '/api/agents') return await listSpots(url.origin)
    if (url.pathname === '/api/agents/order') return await takeSpot(request, url)
    return json(404, { error: 'Not found', start: `${url.origin}/api/agents` })
  } catch (error) {
    console.error(error)
    return json(503, { error: 'Stellar did not answer. Try again in a moment.' })
  }
}
