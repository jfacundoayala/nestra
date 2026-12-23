import { Address, nativeToScVal, xdr } from '@stellar/stellar-sdk'
import type { Call } from './client'

/** What the person tapped: who approves, the call, and the USDC that leaves their account with it. */
export interface Tapped { who: string; call: Call; usdc: string; pays: bigint }

/** Something asked the person to approve another thing. The screen tells this apart from a failed connection. */
export class NotWhatWasTapped extends Error {
  override name = 'NotWhatWasTapped'
}

const invocation = ({ contract, method, args }: Call, subInvocations: xdr.SorobanAuthorizedInvocation[] = []) =>
  new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
      new xdr.InvokeContractArgs({ contractAddress: new Address(contract).toScAddress(), functionName: method, args }),
    ),
    subInvocations,
  })

function approver(credentials: xdr.SorobanCredentials): string | undefined {
  if (credentials.type === 'sorobanCredentialsAddress') return Address.fromScAddress(credentials.address.address).toString()
  if (credentials.type === 'sorobanCredentialsAddressV2') return Address.fromScAddress(credentials.addressV2.address).toString()
}

/**
 * Runs just before the fingerprint. What will be signed comes from the network's
 * answer, so we build here what it should say and compare every byte: same
 * contract, same purchase, same amount, same destination and nothing else.
 * If anything differs we refuse; there is no "continue anyway" (rule W3).
 */
export function assertIsWhatWasTapped(asked: readonly xdr.SorobanAuthorizationEntry[], { who, call, usdc, pays }: Tapped): void {
  const transfer = { contract: usdc, method: 'transfer', args: [who, call.contract].map((a) => nativeToScVal(a, { type: 'address' })).concat(nativeToScVal(pays, { type: 'i128' })) }
  const expected = invocation(call, pays > 0n ? [invocation(transfer)] : []).toXdr('base64')
  const [only, ...more] = asked
  if (!only || more.length) throw new NotWhatWasTapped(`${asked.length} approvals instead of one`)
  if (approver(only.credentials) !== who) throw new NotWhatWasTapped('the approval is for another account')
  if (only.rootInvocation.toXdr('base64') !== expected) throw new NotWhatWasTapped(`not the ${call.method} that was tapped`)
}
