import type { Keypair } from '@stellar/stellar-sdk'
import { send, Unsure, type Call } from './client'

/**
 * Sends something that starts a purchase. Two people at the same moment can aim at the
 * same purchase number. The network then rejects the second one, and trying again gives
 * it the next. Waiting a different time each keeps a crowd from colliding again and again.
 */
export async function sendInTurn(signer: Keypair, call: () => Call) {
  for (let tries = 1; ; tries++) {
    try {
      return await send(signer, call())
    } catch (error) {
      // Without an answer it may be done, and another one would set up a second purchase.
      if (tries === 10 || error instanceof Unsure) throw error
      await new Promise((done) => setTimeout(done, Math.random() * 3000))
    }
  }
}
