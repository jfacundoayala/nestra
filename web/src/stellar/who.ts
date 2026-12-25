import { Keypair } from '@stellar/stellar-sdk'
import type { Visit } from '../store'

/** Who acts in a visit. The key of the browser pays the network fees, also when there is a NESTRA account. */

export const newKey = () => Keypair.random().secret()
export const addressOf = (secret: string) => Keypair.fromSecret(secret).publicKey()
export const payerOf = (visit: Visit) => addressOf(visit.secret)
/** Who the person is in the contract: their NESTRA account or, without one, the browser's key. */
export const buyerOf = (visit: Visit) => visit.account?.address ?? payerOf(visit)
