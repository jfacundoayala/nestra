import { Keypair, StrKey } from '@stellar/stellar-sdk'
import { EMILY, EMILY_DEPOSIT } from '../purchase/demo'
import type { Visit } from '../store'
import { sendAs } from './account'
import { address, buyUsdc, Failed, fund, happened, i128, lastLedger, net, NoAnswer, read, send, Unsure, u32, type Call } from './client'
import { allowance, pay, type Order } from './contract'
import { closeOrder } from './order'

/**
 * A limit for the person's agent (contracts/permit). They approve it once, and
 * the agent buys with its own key. The page only asks the contract and shows it.
 */

const LEDGERS_A_DAY = 17_280
const SECONDS_A_LEDGER = 5
/** The test USDC an account gets here, so there is something to spend. */
const POCKET = 100_0000000n
/** With less than this it gets more: an order of the agent, and Emily's own purchase, which uses the same money. */
const LOW = 2n * EMILY_DEPOSIT

export interface Limit { agent: string; limit: bigint; left: bigint; ends: Date }
/** What an agent bought with a limit: its mailbox, and what it set aside. */
export interface Bought { mailbox: string; limit: bigint }
/** `orders` go from the newest to the oldest, also those of earlier permissions. */
export interface Wallet { money: bigint; permit?: Limit; orders: Bought[] }

const ask = <T>(who: string, contract: string, method: string, ...args: Call['args']) => read<T>(who, { contract, method, args })
const moneyOf = (visit: Visit) => ask<bigint>(Keypair.fromSecret(visit.secret).publicKey(), net.usdc, 'balance', address(visit.account!.address))

const limits = new Map<string, bigint>() // an order never changes its own
async function boughtIn(reader: string, mailbox: string): Promise<Bought> {
  const limit = limits.get(mailbox) ?? (await ask<Order>(reader, mailbox, 'get_order')).limit
  limits.set(mailbox, limit)
  return { mailbox, limit }
}

export async function readWallet(visit: Visit): Promise<Wallet> {
  const [reader, owner] = [Keypair.fromSecret(visit.secret).publicKey(), address(visit.account!.address)]
  const [money, left, permit, mailboxes, now] = await Promise.all([
    moneyOf(visit),
    ask<bigint>(reader, net.permit, 'left', owner),
    ask<{ agent: string; shop: string; limit: bigint; until: number } | undefined>(reader, net.permit, 'get_permit', owner),
    ask<string[]>(reader, net.permit, 'get_orders', owner),
    lastLedger(),
  ])
  // One for an older version of the demo's shop is of no use, and a new one replaces it.
  const ends = permit?.shop === net.demo && new Date(Date.now() + (permit.until - now) * SECONDS_A_LEDGER * 1000)
  const orders = await Promise.all(mailboxes.reverse().map((mailbox) => boughtIn(reader, mailbox)))
  return { money, orders, permit: ends ? { agent: permit.agent, limit: permit.limit, left, ends } : undefined }
}

let filling: Promise<void> | undefined
/** Test USDC for an account that has less than `enough`, bought in the network's own market. Asking twice buys once. */
export const fillPocket = (visit: Visit, enough = LOW) => (filling ??= fill(visit, enough).finally(() => { filling = undefined }))
async function fill(visit: Visit, enough: bigint) {
  if (await moneyOf(visit) >= enough) return
  const seller = Keypair.random() // the test network gives each account its XLM only once
  await fund(seller.publicKey())
  await buyUsdc(seller, '1000', '100')
  await send(seller, pay(seller.publicKey(), visit.account!.address, POCKET))
}

/** What the person wrote is not an address. */
export class BadAddress extends Error { override name = 'BadAddress' }

/** One fingerprint: this agent, in this shop, up to this much, until this date. */
export async function giveLimit(visit: Visit, agent: string, limit: bigint, days: number): Promise<string> {
  if (!StrKey.isValidEd25519PublicKey(agent) && !StrKey.isValidContract(agent)) throw new BadAddress()
  await fund(Keypair.fromSecret(visit.secret).publicKey())
  await fillPocket(visit, limit) // a limit above what the account has would promise too much
  const [me, until] = [visit.account!.address, (await lastLedger()) + days * LEDGERS_A_DAY]
  const call = { contract: net.permit, method: 'allow', args: [address(me), address(agent), address(net.demo), i128(limit), u32(until)] }
  return sendAs(visit.account!, visit.secret, call, allowance(me, net.permit, limit, until))
}

export async function stopLimit(visit: Visit): Promise<string> {
  await fund(Keypair.fromSecret(visit.secret).publicKey())
  const me = visit.account!.address
  return sendAs(visit.account!, visit.secret, { contract: net.permit, method: 'stop', args: [address(me)] }, allowance(me, net.permit, 0n, 0))
}

/** The contract said no: what the order asks for is more than what is left. */
export class OverLimit extends Error { override name = 'OverLimit' }
/** The numbers of the errors, in contracts/permit. */
const saysNo = (error: unknown, code: 302 | 303) => error instanceof NoAnswer && String(error.cause).includes(`Error(Contract, #${code})`)

/** The transaction of a purchase the practice agent made. It pays and takes the spot at once. */
export interface PracticeBuy { hash: string; purchase: number }
let buying: Promise<PracticeBuy> | undefined
/** The practice agent is in the middle of a purchase, maybe from before the person left this screen. */
export const isBuying = () => !!buying
/**
 * Once we stop waiting for an answer the page keeps that order, so trying again looks for it first, also after a reload.
 * A reload before that keeps nothing: a new tap may take a second spot, always within the limit the person signed.
 */
type Remember = (unsure: Visit['unsure']) => void
/** Sends the practice agent to buy, and answers with the operation. While it is on its way there is no second one. */
export const practiceBuy = (visit: Visit, remember: Remember) => (buying ??= buy(visit, remember).finally(() => { buying = undefined }))

/** It does what a real agent would, with its own key: looks at the public list, buys with the permission, and asks for the receipt. */
async function buy(visit: Visit, remember: Remember): Promise<PracticeBuy> {
  const agent = Keypair.fromSecret(visit.practice!)
  const owner = visit.account!.address
  const order = (purchase: number) => ({ purchase, owner, refund: owner })
  if (visit.unsure) { // before taking another spot, whether the last one got in
    const { hash, purchase } = visit.unsure
    const done = await happened(hash)
    remember(undefined)
    if (done) { void closeOrder(order(purchase)); return { hash, purchase } }
  }
  await Promise.all([fund(agent.publicKey()), moneyOf(visit).then((money) => (money < EMILY_DEPOSIT ? fillPocket(visit) : undefined))])
  for (let tries = 1; ; tries++) {
    const { spots: [spot] } = await (await fetch('/api/agents')).json() as { spots: { purchase: number }[] }
    try {
      const { hash } = await send(agent, { contract: net.permit, method: 'buy', args: [address(owner), u32(spot!.purchase), u32(0), u32(EMILY), i128(EMILY_DEPOSIT)] })
      void closeOrder(order(spot!.purchase)) // the order is in, whatever happens here
      return { hash, purchase: spot!.purchase }
    } catch (error) {
      if (saysNo(error, 302)) throw new OverLimit()
      if (error instanceof Unsure) remember({ hash: error.hash, purchase: spot!.purchase })
      // Someone else took that spot first: there will be another one in the list.
      if (tries === 4 || !(saysNo(error, 303) || error instanceof Failed)) throw error
    }
  }
}
