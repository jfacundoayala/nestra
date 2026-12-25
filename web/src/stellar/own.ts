import { Keypair, nativeToScVal, xdr } from '@stellar/stellar-sdk'
import type { Placed, Size } from '../layout/pack'
import type { Offered } from '../purchase/join'
import { ANSWERS, quiet, type Say } from '../purchase/doing'
import { UNIT, withFee, type Money } from '../purchase/money'
import { DELIVERY_SECS, GROUP_DEPOSIT, MINE, OWN_MOST, OWN_STOCK, OWN_TIERS, THEIRS, type OwnStep, type StoredSpot, type PurchaseState } from '../purchase/own'
import { unitPrice, type Seat, type Tier } from '../purchase/prices'
import type { Visit } from '../store'
import { sendAs } from './account'
import { address, buyUsdc, fund, i128, net, read, send, trustUsdc, u32, type Call } from './client'
import { pay, struct, unitsSold, type Campaign } from './contract'
import { layoutCall } from './layout'
import { forgetPending, leavingPending } from './pending'
import { refused } from './refused'
import { sendInTurn } from './turn'
import { buyerOf, payerOf } from './who'

/**
 * Somebody's own cut plan, opened in the contract as a shared sheet (the button of Cut).
 * A throwaway test account plays an example shop that cuts its own sheets, another one
 * plays a buyer of a whole sheet, and the person takes one spot with the account they
 * already use in the demo. The other spot is for whoever opens the link they send.
 */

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
  create: (shop: string, deadline: number) => nestra('create', address(shop), tiersArg(OWN_TIERS), u32(OWN_STOCK), u32(OWN_MOST), u64(deadline), u64(DELIVERY_SECS)),
  setWorkshop: (id: number, workshop: string) => nestra('set_workshop', u32(id), address(workshop)),
  layout: layoutCall,
  openShared: (id: number, seats: Seat[]) => nestra('open_shared', u32(id), seatsArg(seats)),
  take: (id: number, shared: number, seat: number, buyer: string, limit: Money) => nestra('take', u32(id), u32(shared), u32(seat), address(buyer), i128(limit)),
  /** One whole sheet. */
  join: (id: number, buyer: string, limit: Money) => nestra('join', u32(id), address(buyer), u32(1), i128(limit)),
  get: (id: number) => nestra('get', u32(id)),
  settle: (id: number) => nestra('settle', u32(id)),
  claim: (id: number, buyer: string) => nestra('claim', u32(id), address(buyer)),
  deliver: (id: number) => nestra('deliver', u32(id)),
  confirm: (id: number, buyer: string) => nestra('confirm', u32(id), address(buyer)),
  dispute: (id: number, buyer: string) => nestra('dispute', u32(id), address(buyer)),
}

/** 12.5 USDC as the network's market reads it. */
export const decimal = (amount: Money) => `${amount / UNIT}.${String(amount % UNIT).padStart(7, '0')}`

/** `minutes`: how long the offer stays open, as whoever opens it chose. */
export interface OwnPlan { sheet: Size; placed: Placed[]; seats: Seat[]; deposit: Money; minutes: number }
/** What each step says when the network confirms it. `shop` is the key of the example shop and `deadline` the closing date sent with the purchase, in seconds. */
export interface StepResult { hash?: string; id?: number; deadline?: number; buyer?: string; shop?: string }
type Tell = (step: OwnStep, told: StepResult) => void

const keyOf = (visit: Visit) => Keypair.fromSecret(visit.secret)
/** Reading needs an account to ask from. Any will do, and it does not have to exist. */
const ask = <T>(call: Call) => read<T>(Keypair.random().publicKey(), call)

/** What the contract keeps of a purchase opened from Cut, seen by one of its buyers. */
export async function readOwn(id: number, buyer: string): Promise<{ deadline: number; stored: StoredSpot[]; told: PurchaseState; returned?: bigint }> {
  const campaign = await ask<Campaign>(ownCalls.get(id))
  const seats = campaign.shared[0]?.seats ?? []
  const mine = seats.find(({ buyer: who }) => who === buyer)
  const status = campaign.status[0] as PurchaseState['status']
  const waiting = mine && status !== 'Open' ? await ask<bigint>(ownCalls.claim(id, buyer)).catch(refused(0n)) : 0n
  const units = unitsSold(campaign)
  const price = unitPrice(campaign.tiers.map(({ min_qty, unit_price }) => ({ minUnits: min_qty, price: unit_price })), units)
  return {
    deadline: Number(campaign.deadline),
    stored: seats.map(({ plan, buyer: who, limit }): StoredSpot => ({
      weight: String(plan.weight), work: String(plan.work), mine: who === buyer, ...(who && { limit: String(limit) }),
    })),
    told: {
      status,
      ...(price !== null && { quote: String(withFee(price)) }),
      sold: units >= campaign.stock,
      full: seats.length > 0 && seats.every(({ buyer: who }) => who),
      waiting: String(waiting), back: String(mine?.returned ?? 0n), state: mine?.state ?? 0,
      deliverBy: Number(campaign.deliver_by), reviewUntil: Number(campaign.review_until),
    },
    ...(mine && mine.returned > 0n && mine.returned === mine.limit && { returned: mine.returned }),
  }
}

/** The offer behind a link, for somebody who has no deposit in it that this browser knows of. Nothing when there is no such purchase. */
export async function readOffer(id: number, visit?: Visit): Promise<Offered | undefined> {
  const campaign = await ask<Campaign>(ownCalls.get(id)).catch(refused(undefined))
  if (!campaign) return
  const me = visit && [payerOf(visit), visit.account?.address]
  return {
    ...(me && { yours: !!campaign.shared[0]?.seats.some(({ buyer }) => buyer && me.includes(buyer)) }),
    open: campaign.status[0] === 'Open', sold: unitsSold(campaign) >= campaign.stock, deadline: Number(campaign.deadline),
    tiers: campaign.tiers.map(({ min_qty, unit_price }) => ({ minUnits: min_qty, price: unit_price })),
    stock: campaign.stock, most: campaign.max_per_buyer, deliverySecs: Number(campaign.delivery_secs),
    whole: campaign.orders.reduce((sum, { qty }) => sum + qty, 0), sheets: campaign.shared.length,
    seats: (campaign.shared[0]?.seats ?? []).map(({ plan, buyer }, index) => ({ who: String(index), weight: BigInt(plan.weight), work: plan.work, reserved: !!plan.reserved, ...(buyer && { buyer }) })),
  }
}

/**
 * The person's test USDC and then their spot, the only step they approve. The whole deposit is
 * brought each time. What the account already holds may be the 20 USDC the demo of the last spot
 * gave it, and spending them here would leave that deposit without money.
 */
async function payAndTake(visit: Visit, bank: Keypair, id: number, seat: number, deposit: Money, tell: Tell, say: Say) {
  const [payer, buyer] = [keyOf(visit), buyerOf(visit)]
  say('ownStepMoney')
  await fund(payer.publicKey())
  if (!visit.account) await trustUsdc(payer)
  tell('money', { hash: (await sendKept(bank, pay(bank.publicKey(), buyer, deposit), { purchaseId: id, buyer })).hash, buyer })
  const take = ownCalls.take(id, 0, seat, buyer, deposit)
  if (!visit.account) say('doingDeposit', { deposit })
  const leaving = leavingPending({ contract: take.contract, method: take.method, purchaseId: id, buyer })
  try {
    const hash = visit.account
      ? await sendAs(visit.account, visit.secret, take, { money: pay(buyer, net.nestra, deposit), doing: 'doingDeposit', values: { deposit }, say, leaving })
      : (await send(payer, take, { leaving })).hash
    forgetPending()
    tell('take', { hash })
  } catch (error) {
    if ((error as Error)?.name !== 'Unsure') forgetPending()
    throw error
  }
}

/** Sends a call and keeps its hash until the network confirms it. */
async function sendKept(signer: Keypair, call: Call, about: { purchaseId?: number; buyer?: string } = {}) {
  const leaving = leavingPending({ contract: call.contract, method: call.method, ...about })
  try {
    const sent = await send(signer, call, { leaving })
    forgetPending()
    return sent
  } catch (error) {
    if ((error as Error)?.name !== 'Unsure') forgetPending()
    throw error
  }
}

/** A new test account with test USDC from the network's market. The test network gives each account its XLM only once. */
async function newBank(atLeast: Money): Promise<Keypair> {
  const bank = Keypair.random()
  await fund(bank.publicKey())
  await buyUsdc(bank, '5000', decimal(atLeast))
  return bank
}

/** One step after another, and `tell` hears of each as the network confirms it. Only the last one moves the person's USDC. */
export async function openOwn(visit: Visit, { sheet, placed, seats, deposit, minutes }: OwnPlan, tell: Tell, say = quiet): Promise<void> {
  const shop = Keypair.random()
  const me = shop.publicKey()
  await fund(me)
  // The contract only publishes for a shop that can receive the token.
  tell('shop', { hash: await trustUsdc(shop), shop: shop.secret() })

  const deadline = Math.floor(Date.now() / 1000) + minutes * 60
  const created = await sendInTurn(shop, () => ownCalls.create(me, deadline))
  const id = created.value as number
  tell('create', { hash: created.hash, id, deadline })
  tell('workshop', { hash: (await sendKept(shop, ownCalls.setWorkshop(id, me), { purchaseId: id })).hash })
  // Sent and not only asked, so the sizes are written in a transaction anyone can open.
  tell('layout', { hash: (await sendKept(shop, ownCalls.layout(placed, sheet), { purchaseId: id })).hash })
  tell('open', { hash: (await sendKept(shop, ownCalls.openShared(id, seats), { purchaseId: id })).hash })

  const bank = await newBank(deposit + GROUP_DEPOSIT)
  tell('group', { hash: (await sendKept(bank, ownCalls.join(id, bank.publicKey(), GROUP_DEPOSIT), { purchaseId: id, buyer: bank.publicKey() })).hash })
  await payAndTake(visit, bank, id, MINE, deposit, tell, say)
}

/** The second person takes the spot that was left. */
export async function joinOwn(visit: Visit, id: number, deposit: Money, tell: Tell, say = quiet): Promise<void> {
  await payAndTake(visit, await newBank(deposit), id, THEIRS, deposit, tell, say)
}

/**
 * Once more, when the page was closed before the deposit was sent or its answer got lost.
 * If the first one did arrive, the contract refuses the second: the spot has an owner.
 */
export async function takeAgain(visit: Visit, { id, seat, buyer, deposit }: { id: number; seat: number; buyer: string; deposit: Money }, tell: Tell, say = quiet): Promise<void> {
  // They may have opened a NESTRA account after it. The browser still has the key that paid.
  const same = visit.account?.address === buyer ? visit : { ...visit, account: undefined }
  if (buyerOf(same) !== buyer) throw new Error('that deposit was from another account')
  await payAndTake(same, await newBank(deposit), id, seat, deposit, tell, say)
}

/** Closes the purchase if nobody did and gives the person what is theirs: the change, or everything if the sheet did not fill. */
export async function closeOwn(visit: Visit, id: number, buyer: string, say = quiet): Promise<{ close?: string; back?: string }> {
  const payer = keyOf(visit)
  await fund(payer.publicKey())
  const { status } = (await readOwn(id, buyer)).told
  if (status === 'Open') say('doingClose')
  const close = status === 'Open' ? (await sendKept(payer, ownCalls.settle(id), { purchaseId: id, buyer })).hash : undefined
  const waiting = BigInt((await readOwn(id, buyer)).told.waiting)
  if (!waiting) return { close }
  say('doingBack', { amount: waiting })
  return { close, back: (await sendKept(payer, ownCalls.claim(id, buyer), { purchaseId: id, buyer })).hash }
}

/** The example shop says the pieces are ready. Only the browser that opened the sheet has its key. */
export const readyOwn = async (shop: string, id: number) => (await sendKept(Keypair.fromSecret(shop), ownCalls.deliver(id), { purchaseId: id })).hash

/** Only the buyer can say that they picked it up or that something is wrong. */
export async function sayOwn(visit: Visit, id: number, buyer: string, what: 'confirm' | 'report', say = quiet): Promise<string> {
  const call = what === 'confirm' ? ownCalls.confirm(id, buyer) : ownCalls.dispute(id, buyer)
  const doing = ANSWERS[what]
  const leaving = leavingPending({ contract: call.contract, method: call.method, purchaseId: id, buyer })
  try {
    const hash = visit.account?.address === buyer
      ? await sendAs(visit.account, visit.secret, call, { doing, say, leaving })
      : (say(doing), (await send(keyOf(visit), call, { leaving })).hash)
    forgetPending()
    return hash
  } catch (error) {
    if ((error as Error)?.name !== 'Unsure') forgetPending()
    throw error
  }
}
