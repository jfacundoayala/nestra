import { EMILY, EMILY_DEAL, EMILY_DEPOSIT, PIECES } from '../src/purchase/demo'
import { show } from '../src/purchase/money'
import { net } from '../src/stellar/client'
import type { Order } from '../src/stellar/contract'
import { NETWORK } from './agent-facilitator'

/** What the door for agents answers: JSON, the list of open spots and the receipt. */
export const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'PAYMENT-REQUIRED, PAYMENT-RESPONSE', ...headers } })
export const usdc = (value: bigint) => `${show(value, '.')} USDC`
/**
 * The official client refuses any payment above 1 dollar until its user raises
 * the limit, and the deposit is more. This is the smallest setting that lets it
 * through: this asset, on this network, up to the deposit and not a cent more.
 */
const spendControls = { allowedAssets: [{ network: NETWORK, asset: net.usdc, maxAmountPerPayment: String(EMILY_DEPOSIT) }] }
export const ABOVE_DEFAULT = `The deposit is ${usdc(EMILY_DEPOSIT)}, above the default limit of 1 dollar per payment of the official x402 client`
export const proof = (kind: 'tx' | 'contract', id: string) => (net.explorer ? `${net.explorer}/${kind}/${id}` : id)

export function listSpots(origin: string, purchase: number) {
  const { w, h } = PIECES[EMILY]!
  return json(200, {
    about: 'NESTRA. You need one piece of wood and the shop sells you the whole board. NESTRA organizes one purchase that several people make together. Each one takes a different part and pays only for that part, and when the last one joins the price can drop for everyone.',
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

export const receipt = (order: Order, mailbox: string, origin: string, links: Record<string, string>) => ({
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
