import { Keypair, StrKey } from '@stellar/stellar-sdk'
import type { Visit } from '../store'
import { sendAs } from './account'
import { fund, net, NoAnswer, read, u32 } from './client'
import { HELD, orderArg, type Campaign, type Order } from './contract'

/** An order an AI agent paid with x402, for the person who owns it. */

export type Moment = 'waiting' | 'ready' | 'disputed' | 'paid' | 'refunded'
export interface AgentOrder { owner: string; limit: bigint; returned: bigint; moment: Moment }

/** The link does not lead to one of our orders. Any other error is the network. */
export class NotAnOrder extends Error { override name = 'NotAnOrder' }

export async function readAgentOrder(mailbox: string): Promise<AgentOrder> {
  const reader = Keypair.random().publicKey()
  if (!StrKey.isValidContract(mailbox)) throw new NotAnOrder('not an address')
  const order = await read<Order>(reader, { contract: mailbox, method: 'get_order', args: [] }).catch((error) => {
    throw error instanceof NoAnswer ? new NotAnOrder('not a mailbox') : error
  })
  // Anyone can send a link. Only a mailbox made by our own door has this address.
  if (await read<string>(reader, { contract: net.gate, method: 'address_of', args: [orderArg(order)] }) !== mailbox) throw new NotAnOrder('not an order of NESTRA')
  const campaign = await read<Campaign>(reader, { contract: net.nestra, method: 'get', args: [u32(order.purchase)] })
  const seat = campaign.shared[order.shared]?.seats[order.seat]
  if (seat?.buyer !== mailbox) throw new NotAnOrder('the order did not get in')
  const moment = seat.state === HELD && campaign.review_until > 0n ? 'ready' : (['waiting', 'disputed', 'paid', 'refunded'] as const)[seat.state]!
  return { owner: order.owner, limit: order.limit, returned: seat.returned, moment }
}

/** "I picked it up" or "something is wrong". The contract only takes it from the owner. */
export async function answerOrder(visit: Visit, mailbox: string, method: 'confirm' | 'dispute'): Promise<string> {
  await fund(Keypair.fromSecret(visit.secret).publicKey())
  return sendAs(visit.account!, visit.secret, { contract: mailbox, method, args: [] }, 0n)
}
