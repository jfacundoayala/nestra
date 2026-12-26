import { Keypair } from '@stellar/stellar-sdk'
import { unnoted } from '../pending'
import { EMILY, EMILY_DEPOSIT, snapshot } from '../purchase/demo'
import { EMILY_DOES, quiet, type Say } from '../purchase/doing'
import { withFee } from '../purchase/money'
import { DISPUTED, PAID } from '../purchase/states'
import type { Step, Visit } from '../store'
import { createAccount, findAccount, sendAs } from './account'
import { address, buyUsdc, chargedFor, fund, i128, net, read, send, u32, variant, type Call } from './client'
import { pay, type Campaign } from './contract'
import { findPurchase } from './find'
import { refused } from './refused'
import { sendInTurn } from './turn'
import { buyerOf, payerOf } from './who'

export { happened } from './client'
export { newKey } from './who'

/** Emily's visit: her test account, her own purchase and each step she takes. */

/** Asks for the test XLM early, so nobody waits for it later. */
export const warmUp = (visit: Visit, say = quiet) => fund(payerOf(visit), () => say('doingXlm'))

export async function makeAccount(visit: Visit, say: Say) {
  await warmUp(visit, say)
  return createAccount(visit.secret, say)
}

/** The account they already have, and the purchase it is in. */
export async function openKnown(visit: Visit, say: Say) {
  const [account] = await Promise.all([findAccount(visit.secret, say), warmUp(visit)])
  const known: Visit = { ...visit, account, id: await findPurchase(account.address), links: {} }
  if (known.id === undefined) return { visit: known, step: 'none' as const }
  const { step, reviewUntil } = await readStep(known)
  return { visit: { ...known, reviewUntil }, step }
}

/** What her steps cost her in network fees. */
export const networkCost = async (visit: Visit) => (await Promise.all(Object.values(visit.links).map(chargedFor))).reduce((sum, one) => sum + one, 0n)

/** Below this the demo contract could run out: about five visits, with 7 decimals. */
const LOW_POT = 1_500_0000000n

/** What `prepare` of the demo hands out in one visit: 284.72. */
const VISIT_USDC = 284_7200000n

/**
 * The demo contract gives each visit its USDC. If it is running out, a new test
 * account buys more. If that fails, the visit goes on while there is enough.
 */
async function fillPot(visit: Visit, say: Say) {
  const balance = (who: string) => read<bigint>(payerOf(visit), { contract: net.usdc, method: 'balance', args: [address(who)] })
  const pot = await balance(net.demo)
  if (pot >= LOW_POT) return
  say('doingMoreUsdc')
  try {
    const payer = Keypair.random() // the test network gives each account its XLM only once
    await fund(payer.publicKey())
    await buyUsdc(payer, '9000', '500')
    await send(payer, pay(payer.publicKey(), net.demo, await balance(payer.publicKey())))
  } catch (error) {
    if (pot < VISIT_USDC) throw error
    console.error(error)
  }
}

/** What happens in a purchase of the demo (`Scene` in contracts/demo). */
export type Scene = 'LastSpot' | 'NoDelivery' | 'NobodyCame'

/** Test XLM first. Then one transaction gives Emily her USDC and sets up her purchase. */
export const prepare = async (visit: Visit): Promise<number> => (await setUp(visit, 'LastSpot')).value as number

export async function setUp(visit: Visit, scene: Scene, say = quiet) {
  await warmUp(visit, say)
  await fillPot(visit, say)
  say('doingOrder')
  const call = { contract: net.demo, method: 'prepare', args: [address(buyerOf(visit)), variant(scene)] }
  return sendInTurn(Keypair.fromSecret(visit.secret), () => call)
}

function callFor(step: keyof typeof EMILY_DOES, id: number, emily: string): Call {
  const nestra = (method: string, ...args: Call['args']) => ({ contract: net.nestra, method, args: [u32(id), ...args] })
  switch (step) {
    case 'deposited': return nestra('take', u32(0), u32(EMILY), address(emily), i128(EMILY_DEPOSIT))
    case 'closed': return nestra('settle')
    case 'refunded': case 'returned': return nestra('claim', address(emily))
    case 'ready': return { contract: net.demo, method: 'ready', args: [u32(id)] }
    case 'reported': return nestra('dispute', address(emily))
    case 'picked': return nestra('confirm', address(emily))
  }
}

/** Does the step on the network and returns its transaction. `note` writes it down before it leaves. */
export async function advance(visit: Visit, step: keyof typeof EMILY_DOES, say = quiet, note = unnoted): Promise<string> {
  const call = callFor(step, visit.id!, buyerOf(visit))
  const leaving = note(call, step, visit.id!, buyerOf(visit))
  const { doing, values, signed } = EMILY_DOES[step]
  // Paying in, reporting and confirming need her approval. Anyone can send the rest.
  if (visit.account && signed) return sendAs(visit.account, visit.secret, call, { money: step === 'deposited' ? pay(visit.account.address, net.nestra, EMILY_DEPOSIT) : undefined, doing, values, say, leaving })
  // She may have taken her change before the purchase came undone, or it came undone with the page open. The contract says how much is left.
  say(doing, call.method === 'claim' ? { amount: await read<bigint>(payerOf(visit), call) } : values)
  return (await send(Keypair.fromSecret(visit.secret), call, { leaving })).hash
}

/** The automatic people finish too. Then their USDC goes back for the next visits, and nobody waits for that. */
export async function finish(visit: Visit) {
  const payer = Keypair.fromSecret(visit.secret)
  await send(payer, { contract: net.demo, method: 'finish', args: [u32(visit.id!)] })
  void send(payer, { contract: net.demo, method: 'tidy', args: [] }).catch(console.error)
}

/** The purchase closed before she paid in, so she can never join it. Her spot and the closing come from the same answer. */
export async function shut(visit: Visit): Promise<boolean> {
  const { shared, status, deadline } = await read<Campaign>(payerOf(visit), { contract: net.nestra, method: 'get', args: [u32(visit.id!)] })
  return shared[0]!.seats[EMILY]!.buyer !== buyerOf(visit) && (status[0] !== 'Open' || Date.now() >= Number(deadline) * 1000)
}

/** Where Emily stands and until when she can report a problem, as the contract tells it. */
export async function readStep(visit: Visit): Promise<{ step: Step; reviewUntil?: number }> {
  const emily = buyerOf(visit)
  const ask = <T>(method: string, ...args: Call['args']) => read<T>(payerOf(visit), { contract: net.nestra, method, args: [u32(visit.id!), ...args] })
  const [campaign, quote, waiting] = await Promise.all([
    ask<Campaign>('get'),
    ask<bigint>('quote'),
    // What she would get back right now. The contract says no when it is nothing.
    ask<bigint>('claim', address(emily)).catch(refused(0n)),
  ])
  const joined = campaign.shared[0]!.seats[EMILY]!.buyer === emily
  // The screens show our own sums. If the contract ever disagreed, we stop.
  // One that nobody bought in time has no price.
  if (campaign.status[0] !== 'Failed' && quote !== withFee(snapshot(joined).price)) throw new Error(`the contract says ${quote}`)
  return { step: joined ? stepOf(campaign, waiting) : 'none', reviewUntil: Number(campaign.review_until) || undefined }
}

/** `waiting`: what would come back to her right now. */
function stepOf(campaign: Campaign, waiting: bigint): Step {
  const seat = campaign.shared[0]!.seats[EMILY]!
  if (campaign.status[0] === 'Open') return 'deposited'
  // Once the time to report is over, anyone can have the shop paid, even before she takes her change.
  if (seat.state === PAID) return waiting ? 'closed' : 'picked'
  // Everything she put in comes back: nobody delivered, the arbiter agreed with her, or nobody decided in time.
  if (seat.returned + waiting === seat.limit) return waiting ? 'undone' : 'returned'
  if (seat.state === DISPUTED) return 'reported'
  if (seat.returned === 0n) return 'closed'
  return campaign.review_until === 0n ? 'refunded' : 'ready'
}
