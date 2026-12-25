import { createEd25519Signer } from '@x402/stellar'
import { ExactStellarScheme } from '@x402/stellar/exact/facilitator'
import { net } from '../src/stellar/client'
import { secret } from './agent-server'

/** The x402 facilitator. It checks a payment and sends it with the server's key, which pays the fee. */
export const NETWORK = 'stellar:testnet'
const signer = createEd25519Signer(secret, NETWORK)
export const x402 = new ExactStellarScheme([signer], {
  rpcConfig: { url: net.rpc, horizonUrl: new URL(net.friendbot).hostname === 'localhost' ? 'http://localhost:8000' : undefined },
  // The first payment to a mailbox also pays for storing its balance.
  maxTransactionFeeStroops: 5_000_000,
  inclusionFeeStroops: 10_000,
})
