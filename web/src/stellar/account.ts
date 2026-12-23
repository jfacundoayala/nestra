import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { contract, Keypair } from '@stellar/stellar-sdk'
import { IndexedDBStorage, SmartAccountKit } from 'smart-account-kit'
import type { Account } from '../store'
import { net, type Call } from './client'
import { addressFor, birthOf, creatorIn, markOf } from './find'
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
    // The fingerprint's record says who created the account, so another device can find it.
    webAuthn: {
      startAuthentication,
      startRegistration: ({ optionsJSON }) => startRegistration({ optionsJSON: { ...optionsJSON, user: { ...optionsJSON.user, id: markOf(Keypair.fromSecret(payer).publicKey()) } } }),
    },
  })
  kits.set(payer, kit)
  return kit
}

export async function createAccount(payer: string): Promise<Account> {
  const made = await kitFor(payer).createWallet('NESTRA', 'NESTRA', { autoSubmit: true })
  if (!made.submitResult?.success) throw made.submitResult?.error ?? new Error('the account was not created')
  return { address: made.contractId, credential: made.credentialId }
}

/** That fingerprint has no NESTRA account behind it. */
export class NoAccount extends Error { override name = 'NoAccount' }

/** Opens on this device an account made on another one (rule W7). The library checks how it was born and whose it is. */
export async function findAccount(payer: string): Promise<Account> {
  const kit = kitFor(payer)
  const { credentialId, rawResponse } = await kit.authenticatePasskey()
  const creator = creatorIn(rawResponse.response.userHandle)
  const birth = creator && await birthOf(creator, credentialId)
  if (!birth) throw new NoAccount()
  const contractId = addressFor(creator, credentialId)
  await storage.save({ ...birth, credentialId, contractId, createdAt: Date.now(), isPrimary: true, deploymentStatus: 'deployed' })
  await kit.connectWallet({ credentialId, contractId })
  return { address: contractId, credential: credentialId }
}

/** The person approves with their fingerprint; the payer key covers the network. `money` is what the screen said this does with their USDC. */
export async function sendAs(account: Account, payer: string, asked: Call, money?: Call): Promise<string> {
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
  assertIsWhatWasTapped(call.simulationData.result.auth, { who: account.address, call: asked, money })
  const result = await kit.signAndSubmit(call)
  if (!result.success) throw result.error ?? new Error(`${method} was not sent`)
  return result.hash
}
