import { waitUntil } from '@vercel/functions'
import { EMILY } from '../src/purchase/demo'
import { address, fund, net, send, u32 } from '../src/stellar/client'
import type { Order } from '../src/stellar/contract'
import { refused } from '../src/stellar/refused'
import { finish } from '../src/stellar/visit'
import { proof, usdc } from './agent-answers'
import { act, ask, campaignOf, inLine, payer, secret } from './agent-server'

/** What happens after a spot is taken. The purchase closes, the change goes back and the made-up shop delivers. */
/**
 * The made-up shop has it ready and the other people pick theirs up. It happens
 * after we answer, and `waitUntil` keeps the server awake. Without this step the
 * owner could not confirm, so opening the order again also tries it again.
 */
const getReady = (purchase: number) => waitUntil(inLine(async () => {
  let ours = false
  for (let tries = 1; ; tries++) {
    try {
      await fund(payer.publicKey())
      if ((await campaignOf(purchase))?.review_until === 0n) {
        ours = true
        await send(payer, { contract: net.demo, method: 'ready', args: [u32(purchase)] })
      } else if (!ours) return // another visit to the same order did it while this one waited
      return await finish({ id: purchase, nestra: net.nestra, demo: net.demo, secret, links: {} })
    } catch (error) {
      if (tries === 3) throw error
      await new Promise((done) => setTimeout(done, 1000 * tries))
    }
  }
}).catch(console.error))

/** Closes the purchase, which is now full, and sends the change back. Anyone can do it, so it is safe to repeat. */
export async function sendChange({ purchase }: Order, mailbox: string): Promise<Record<string, string>> {
  try {
    if ((await campaignOf(purchase))?.status[0] === 'Open') await act({ contract: net.nestra, method: 'settle', args: [u32(purchase)] })
    // The change and, if the purchase came undone, all the rest. The contract says no when it is nothing.
    const waiting = await ask<bigint>(net.nestra, 'claim', u32(purchase), address(mailbox)).catch(refused(0n))
    const sent = waiting > 0n && (await act({ contract: mailbox, method: 'collect', args: [] }))
    const now = (await campaignOf(purchase))!
    const { returned, limit } = now.shared[0]!.seats[EMILY]!
    if (now.review_until === 0n && returned < limit) getReady(purchase)
    return sent ? { change: usdc(sent.value as bigint), changeSent: proof('tx', sent.hash) } : { change: 'already sent to your refund address' }
  } catch (error) {
    console.error(error)
    return { change: 'not sent yet. Open this same link again to get it.' }
  }
}
