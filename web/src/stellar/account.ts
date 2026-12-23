import { contract, Keypair } from '@stellar/stellar-sdk'
import { IndexedDBStorage, SmartAccountKit } from 'smart-account-kit'
import type { Account } from '../store'
import { net, type Call } from './client'
import { assertIsWhatWasTapped } from './guard'

/**
 * The person's NESTRA account: a contract that only obeys their fingerprint or
 * face. The browser's throwaway key pays the network, and nothing else: it
 * cannot move the person's money.
 */
const storage = new IndexedDBStorage()
const kits = new Map<string, SmartAccountKit>()

function kitFor(payer: string): SmartAccountKit {
  const kit = kits.get(payer) ?? new SmartAccountKit({
    rpcUrl: net.rpc,
    networkPassphrase: net.passphrase,
    accountWasmHash: net.accountWasm,
    webauthnVerifierAddress: net.fingerprintVerifier,
    deployerSecret: payer,
    rpName: 'NESTRA',
    indexerUrl: false,
    storage,
  })
  kits.set(payer, kit)
  return kit
}

export async function createAccount(payer: string): Promise<Account> {
  const made = await kitFor(payer).createWallet('NESTRA', 'NESTRA', { autoSubmit: true })
  if (!made.submitResult?.success) throw made.submitResult?.error ?? new Error('the account was not created')
  return { address: made.contractId, credential: made.credentialId }
}

/** The person approves with their fingerprint; the payer key covers the network. `pays` is the USDC the screen said would leave. */
export async function sendAs(account: Account, payer: string, asked: Call, pays: bigint): Promise<string> {
  const { contract: contractId, method, args } = asked
  const kit = kitFor(payer)
  if (kit.contractId !== account.address) await kit.connectWallet({ credentialId: account.credential, contractId: account.address })
  const call = await contract.AssembledTransaction.build<unknown>({
    contractId, method, args,
    rpcUrl: net.rpc,
    networkPassphrase: net.passphrase,
    publicKey: Keypair.fromSecret(payer).publicKey(),
    parseResultXdr: (value) => value,
  })
  assertIsWhatWasTapped(call.simulationData.result.auth, { who: account.address, call: asked, usdc: net.usdc, pays })
  const result = await kit.signAndSubmit(call)
  if (!result.success) throw result.error ?? new Error(`${method} was not sent`)
  return result.hash
}
