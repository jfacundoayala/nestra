import { Keypair, StrKey } from '@stellar/stellar-sdk'
import { EMILY } from '../purchase/demo'
import { ANSWERS, type Say } from '../purchase/doing'
import type { Route } from '../purchase/proof'
import { HELD } from '../purchase/states'
import type { Visit } from '../store'
import { sendAs } from './account'
import { address, fund, net, NoAnswer, read, u32 } from './client'
import { orderArg, type Campaign, type Order } from './contract'
import { refused } from './refused'
import { payerOf } from './who'

/** An order an AI agent made, for the person who owns it. */

export type Moment = 'waiting' | 'ready' | 'disputed' | 'paid' | 'refunded'
export interface AgentOrder { purchase: number; owner: string; refund: string; limit: bigint; returned: bigint; /** The purchase has to be closed or money can still go back, so somebody has to ask for it. */ unfinished: boolean; moment: Moment; /** When the time to report a problem ends, in seconds. Nothing until the shop says it is ready. */ reviewUntil?: number; /** The purchase this page knows how to draw. */ fromDemo: boolean; /** How the agent paid, when the contracts can tell. */ route?: Route }

/** The link does not lead to one of our orders. Any other error is the network. */
class NotAnOrder extends Error { override name = 'NotAnOrder' }

/** The permit contract remembers this many orders of each person (docs/agents.md). */
const REMEMBERED = 20
const routes = new Map<string, Route>() // an order never changes how it was paid
/**
 * An order bought with a limit is in the person's list. One that is not there
 * was paid with the agent's own money, unless the list is full and may have lost it.
 * The list never fails by itself, so no answer is a network that failed: nothing
 * is said and nothing is kept, and the next reading asks again.
 */
async function routeOf(reader: string, mailbox: string, owner: string): Promise<Route | undefined> {
  if (routes.has(mailbox)) return routes.get(mailbox)
  const withLimit = await read<string[]>(reader, { contract: net.permit, method: 'get_orders', args: [address(owner)] }).catch(refused(undefined))
  if (!withLimit) return
  const route = withLimit.includes(mailbox) ? 'limit' : withLimit.length < REMEMBERED ? 'own' : undefined
  if (route) routes.set(mailbox, route)
  return route
}

export async function readAgentOrder(mailbox: string): Promise<AgentOrder> {
  const reader = Keypair.random().publicKey()
  if (!StrKey.isValidContract(mailbox)) throw new NotAnOrder('not an address')
  const order = await read<Order>(reader, { contract: mailbox, method: 'get_order', args: [] }).catch((error) => {
    throw error instanceof NoAnswer ? new NotAnOrder('not a mailbox') : error
  })
  // Anyone can send a link. Only a mailbox made by our own door has this address.
  if (await read<string>(reader, { contract: net.gate, method: 'address_of', args: [orderArg(order)] }) !== mailbox) throw new NotAnOrder('not an order of NESTRA')
  const [campaign, waiting, route] = await Promise.all([
    read<Campaign>(reader, { contract: net.nestra, method: 'get', args: [u32(order.purchase)] }),
    // What would come back right now. The contract says no when it is nothing.
    read<bigint>(reader, { contract: net.nestra, method: 'claim', args: [u32(order.purchase), address(mailbox)] }).catch(refused(0n)),
    routeOf(reader, mailbox, order.owner),
  ])
  const seat = campaign.shared[order.shared]?.seats[order.seat]
  if (seat?.buyer !== mailbox) throw new NotAnOrder('the order did not get in')
  const undone = seat.returned + waiting === seat.limit
  const moment = undone ? 'refunded' : seat.state === HELD && campaign.review_until > 0n ? 'ready' : (['waiting', 'disputed', 'paid', 'refunded'] as const)[seat.state]!
  const fromDemo = campaign.supplier === net.demo && order.shared === 0 && order.seat === EMILY
  return { purchase: order.purchase, owner: order.owner, refund: order.refund, limit: order.limit, returned: seat.returned, unfinished: moment === 'waiting' || waiting > 0n, moment, reviewUntil: Number(campaign.review_until) || undefined, fromDemo, route }
}

/**
 * Closes the purchase, sends the change back and tells the made-up shop. The
 * agent should ask for it, and this is for when it did not. Asking again is safe,
 * and with `receipt` nobody is ever asked to pay.
 */
export async function closeOrder({ purchase, owner, refund }: Pick<AgentOrder, 'purchase' | 'owner' | 'refund'>): Promise<void> {
  await fetch(`/api/agents/order?purchase=${purchase}&owner=${owner}&refund=${refund}&receipt=1`, { signal: AbortSignal.timeout(120_000) }).catch(console.error)
}

/** "I picked it up" or "something is wrong". The contract only takes it from the owner. */
export async function answerOrder(visit: Visit, mailbox: string, method: 'confirm' | 'dispute', say: Say): Promise<string> {
  await fund(payerOf(visit))
  return sendAs(visit.account!, visit.secret, { contract: mailbox, method, args: [] }, { doing: ANSWERS[method], say })
}
