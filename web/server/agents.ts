import { waitUntil } from '@vercel/functions'
import { Keypair, nativeToScVal, StrKey, xdr } from '@stellar/stellar-sdk'
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from '@x402/core/http'
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types'
import { createEd25519Signer } from '@x402/stellar'
import { ExactStellarScheme } from '@x402/stellar/exact/facilitator'
import { CARO, CARO_DEAL, CARO_DEPOSIT, PIECES } from '../src/purchase/demo'
import { show } from '../src/purchase/money'
import { address, fund, i128, net, read, send, u32, type Call } from '../src/stellar/client'
import { finish, prepare } from '../src/stellar/visit'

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

interface Order { purchase: number; owner: string; refund: string }
/** A contract struct is a map with its fields in alphabetical order. */
const orderArg = ({ purchase, owner, refund }: Order) => {
  const fields = { limit: i128(CARO_DEPOSIT), owner: address(owner), purchase: u32(purchase), refund: address(refund), seat: u32(CARO), shared: u32(0) }
  return xdr.ScVal.scvMap(Object.entries(fields).map(([key, val]) => new xdr.ScMapEntry({ key: nativeToScVal(key, { type: 'symbol' }), val })))
}

const ask = <T>(contract: string, method: string, ...args: xdr.ScVal[]) => read<T>(payer.publicKey(), { contract, method, args })
const balance = (who: string) => ask<bigint>(net.usdc, 'balance', address(who))
/** An address that never held USDC cannot get any: its change would be stuck in the mailbox. */
const canReceive = (who: string) => ask<boolean>(net.usdc, 'authorized', address(who)).catch((error: Error) => {
  if (error.message === 'authorized: no answer') return false // the token refused; anything else is the network
  throw error
})
const isIn = (mailbox: string) => ask<boolean>(mailbox, 'is_in').catch(() => false) // it may not exist yet

interface Campaign {
  supplier: string
  status: [string]
  stock: number
  deadline: bigint
  orders: { qty: number }[]
  shared: { seats: { buyer?: string | null; returned: bigint }[] }[]
}
const campaignOf = (purchase: number) => ask<Campaign>(net.nestra, 'get', u32(purchase)).catch(() => undefined)
/** Nobody should pay for a spot without time left to get in. */
const MARGIN_SECS = 120
/** The same questions `take` asks. Only our own shop: anyone can publish in the contract. */
async function isFree(purchase: number) {
  const c = await campaignOf(purchase)
  if (!c || c.supplier !== net.demo || c.status[0] !== 'Open' || Number(c.deadline) < Date.now() / 1000 + MARGIN_SECS) return false
  const whole = c.shared.filter(({ seats }) => seats.length && seats.every((seat) => seat.buyer)).length
  const units = c.orders.reduce((sum, { qty }) => sum + qty, whole)
  return units < c.stock && c.shared[0]?.seats.length === 3 && !c.shared[0].seats[CARO]!.buyer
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
const openPurchase = () => inLine(async () => {
  if (open === undefined || !(await isFree(open))) open = await prepare({ nestra: net.nestra, secret, links: {} })
  return open
})

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'PAYMENT-REQUIRED, PAYMENT-RESPONSE', ...headers } })
const usdc = (value: bigint) => `${show(value, '.')} USDC`
const proof = (kind: 'tx' | 'contract', id: string) => (net.explorer ? `${net.explorer}/${kind}/${id}` : id)

async function listSpots(origin: string) {
  const purchase = await openPurchase()
  const { w, h } = PIECES[CARO]!
  return json(200, {
    about: 'NESTRA: buy just what you need, at a better price, without wasting material. Several people share one sheet.',
    notice: 'Stellar test network. Test USDC, not real money. People, shops and prices are made up.',
    spots: [{
      purchase,
      material: 'MDF 3 mm',
      piece: { widthMm: w, heightMm: h },
      youDeposit: usdc(CARO_DEPOSIT),
      expectedCost: usdc(CARO_DEAL.cost),
      included: 'cutting and service fee',
      whatIsNotSpent: 'goes back to your refund address',
      pickup: 'Taller Norte, Resistencia, Argentina. Only the owner can confirm the pickup. The shop is paid then, or when the time to complain ends and the owner has said nothing.',
      order: `${origin}/api/agents/order?purchase=${purchase}&refund={your Stellar address}&owner={address of the person who picks it up, optional}`,
    }],
    howToPay: 'GET the order link with any x402 client (scheme "exact", network stellar:testnet, USDC). You pay no network fee. x402 clients usually stop at 1 dollar per payment: ask your person to allow this deposit.',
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
  return { purchase, refund, owner }
}

/** A server that has just started has no XLM yet. */
const act = (call: Call) => inLine(async () => {
  await fund(payer.publicKey())
  return send(payer, call)
})
const enter = (order: Order) => act({ contract: net.gate, method: 'enter', args: [orderArg(order)] })

/** Closes the purchase, which is now full, and sends the change back. Anyone can do it, so it is safe to repeat. */
async function sendChange({ purchase }: Order, mailbox: string): Promise<Record<string, string>> {
  try {
    if ((await campaignOf(purchase))?.status[0] === 'Open') await act({ contract: net.nestra, method: 'settle', args: [u32(purchase)] })
    if ((await campaignOf(purchase))?.shared[0]?.seats[CARO]?.returned !== 0n) return { change: 'already sent to your refund address' }
    const { hash, value } = await act({ contract: mailbox, method: 'collect', args: [] })
    // Only the first time: the made-up shop has it ready and the other people pick theirs up.
    // The hosting would otherwise stop as soon as we answer.
    waitUntil(inLine(async () => {
      await send(payer, { contract: net.demo, method: 'ready', args: [u32(purchase)] })
      await finish({ id: purchase, nestra: net.nestra, secret, links: {} })
    }).catch(console.error))
    return { change: usdc(value as bigint), changeSent: proof('tx', hash) }
  } catch (error) {
    console.error(error)
    return { change: 'not sent yet. Open this same link again to get it.' }
  }
}
const receipt = (order: Order, mailbox: string, origin: string, links: Record<string, string>) => ({
  ordered: true,
  purchase: order.purchase,
  mostYouCanPay: usdc(CARO_DEPOSIT),
  owner: order.owner,
  refund: order.refund,
  yourOrderOnStellar: proof('contract', mailbox),
  seeYourOrder: `${origin}/#/order/${mailbox}`,
  ...links,
  next: 'Give seeYourOrder to the owner. After picking up the piece they confirm there and the shop is paid, or report a problem. An owner with another wallet signs confirm() or dispute() on the order contract. If the owner says nothing before the time to complain ends, the shop is paid.',
})

async function takeSpot(request: Request, url: URL) {
  const order = readOrder(url.searchParams)
  if (typeof order === 'string') return json(400, { error: order })
  const mailbox = await ask<string>(net.gate, 'address_of', orderArg(order))
  // Asking again is safe: an order that is in gets its receipt, and money that
  // arrived while we were not looking is used now. Nobody pays twice.
  if (await isIn(mailbox)) {
    if ((await balance(mailbox)) > 0n) await enter(order) // paid twice: the second one goes back
    return json(200, receipt(order, mailbox, url.origin, await sendChange(order, mailbox)))
  }
  if ((await balance(mailbox)) >= CARO_DEPOSIT) {
    const late = await enter(order)
    return late.value ? json(200, receipt(order, mailbox, url.origin, { spotTaken: proof('tx', late.hash), ...(await sendChange(order, mailbox)) })) : json(409, { error: 'The spot was gone. Your money went back.', refundTransaction: proof('tx', late.hash) })
  }
  if (!(await isFree(order.purchase))) return json(410, { error: 'That spot is gone. Nothing was charged.', seeOpenSpots: `${url.origin}/api/agents` })

  if (!(await canReceive(order.refund))) return json(400, { error: 'refund: that address cannot receive USDC yet. Open its USDC trustline first. Nothing was charged.' })
  const requirements: PaymentRequirements = {
    scheme: 'exact', network: NETWORK, asset: net.usdc, amount: String(CARO_DEPOSIT), payTo: mailbox, maxTimeoutSeconds: 60, extra: { areFeesSponsored: true },
  }
  const mustPay = (error: string) => {
    const required = { x402Version: 2, error, resource: { url: url.href, description: 'A spot on a shared MDF sheet', mimeType: 'application/json' }, accepts: [requirements] }
    return json(402, required, { 'PAYMENT-REQUIRED': encodePaymentRequiredHeader(required) })
  }
  const header = request.headers.get('PAYMENT-SIGNATURE')
  if (!header) return mustPay('Payment required')
  let payment: PaymentPayload
  try {
    payment = decodePaymentSignatureHeader(header)
  } catch {
    return mustPay('That payment header cannot be read')
  }
  const settled = await inLine(async () => {
    await fund(payer.publicKey())
    return x402.settle(payment, requirements)
  })
  if (!settled.success) return mustPay(settled.errorReason ?? 'The payment did not go through')
  const paid = { 'PAYMENT-RESPONSE': encodePaymentResponseHeader(settled) }
  const links = { payment: proof('tx', settled.transaction) }
  try {
    const entered = await enter(order)
    if (entered.value) return json(200, receipt(order, mailbox, url.origin, { ...links, spotTaken: proof('tx', entered.hash), ...(await sendChange(order, mailbox)) }), paid)
    return json(409, { error: 'The spot was not available any more. Your money went back.', ...links, refundTransaction: proof('tx', entered.hash) }, paid)
  } catch (error) {
    console.error(error)
    return json(202, { error: 'Paid, but not in yet. Open this same link again: you will not pay twice.', ...links }, paid)
  }
}

/** Everything under /api/agents. */
export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url)
  try {
    if (url.pathname === '/api/agents') return await listSpots(url.origin)
    if (url.pathname === '/api/agents/order') return await takeSpot(request, url)
    return json(404, { error: 'Not found', start: `${url.origin}/api/agents` })
  } catch (error) {
    console.error(error)
    return json(503, { error: 'Stellar did not answer. Try again in a moment.' })
  }
}
