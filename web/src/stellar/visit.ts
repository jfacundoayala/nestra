import { Keypair } from '@stellar/stellar-sdk'
import { CARO, CARO_DEPOSIT, snapshot } from '../purchase/demo'
import { withFee } from '../purchase/money'
import type { Step, Visit } from '../store'
import { createAccount, sendAs } from './account'
import { address, buyUsdc, fund, i128, net, read, send, u32, variant, type Call } from './client'

/** Caro's visit: her test account, her own purchase and each step she takes. */

/** The parts of the contract's `Campaign` that the screens need. */
interface Campaign {
  status: [string, ...unknown[]]
  review_until: bigint
  shared: { seats: { buyer?: string | null; returned: bigint; state: number }[] }[]
}
/** `OrderState` in the contract. */
const DISPUTED = 1
const PAID = 2

export const newKey = () => Keypair.random().secret()
const payerOf = (visit: Visit) => Keypair.fromSecret(visit.secret).publicKey()
/** Who Caro is in the contract: her NESTRA account or, without one, the browser's key. */
export const caroOf = (visit: Visit) => visit.account?.address ?? payerOf(visit)

/** Asks for the test XLM early, so nobody waits for it later. */
export const warmUp = (visit: Visit) => fund(payerOf(visit))

export async function makeAccount(visit: Visit) {
  await fund(payerOf(visit))
  return createAccount(visit.secret)
}

/** Below this the demo contract could run out: about five visits, with 7 decimals. */
const LOW_POT = 1_500_0000000n

/** The demo contract gives each visit its USDC. If it is running out, a new test account buys more. */
async function fillPot(visit: Visit) {
  const balance = (who: string) => read<bigint>(payerOf(visit), { contract: net.usdc, method: 'balance', args: [address(who)] })
  if ((await balance(net.demo)) >= LOW_POT) return
  const payer = Keypair.random() // the test network gives each account its XLM only once
  await fund(payer.publicKey())
  await buyUsdc(payer, '9000', '500')
  const args = [address(payer.publicKey()), address(net.demo), i128(await balance(payer.publicKey()))]
  await send(payer, { contract: net.usdc, method: 'transfer', args })
}

/** What happens in a purchase of the demo (`Scene` in contracts/demo). */
export type Scene = 'LastSpot' | 'NoDelivery' | 'NobodyCame'

/** Test XLM first. Then one transaction gives Caro her USDC and sets up her purchase. */
export const prepare = async (visit: Visit): Promise<number> => (await setUp(visit, 'LastSpot')).value as number

export async function setUp(visit: Visit, scene: Scene) {
  await warmUp(visit)
  await fillPot(visit)
  const call = { contract: net.demo, method: 'prepare', args: [address(caroOf(visit)), variant(scene)] }
  // Two visits at the same moment can aim at the same purchase number. The
  // network then rejects the second one, and trying again gives it the next.
  // Waiting a different time each keeps a crowd from colliding again and again.
  for (let tries = 1; ; tries++) {
    try {
      return await send(Keypair.fromSecret(visit.secret), call)
    } catch (error) {
      if (tries === 10) throw error
      await new Promise((done) => setTimeout(done, Math.random() * 3000))
    }
  }
}

function callFor(step: Step, id: number, caro: string): Call {
  const nestra = (method: string, ...args: Call['args']) => ({ contract: net.nestra, method, args: [u32(id), ...args] })
  switch (step) {
    case 'deposited': return nestra('take', u32(0), u32(CARO), address(caro), i128(CARO_DEPOSIT))
    case 'closed': return nestra('settle')
    case 'refunded': return nestra('claim', address(caro))
    case 'ready': return { contract: net.demo, method: 'ready', args: [u32(id)] }
    case 'reported': return nestra('dispute', address(caro))
    case 'picked': return nestra('confirm', address(caro))
    case 'none': throw new Error('nothing to send')
  }
}

/** Does the step on the network and returns its transaction. */
export async function advance(visit: Visit, step: Step): Promise<string> {
  const call = callFor(step, visit.id!, caroOf(visit))
  // Paying in, reporting and confirming need her approval. Anyone can send the rest.
  if (visit.account && ['deposited', 'reported', 'picked'].includes(step)) return sendAs(visit.account, visit.secret, call, step === 'deposited' ? CARO_DEPOSIT : 0n)
  return (await send(Keypair.fromSecret(visit.secret), call)).hash
}

/** The automatic people finish too, and their USDC goes back for the next visits. */
export async function finish(visit: Visit) {
  const payer = Keypair.fromSecret(visit.secret)
  await send(payer, { contract: net.demo, method: 'finish', args: [u32(visit.id!)] })
  await send(payer, { contract: net.demo, method: 'tidy', args: [] })
}

/** Where Caro stands, as the contract tells it. */
export async function readStep(visit: Visit): Promise<Step> {
  const caro = caroOf(visit)
  const ask = <T>(method: string) => read<T>(payerOf(visit), { contract: net.nestra, method, args: [u32(visit.id!)] })
  const [campaign, quote] = await Promise.all([ask<Campaign>('get'), ask<bigint>('quote')])
  const seat = campaign.shared[0]!.seats[CARO]!
  const joined = seat.buyer === caro
  // The screens show our own sums. If the contract ever disagreed, we stop.
  if (quote !== withFee(snapshot(joined).price)) throw new Error(`the contract says ${quote}`)
  if (!joined) return 'none'
  if (campaign.status[0] === 'Open') return 'deposited'
  if (seat.state === PAID) return 'picked'
  if (seat.state === DISPUTED) return 'reported'
  if (seat.returned === 0n) return 'closed'
  return campaign.review_until === 0n ? 'refunded' : 'ready'
}
