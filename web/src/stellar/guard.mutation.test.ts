import { Address, nativeToScVal, StrKey, xdr } from '@stellar/stellar-sdk'
import { expect, test } from 'vitest'
import { assertIsWhatWasTapped, NotWhatWasTapped, type Tapped } from './guard'

const contract = (n: number) => StrKey.encodeContract(new Uint8Array(32).fill(n))
const [nestra, emily] = [contract(11), contract(13)]
const args = [nativeToScVal(9, { type: 'u32' }), nativeToScVal(emily, { type: 'address' })]
const root = new xdr.SorobanAuthorizedInvocation({
  function: new xdr.SorobanAuthorizedFunctionContractFn(new xdr.InvokeContractArgs({ contractAddress: new Address(nestra).toScAddress(), functionName: 'confirm', args })),
  subInvocations: [],
})
const credentials = () => new xdr.SorobanAddressCredentials({ address: new Address(emily).toScAddress(), nonce: 7n, signatureExpirationLedger: 0, signature: xdr.ScVal.scvVoid() })
const tapped: Tapped = { who: emily, call: { contract: nestra, method: 'confirm', args } }

test('W3: an approval written in the newer address form is read the same', () => {
  const entry = new xdr.SorobanAuthorizationEntry({ credentials: xdr.SorobanCredentials.sorobanCredentialsAddressV2(credentials()), rootInvocation: root })
  expect(() => assertIsWhatWasTapped([entry], tapped)).not.toThrow()
})

test('W3: an approval by the account that sends the transaction is refused as another account', () => {
  const entry = new xdr.SorobanAuthorizationEntry({ credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(), rootInvocation: root })
  expect(() => assertIsWhatWasTapped([entry], tapped)).toThrow(NotWhatWasTapped)
  expect(() => assertIsWhatWasTapped([entry], tapped)).toThrow('another account')
})
