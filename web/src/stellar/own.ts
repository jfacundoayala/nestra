import { Keypair, nativeToScVal, xdr } from '@stellar/stellar-sdk'
import type { Placed, Size } from '../layout/pack'
import { DELIVERY_DAYS, MOST_EACH, STOCK, TIERS } from '../purchase/demo'
import { UNIT, type Money } from '../purchase/money'
import { OPEN_MINUTES, type OwnStep, type StoredSpot } from '../purchase/own'
import type { Seat, Tier } from '../purchase/prices'
import type { Visit } from '../store'
import { sendAs } from './account'
import { address, buyUsdc, fund, i128, net, read, send, symbol, trustUsdc, u32, type Call } from './client'
import { pay, type Campaign } from './contract'
import { layoutCall } from './layout'

/**
 * Somebody's own cut plan, opened in the contract as a shared sheet (the button of Cut).
 * A throwaway test account plays an example shop that cuts its own sheets, and the
 * person takes one spot with the account they already use in the demo.
 */

/** A contract struct is a map with its fields in alphabetical order. */
const struct = (fields: Record<string, xdr.ScVal>) =>
  xdr.ScVal.scvMap(Object.keys(fields).sort().map((key) => new xdr.ScMapEntry({ key: symbol(key), val: fields[key]! })))
const u64 = (value: number) => nativeToScVal(BigInt(value), { type: 'u64' })

/** `Vec<SeatPlan>`: no spot is kept for anybody, so the first deposit takes it. */
export const seatsArg = (seats: Seat[]) =>
  xdr.ScVal.scvVec(seats.map(({ weight, work }) => struct({ reserved: xdr.ScVal.scvVoid(), weight: u32(Number(weight)), work: i128(work) })))
/** `Vec<Tier>` */
export const tiersArg = (tiers: Tier[]) =>
  xdr.ScVal.scvVec(tiers.map(({ minUnits, price }) => struct({ min_qty: u32(minUnits), unit_price: i128(price) })))

const nestra = (method: string, ...args: xdr.ScVal[]): Call => ({ contract: net.nestra, method, args })
/** What is asked of the contract, each with the arguments it expects (contracts/nestra/src/lib.rs). */
export const ownCalls = {
  /** The offer of the demo: its prices, its stock and its delivery time. Only the closing date is another. */
  create: (shop: string, deadline: number) => nestra('create', address(shop), tiersArg(TIERS), u32(STOCK), u32(MOST_EACH), u64(deadline), u64(DELIVERY_DAYS * 86_400)),
  setWorkshop: (id: number, workshop: string) => nestra('set_workshop', u32(id), address(workshop)),
  layout: layoutCall,
  openShared: (id: number, seats: Seat[]) => nestra('open_shared', u32(id), seatsArg(seats)),
  take: (id: number, shared: number, seat: number, buyer: string, limit: Money) => nestra('take', u32(id), u32(shared), u32(seat), address(buyer), i128(limit)),
  get: (id: number) => nestra('get', u32(id)),
  settle: (id: number) => nestra('settle', u32(id)),
  claim: (id: number, buyer: string) => nestra('claim', u32(id), address(buyer)),
}

/** 12.5 USDC as the network's market reads it. */
export const decimal = (amount: Money) => `${amount / UNIT}.${String(amount % UNIT).padStart(7, '0')}`

export interface OwnPlan { sheet: Size; placed: Placed[]; seats: Seat[]; seat: number; deposit: Money }
export interface Told { hash?: string; id?: number; buyer?: string }

const payerOf = (visit: Visit) => Keypair.fromSecret(visit.secret)
/** Who the person is in the contract: their NESTRA account or, without one, the browser's key. */
const buyerOf = (visit: Visit) => visit.account?.address ?? payerOf(visit).publicKey()

/** What the contract keeps of a purchase opened here, and what it already gave back to that buyer. */
export async function readOwn(id: number, buyer: string): Promise<{ deadline: number; stored: StoredSpot[]; open: boolean; returned: bigint }> {
  const campaign = await read<Campaign>(Keypair.random().publicKey(), ownCalls.get(id))
  const seats = campaign.shared[0]?.seats ?? []
  const stored = seats.map(({ plan, buyer: who, limit }): StoredSpot => ({
    weight: String(plan.weight), work: String(plan.work), mine: who === buyer, ...(who && { limit: String(limit) }),
  }))
  return { deadline: Number(campaign.deadline), stored, open: campaign.status[0] === 'Open', returned: seats.find(({ buyer: who }) => who === buyer)?.returned ?? 0n }
}

/**
 * Seven steps, one after another, and `tell` hears of each as the network confirms it.
 * Only the last one moves the person's USDC, and it is the only one they approve.
 */
export async function openOwn(visit: Visit, { sheet, placed, seats, seat, deposit }: OwnPlan, tell: (step: OwnStep, told: Told) => void): Promise<void> {
  const shop = Keypair.random()
  const me = shop.publicKey()
  await fund(me)
  // The contract only publishes for a shop that can receive the token.
  tell('shop', { hash: await trustUsdc(shop) })

  const created = await send(shop, ownCalls.create(me, Math.floor(Date.now() / 1000) + OPEN_MINUTES * 60))
  const id = created.value as number
  tell('create', { hash: created.hash, id })
  tell('workshop', { hash: (await send(shop, ownCalls.setWorkshop(id, me))).hash })
  // Sent and not only asked, so the sizes are written in a transaction anyone can open.
  tell('layout', { hash: (await send(shop, ownCalls.layout(placed, sheet))).hash })
  const opened = await send(shop, ownCalls.openShared(id, seats))
  tell('open', { hash: opened.hash })

  const [payer, buyer] = [payerOf(visit), buyerOf(visit)]
  await fund(payer.publicKey())
  if (!visit.account) await trustUsdc(payer)
  // The whole deposit is brought each time. What the account already holds may be the 20 USDC
  // the demo of the last spot gave it, and spending them here would leave that deposit without money.
  const seller = Keypair.random() // the test network gives each account its XLM only once
  await fund(seller.publicKey())
  await buyUsdc(seller, '5000', decimal(deposit))
  const given = (await send(seller, pay(seller.publicKey(), buyer, deposit))).hash
  tell('money', { hash: given, buyer })

  const take = ownCalls.take(id, opened.value as number, seat, buyer, deposit)
  const hash = visit.account ? await sendAs(visit.account, visit.secret, take, pay(buyer, net.nestra, deposit)) : (await send(payer, take)).hash
  tell('take', { hash })
}

/** After the date anyone can close it. Nobody else came, so the contract gives the whole deposit back. */
export async function closeOwn(visit: Visit, id: number, buyer: string): Promise<{ close?: string; back: string; amount: bigint }> {
  const payer = payerOf(visit)
  await fund(payer.publicKey())
  const { open } = await readOwn(id, buyer)
  const close = open ? (await send(payer, ownCalls.settle(id))).hash : undefined
  const { hash, value } = await send(payer, ownCalls.claim(id, buyer))
  return { close, back: hash, amount: value as bigint }
}
