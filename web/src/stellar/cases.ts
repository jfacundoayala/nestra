import { Keypair } from '@stellar/stellar-sdk'
import type { CaseTold, FailedCase } from '../purchase/cases'
import { SARAH_DEPOSIT, MIKE_DEPOSIT, EMILY_DEPOSIT } from '../purchase/demo'
import { quiet } from '../purchase/doing'
import type { Money } from '../purchase/money'
import { address, i128, net, read, send, u32, type Call } from './client'
import { patience } from './patience'
import { setUp } from './visit'
import { newKey } from './who'

/** The purchases that go wrong, for real: the contract gives the money back (rule W5). */

/** Order of the automatic people in the demo contract. */
const [SARAH, MIKE, SIGN_SHOP, MAKER] = [1, 2, 3, 4]
const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000))
/** The longest a deadline can take to be seen. In a normal run it is about 20 seconds. */
const DEADLINE = 60_000

/** `say`: the operation under way, whenever there is one. While it only waits for the deadline, there is none. */
export async function runCase(which: FailedCase, tell: (told: CaseTold) => void | Promise<void>, say = quiet): Promise<void> {
  // A throwaway account of its own, so it never touches the visitor's purchase.
  const secret = newKey()
  const key = Keypair.fromSecret(secret)
  const me = key.publicKey()
  const started = await setUp({ nestra: net.nestra, demo: net.demo, secret, links: {} }, which, say)
  const purchase = started.value as number
  // Whoever listens may ask the contract about it before the next line.
  await tell({ hash: started.hash, purchase })
  const id = u32(purchase)
  const { cast } = await read<{ cast: string[] }>(me, { contract: net.demo, method: 'get_stage', args: [] })

  /** Deadlines here last seconds. Asks until the contract would give the answer we wait for, and only then sends it. `allowed` hears of it once. */
  async function whenAllowed(call: Call, allowed: () => void, expected?: Money) {
    const more = patience(DEADLINE)
    let known = false
    for (;;) {
      try {
        const answer = await read(me, call)
        if (expected !== undefined && answer !== expected) throw new Error(`${call.method}: ${answer} for now`)
        if (!known) allowed()
        known = true
        return await send(key, call)
      } catch (error) {
        if (!more()) throw error
        await wait(2)
      }
    }
  }
  /** Once a purchase closes, `claim` already gives back the unspent part. `all` waits for the whole deposit. */
  const moneyBack = async (who: string, allowed = () => {}, all?: Money): Promise<CaseTold> => {
    const { hash, value } = await whenAllowed({ contract: net.nestra, method: 'claim', args: [id, address(who)] }, allowed, all)
    return { hash, amount: value as bigint }
  }

  if (which === 'NoDelivery') {
    // The contract would give it all back, so the deadline is past. That is news before the refund is sent.
    tell(await moneyBack(me, () => { tell({}); say('doingBack', { amount: EMILY_DEPOSIT }) }, EMILY_DEPOSIT))
  } else {
    tell({ hash: (await whenAllowed({ contract: net.nestra, method: 'settle', args: [id] }, () => say('doingClose'))).hash })
    tell(await moneyBack(cast[SARAH]!, () => say('doingBackTo', { amount: SARAH_DEPOSIT, who: 'Sarah' }), SARAH_DEPOSIT))
    tell(await moneyBack(cast[MIKE]!, () => say('doingBackTo', { amount: MIKE_DEPOSIT, who: 'Mike' }), MIKE_DEPOSIT))
  }

  // The rest get theirs too, and the demo's USDC goes back for the next visits.
  void (async () => {
    for (const who of which === 'NoDelivery' ? [SARAH, MIKE, SIGN_SHOP, MAKER] : [SIGN_SHOP, MAKER]) await moneyBack(cast[who]!)
    const left = await read<bigint>(me, { contract: net.usdc, method: 'balance', args: [address(me)] })
    await send(key, { contract: net.usdc, method: 'transfer', args: [address(me), address(net.demo), i128(left)] })
    await send(key, { contract: net.demo, method: 'tidy', args: [] })
  })().catch(console.error)
}
