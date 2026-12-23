import { Keypair } from '@stellar/stellar-sdk'
import type { CaseTold, FailedCase } from '../purchase/cases'
import { SARAH_DEPOSIT, MIKE_DEPOSIT, EMILY_DEPOSIT } from '../purchase/demo'
import type { Money } from '../purchase/money'
import { address, i128, net, read, send, u32, type Call } from './client'
import { newKey, setUp } from './visit'

/** The purchases that go wrong, for real: the contract gives the money back (rule W5). */

/** Order of the automatic people in the demo contract. */
const [SARAH, MIKE, SIGN_SHOP, MAKER] = [1, 2, 3, 4]
const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000))

export async function runCase(which: FailedCase, tell: (told: CaseTold) => void): Promise<void> {
  // A throwaway account of its own, so it never touches the visitor's purchase.
  const secret = newKey()
  const key = Keypair.fromSecret(secret)
  const me = key.publicKey()
  const started = await setUp({ nestra: net.nestra, demo: net.demo, secret, links: {} }, which)
  tell({ hash: started.hash })
  const id = u32(started.value as number)
  const { cast } = await read<{ cast: string[] }>(me, { contract: net.demo, method: 'get_stage', args: [] })

  /** Deadlines here last seconds. Asks until the contract would give the answer we wait for, and only then sends it. */
  async function whenAllowed(call: Call, expected?: Money) {
    for (let tries = 1; ; tries++) {
      try {
        const answer = await read(me, call)
        if (expected !== undefined && answer !== expected) throw new Error(`${call.method}: ${answer} for now`)
        return await send(key, call)
      } catch (error) {
        if (tries === 30) throw error
        await wait(2)
      }
    }
  }
  /** Once a purchase closes, `claim` already gives back the unspent part. `all` waits for the whole deposit. */
  const moneyBack = async (who: string, all?: Money): Promise<CaseTold> => {
    const { hash, value } = await whenAllowed({ contract: net.nestra, method: 'claim', args: [id, address(who)] }, all)
    return { hash, amount: value as bigint }
  }

  if (which === 'NoDelivery') {
    const back = await moneyBack(me, EMILY_DEPOSIT)
    tell({})
    tell(back)
  } else {
    tell({ hash: (await whenAllowed({ contract: net.nestra, method: 'settle', args: [id] })).hash })
    tell(await moneyBack(cast[SARAH]!, SARAH_DEPOSIT))
    tell(await moneyBack(cast[MIKE]!, MIKE_DEPOSIT))
  }

  // The rest get theirs too, and the demo's USDC goes back for the next visits.
  void (async () => {
    for (const who of which === 'NoDelivery' ? [SARAH, MIKE, SIGN_SHOP, MAKER] : [SIGN_SHOP, MAKER]) await moneyBack(cast[who]!)
    const left = await read<bigint>(me, { contract: net.usdc, method: 'balance', args: [address(me)] })
    await send(key, { contract: net.usdc, method: 'transfer', args: [address(me), address(net.demo), i128(left)] })
    await send(key, { contract: net.demo, method: 'tidy', args: [] })
  })().catch(console.error)
}
