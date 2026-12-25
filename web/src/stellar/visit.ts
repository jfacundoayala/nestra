import { Keypair } from '@stellar/stellar-sdk'
import { EMILY, EMILY_DEPOSIT, snapshot } from '../purchase/demo'
import { withFee } from '../purchase/money'
import type { Step, Visit } from '../store'
import { createAccount, findAccount, sendAs } from './account'
import { address, buyUsdc, chargedFor, fund, i128, net, NoAnswer, read, send, u32, Unsure, variant, type Call } from './client'
import { DISPUTED, PAID, pay, type Campaign } from './contract'
import { findPurchase } from './find'

/** Emily's visit: her test account, her own purchase and each step she takes. */

export const newKey = () => Keypair.random().secret()
const payerOf = (visit: Visit) => Keypair.fromSecret(visit.secret).publicKey()
/** Who Emily is in the contract: her NESTRA account or, without one, the browser's key. */
export const emilyOf = (visit: Visit) => visit.account?.address ?? payerOf(visit)

/** Asks for the test XLM early, so nobody waits for it later. */
export const warmUp = (visit: Visit) => fund(payerOf(visit))

export async function makeAccount(visit: Visit) {
  await fund(payerOf(visit))
  return createAccount(visit.secret)
}

/** The account they already have, and the purchase it is in. */
export async function openKnown(visit: Visit) {
  const [account] = await Promise.all([findAccount(visit.secret), fund(payerOf(visit))])
  const known: Visit = { ...visit, account, id: await findPurchase(account.address), links: {} }
  return { visit: known, step: known.id === undefined ? 'none' as const : await readStep(known) }
}

/** What her steps cost her in network fees. */
export const networkCost = async (visit: Visit) => (await Promise.all(Object.values(visit.links).map(chargedFor))).reduce((sum, one) => sum + one, 0n)

/** Below this the demo contract could run out: about five visits, with 7 decimals. */
const LOW_POT = 1_500_0000000n

/** The demo contract gives each visit its USDC. If it is running out, a new test account buys more. */
async function fillPot(visit: Visit) {
  const balance = (who: string) => read<bigint>(payerOf(visit), { contract: net.usdc, method: 'balance', args: [address(who)] })
  if ((await balance(net.demo)) >= LOW_POT) return
  const payer = Keypair.random() // the test network gives each account its XLM only once
  await fund(payer.publicKey())
  await buyUsdc(payer, '9000', '500')
  await send(payer, pay(payer.publicKey(), net.demo, await balance(payer.publicKey())))
}

/** What happens in a purchase of the demo (`Scene` in contracts/demo). */
export type Scene = 'LastSpot' | 'NoDelivery' | 'NobodyCame'

/** Test XLM first. Then one transaction gives Emily her USDC and sets up her purchase. */
export const prepare = async (visit: Visit): Promise<number> => (await setUp(visit, 'LastSpot')).value as number

export async function setUp(visit: Visit, scene: Scene) {
  await warmUp(visit)
  await fillPot(visit)
  const call = { contract: net.demo, method: 'prepare', args: [address(emilyOf(visit)), variant(scene)] }
  // Two visits at the same moment can aim at the same purchase number. The
  // network then rejects the second one, and trying again gives it the next.
  // Waiting a different time each keeps a crowd from colliding again and again.
  for (let tries = 1; ; tries++) {
    try {
      return await send(Keypair.fromSecret(visit.secret), call)
    } catch (error) {
      // Without an answer it may be done, and another one would set up a second purchase.
      if (tries === 10 || error instanceof Unsure) throw error
      await new Promise((done) => setTimeout(done, Math.random() * 3000))
    }
  }
}

function callFor(step: Step, id: number, emily: string): Call {
  const nestra = (method: string, ...args: Call['args']) => ({ contract: net.nestra, method, args: [u32(id), ...args] })
  switch (step) {
    case 'deposited': return nestra('take', u32(0), u32(EMILY), address(emily), i128(EMILY_DEPOSIT))
    case 'closed': return nestra('settle')
    case 'refunded': case 'returned': return nestra('claim', address(emily))
    case 'ready': return { contract: net.demo, method: 'ready', args: [u32(id)] }
    case 'reported': return nestra('dispute', address(emily))
    case 'picked': return nestra('confirm', address(emily))
    case 'none': case 'undone': throw new Error('nothing to send')
  }
}

/** Does the step on the network and returns its transaction. */
export async function advance(visit: Visit, step: Step): Promise<string> {
  const call = callFor(step, visit.id!, emilyOf(visit))
  // Paying in, reporting and confirming need her approval. Anyone can send the rest.
  if (visit.account && ['deposited', 'reported', 'picked'].includes(step)) return sendAs(visit.account, visit.secret, call, step === 'deposited' ? pay(visit.account.address, net.nestra, EMILY_DEPOSIT) : undefined)
  return (await send(Keypair.fromSecret(visit.secret), call)).hash
}

/** The automatic people finish too, and their USDC goes back for the next visits. */
export async function finish(visit: Visit) {
  const payer = Keypair.fromSecret(visit.secret)
  await send(payer, { contract: net.demo, method: 'finish', args: [u32(visit.id!)] })
  await send(payer, { contract: net.demo, method: 'tidy', args: [] })
}

/** Where Emily stands, as the contract tells it. */
export async function readStep(visit: Visit): Promise<Step> {
  const emily = emilyOf(visit)
  const ask = <T>(method: string, ...args: Call['args']) => read<T>(payerOf(visit), { contract: net.nestra, method, args: [u32(visit.id!), ...args] })
  const [campaign, quote, waiting] = await Promise.all([
    ask<Campaign>('get'),
    ask<bigint>('quote'),
    // What she would get back right now. The contract says no when it is nothing.
    ask<bigint>('claim', address(emily)).catch((error) => { if (error instanceof NoAnswer) return 0n; throw error }),
  ])
  const seat = campaign.shared[0]!.seats[EMILY]!
  const joined = seat.buyer === emily
  // The screens show our own sums. If the contract ever disagreed, we stop.
  // One that nobody bought in time has no price.
  if (campaign.status[0] !== 'Failed' && quote !== withFee(snapshot(joined).price)) throw new Error(`the contract says ${quote}`)
  if (!joined) return 'none'
  if (campaign.status[0] === 'Open') return 'deposited'
  if (seat.state === PAID) return 'picked'
  // Everything she put in comes back: nobody delivered, the arbiter agreed with her, or nobody decided in time.
  if (seat.returned + waiting === seat.limit) return waiting ? 'undone' : 'returned'
  if (seat.state === DISPUTED) return 'reported'
  if (seat.returned === 0n) return 'closed'
  return campaign.review_until === 0n ? 'refunded' : 'ready'
}
