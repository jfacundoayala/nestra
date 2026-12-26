import { base64URLStringToBuffer, bufferToBase64URLString } from '@simplewebauthn/browser'
import { Address, hash, Horizon, scValToNative, StrKey, TransactionBuilder, xdr } from '@stellar/stellar-sdk'
import { EMILY } from '../purchase/demo'
import { net, records, symbol, u32, written } from './client'
import type { Campaign } from './contract'

/**
 * Opening the account on another device, or after clearing the browser (rule
 * W7), with no server or list of ours to ask. The address of an account comes
 * from its fingerprint and from the throwaway key that created it. So the public
 * half of that key travels inside the fingerprint's own record, which the phone
 * keeps and copies to the person's other devices.
 */

const bytes = (text: string) => new Uint8Array(base64URLStringToBuffer(text))
const hex = (data: Uint8Array) => Array.from(data, (byte) => byte.toString(16).padStart(2, '0')).join('')

/** What goes in the fingerprint's record when it is made. */
export const markOf = (creator: string) => bufferToBase64URLString(StrKey.decodeEd25519PublicKey(creator).slice().buffer)

/** Who created the account. A record without our mark says nothing. */
export function creatorIn(mark?: string): string | undefined {
  const key = mark ? bytes(mark) : undefined
  return key?.length === 32 ? StrKey.encodeEd25519PublicKey(key) : undefined
}

/** The address Stellar gives to the account that `creator` makes for this fingerprint. */
export function addressFor(creator: string, credential: string): string {
  const from = new xdr.ContractIdPreimageFromAddress({ address: new Address(creator).toScAddress(), salt: hash(bytes(credential)) })
  const id = new xdr.HashIdPreimageContractId({ networkId: hash(net.passphrase), contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(from) })
  return StrKey.encodeContract(hash(xdr.HashIdPreimage.envelopeTypeContractId(id).toXdr()))
}

/** How that account was created, from Stellar's public history. The library checks it all again before using the account. */
export async function birthOf(creator: string, credential: string) {
  const history = new Horizon.Server(net.history, { allowHttp: net.history.startsWith('http://localhost') })
  const { records: sent } = await history.transactions().forAccount(creator).order('asc').limit(200).call()
  const salt = hex(hash(bytes(credential)))
  for (const { envelope_xdr, hash: creationTransactionHash, ledger_attr: creationLedger } of sent) {
    const transaction = TransactionBuilder.fromXdr(envelope_xdr, net.passphrase)
    if ('innerTransaction' in transaction) continue
    for (const operation of transaction.operations) {
      if (operation.type !== 'invokeHostFunction' || operation.func.type !== 'hostFunctionTypeCreateContractV2') continue
      const { contractIdPreimage: from, constructorArgs, executable } = operation.func.createContractV2
      if (from.type !== 'contractIdPreimageFromAddress' || executable.type !== 'contractExecutableWasm') continue
      if (hex(from.fromAddress.salt.toBytes()) !== salt) continue
      const [[, , key]] = scValToNative(constructorArgs[0]!) as [[string, string, Uint8Array]]
      return {
        publicKey: new Uint8Array(key.slice(0, 65)), // the name of the fingerprint comes after it
        creationTransactionHash,
        creationLedger,
        birthWasmHash: hex(executable.wasmHash.toBytes()),
        birthConstructorArgsHash: hex(hash(xdr.ScVal.scvVec([...constructorArgs]).toXdr())),
      }
    }
  }
}

/** The most the network gives in one answer. */
const AT_ONCE = 200

/** The newest purchase that fits. The contract keeps them all, so it is the one we ask, some at a time. */
export async function newestPurchase(fits: (purchase: Campaign) => boolean, atOnce = AT_ONCE): Promise<number | undefined> {
  for (let next = await written<number>(net.nestra, 'Next') ?? 0; next > 0; next -= atOnce) {
    const ids = Array.from({ length: Math.min(next, atOnce) }, (_, i) => next - 1 - i)
    const purchases = await records<[string, number], Campaign>(net.nestra, ids.map((id) => xdr.ScVal.scvVec([symbol('Campaign'), u32(id)])))
    const found = purchases.filter(([, purchase]) => fits(purchase))
    if (found.length) return Math.max(...found.map(([[, id]]) => id))
  }
}

/** The newest purchase of the demo where this account has the last spot. */
export const findPurchase = (who: string) => newestPurchase(({ supplier, shared }) => supplier === net.demo && shared[0]?.seats[EMILY]?.buyer === who)
