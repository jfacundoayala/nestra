import { Keypair, nativeToScVal, xdr } from '@stellar/stellar-sdk'
import type { Visit } from '../store'
import { sendAs } from './account'
import { address, fund, i128, net, read, u32 } from './client'

/** An order an AI agent paid with x402, for the person who owns it. */

interface Raw { purchase: number; shared: number; seat: number; limit: bigint; owner: string; refund: string }
interface Campaign { review_until: bigint; shared: { seats: { buyer?: string | null; returned: bigint; state: number }[] }[] }
export type Moment = 'waiting' | 'ready' | 'disputed' | 'paid' | 'refunded'
export interface AgentOrder { owner: string; limit: bigint; returned: bigint; moment: Moment }

export async function readAgentOrder(mailbox: string): Promise<AgentOrder> {
  const reader = Keypair.random().publicKey()
  const order = await read<Raw>(reader, { contract: mailbox, method: 'get_order', args: [] })
  const fields = { limit: i128(order.limit), owner: address(order.owner), purchase: u32(order.purchase), refund: address(order.refund), seat: u32(order.seat), shared: u32(order.shared) }
  const same = xdr.ScVal.scvMap(Object.entries(fields).map(([key, val]) => new xdr.ScMapEntry({ key: nativeToScVal(key, { type: 'symbol' }), val })))
  // Anyone can send a link. Only a mailbox made by our own door has this address.
  if (await read<string>(reader, { contract: net.gate, method: 'address_of', args: [same] }) !== mailbox) throw new Error('not an order of NESTRA')
  const campaign = await read<Campaign>(reader, { contract: net.nestra, method: 'get', args: [u32(order.purchase)] })
  const seat = campaign.shared[order.shared]?.seats[order.seat]
  if (seat?.buyer !== mailbox) throw new Error('the order did not get in')
  // `OrderState` in the contract: held, disputed, paid, refunded.
  const moment = seat.state === 0 && campaign.review_until > 0n ? 'ready' : (['waiting', 'disputed', 'paid', 'refunded'] as const)[seat.state]!
  return { owner: order.owner, limit: order.limit, returned: seat.returned, moment }
}

/** "I picked it up" or "something is wrong". The contract only takes it from the owner. */
export async function answerOrder(visit: Visit, mailbox: string, method: 'confirm' | 'dispute'): Promise<string> {
  await fund(Keypair.fromSecret(visit.secret).publicKey())
  return sendAs(visit.account!, visit.secret, { contract: mailbox, method, args: [] }, 0n)
}
