import { StrKey } from '@stellar/stellar-sdk'
import { decodePaymentSignatureHeader, encodePaymentRequiredHeader, encodePaymentResponseHeader } from '@x402/core/http'
import type { PaymentPayload, PaymentRequirements } from '@x402/core/types'
import { EMILY, EMILY_DEPOSIT } from '../src/purchase/demo'
import { address, fund, net } from '../src/stellar/client'
import { orderArg, type Order } from '../src/stellar/contract'
import { refused } from '../src/stellar/refused'
import { ABOVE_DEFAULT, json, proof, receipt } from './agent-answers'
import { NETWORK, x402 } from './agent-facilitator'
import { isFree } from './agent-purchase'
import { act, ask, campaignOf, inLine, payer, within } from './agent-server'
import { balance, sendChange } from './agent-shop'

/** Taking the spot: it reads the order, asks for the payment with x402 and puts the paid order in. */
/** An address that never held USDC cannot get any: its change would be stuck in the mailbox. */
const canReceive = (who: string) => ask<boolean>(net.usdc, 'authorized', address(who)).catch(refused(false))
const enter = (order: Order) => act({ contract: net.gate, method: 'enter', args: [orderArg(order)] })

/**
 * The x402 library puts no time limit on its questions to the network. A payment that waits holds
 * the line of everybody else, so it gets the minute it has to be confirmed and a bit more.
 */
const CHECK_MS = 20_000
const SETTLE_MS = 100_000
/** What the library itself says when the answer to its sending got lost. */
const LOST = { success: false, transaction: '', network: NETWORK, errorReason: 'unexpected_settle_error' } as const
/** One request only knows about itself: another one may have paid for the same order a moment before. */
/** Payments that may still be arriving. This server never asks for money again for one of them. */
const unsure = new Set<string>()
const PAID_BEFORE = 'This request did not charge you anything. If you had already paid, open this same link again: you will not pay twice.'

function readOrder(query: URLSearchParams): Order | string {
  // Only digits: an empty one is not the purchase 0, and 1e2 is not the 100.
  const purchase = /^\d{1,10}$/.test(query.get('purchase') ?? '') ? Number(query.get('purchase')) : NaN
  const refund = query.get('refund') ?? ''
  const owner = query.get('owner') || refund
  const valid = (who: string) => StrKey.isValidEd25519PublicKey(who) || StrKey.isValidContract(who)
  if (!(purchase <= 0xffffffff)) return 'purchase: a number from /api/agents'
  if (!valid(refund)) return 'refund: the Stellar address where unspent money goes back (G… or C…)'
  if (!valid(owner)) return 'owner: the Stellar address of the person who picks it up (G… or C…)'
  return { purchase, shared: 0, seat: EMILY, limit: EMILY_DEPOSIT, owner, refund }
}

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

export async function takeSpot(request: Request, url: URL) {
  const order = readOrder(url.searchParams)
  if (typeof order === 'string') return json(400, { error: order })
  // Asking again is safe: an order that is in gets its receipt, and money that
  // arrived while we were not looking is used now. Nobody pays twice.
  const receiptNow = async () => {
    const there = await orderIn(order)
    if (!there) return
    if ((await balance(there.mailbox)) > 0n) await enter(there.order) // paid twice: the second one goes back
    return json(200, receipt(there.order, there.mailbox, url.origin, await sendChange(order, there.mailbox)))
  }
  const got = await receiptNow()
  if (got) return got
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
  if (!(await isFree(order.purchase))) {
    // It may be gone because this same order has just taken it, between our first question and this one.
    return (await receiptNow()) ?? json(410, { error: `${before}That spot is no longer open. ${PAID_BEFORE}`, seeOpenSpots: `${url.origin}/api/agents` })
  }

  if (!(await canReceive(order.refund))) return json(400, { error: 'refund: that address cannot receive USDC yet. Create a USDC trustline for it first. Nothing was charged.' })
  const requirements: PaymentRequirements = {
    scheme: 'exact', network: NETWORK, asset: net.usdc, amount: String(EMILY_DEPOSIT), payTo: mailbox, maxTimeoutSeconds: 60, extra: { areFeesSponsored: true },
  }
  const mustPay = (error: string, headers: Record<string, string> = {}) => {
    const required = { x402Version: 2, error, resource: { url: url.href, description: 'A spot on a shared MDF sheet', mimeType: 'application/json' }, accepts: [requirements] }
    return json(402, required, { 'PAYMENT-REQUIRED': encodePaymentRequiredHeader(required), ...headers })
  }
  const header = request.headers.get('PAYMENT-SIGNATURE')
  if (!header) return mustPay(`${before}Payment required, with x402 v2: the payment goes in the header PAYMENT-SIGNATURE, not in X-PAYMENT. ${ABOVE_DEFAULT}: see howToPay at ${url.origin}/api/agents`)
  let payment: PaymentPayload
  try {
    payment = decodePaymentSignatureHeader(header)
  } catch {
    return mustPay('That payment header cannot be read')
  }
  /** A payment sent twice is refused the second time, and the first one may be in or on its way. */
  const refusedPayment = async (reason: string, headers?: Record<string, string>) => {
    if (unsure.has(header) || (await orderIn(order)) || (await balance(mailbox)) >= order.limit) return json(202, { error: 'This payment had already been sent. Open this same link again: if it arrived it will be used, and you will not pay twice.' }, headers)
    return mustPay(`${reason}. ${PAID_BEFORE}`, headers)
  }
  // Checked before standing in line, so payments that are worth nothing delay nobody.
  const checked = await within(CHECK_MS, x402.verify(payment, requirements)).catch(() => undefined)
  if (!checked?.isValid) return refusedPayment(checked?.invalidReason ?? 'That payment could not be checked')
  const settled = await inLine(async () => {
    await fund(payer.publicKey())
    return within(SETTLE_MS, x402.settle(payment, requirements)).catch((error: unknown) => { console.error(error); return LOST })
  })
  const paid = { 'PAYMENT-RESPONSE': encodePaymentResponseHeader(settled) }
  if (!settled.success) {
    // The library gives no hash when the answer to its sending got lost, and then the payment may have arrived.
    const lost = !settled.transaction && settled.errorReason === LOST.errorReason
    if (!settled.transaction && !lost) return refusedPayment(settled.errorReason ?? 'The payment did not go through', paid)
    unsure.add(header)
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
