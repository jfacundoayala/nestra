import { Address, Keypair, nativeToScVal, StrKey, xdr } from '@stellar/stellar-sdk'
import { expect, test } from 'vitest'
import { assertIsWhatWasTapped, NotWhatWasTapped, type Tapped } from './guard'

const contract = (n: number) => StrKey.encodeContract(new Uint8Array(32).fill(n))
const [nestra, usdc, caro, thief] = [contract(1), contract(2), contract(3), contract(4)]
const address = (who: string) => nativeToScVal(who, { type: 'address' })
const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' })
const u32 = (n: number) => nativeToScVal(n, { type: 'u32' })

// Written by hand, without the code under test.
const node = (to: string, functionName: string, args: xdr.ScVal[], subInvocations: xdr.SorobanAuthorizedInvocation[] = []) =>
  new xdr.SorobanAuthorizedInvocation({
    function: new xdr.SorobanAuthorizedFunctionContractFn(new xdr.InvokeContractArgs({ contractAddress: new Address(to).toScAddress(), functionName, args })),
    subInvocations,
  })
const entry = (who: string, rootInvocation: xdr.SorobanAuthorizedInvocation) =>
  new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(new xdr.SorobanAddressCredentials({
      address: new Address(who).toScAddress(), nonce: 7n, signatureExpirationLedger: 0, signature: xdr.ScVal.scvVoid(),
    })),
    rootInvocation,
  })

const takeArgs = (purchase = 9, limit = 200_000_000n) => [u32(purchase), u32(0), u32(2), address(caro), i128(limit)]
const transfer = (to = nestra, amount = 200_000_000n, token = usdc) => node(token, 'transfer', [address(caro), address(to), i128(amount)])
const tapped: Tapped = { who: caro, usdc, pays: 200_000_000n, call: { contract: nestra, method: 'take', args: takeArgs() } }
const good = () => entry(caro, node(nestra, 'take', takeArgs(), [transfer()]))

test('W3: the deposit she tapped goes through', () => {
  expect(() => assertIsWhatWasTapped([good()], tapped)).not.toThrow()
})

test('W3: confirming moves no money from her account', () => {
  const args = [u32(9), address(caro)]
  const confirm: Tapped = { who: caro, usdc, pays: 0n, call: { contract: nestra, method: 'confirm', args } }
  expect(() => assertIsWhatWasTapped([entry(caro, node(nestra, 'confirm', args))], confirm)).not.toThrow()
  expect(() => assertIsWhatWasTapped([entry(caro, node(nestra, 'confirm', args, [transfer()]))], confirm)).toThrow(NotWhatWasTapped)
})

test.each<[string, xdr.SorobanAuthorizationEntry[]]>([
  ['another destination', [entry(caro, node(nestra, 'take', takeArgs(), [transfer(thief)]))]],
  ['more money', [entry(caro, node(nestra, 'take', takeArgs(), [transfer(nestra, 200_000_001n)]))]],
  ['another token', [entry(caro, node(nestra, 'take', takeArgs(), [transfer(nestra, 200_000_000n, thief)]))]],
  ['another purchase', [entry(caro, node(nestra, 'take', takeArgs(10), [transfer()]))]],
  ['another limit', [entry(caro, node(nestra, 'take', takeArgs(9, 900_000_000n), [transfer()]))]],
  ['another contract', [entry(caro, node(thief, 'take', takeArgs(), [transfer()]))]],
  ['another function', [entry(caro, node(nestra, 'claim', takeArgs(), [transfer()]))]],
  ['an extra transfer', [entry(caro, node(nestra, 'take', takeArgs(), [transfer(), transfer(thief)]))]],
  ['no transfer', [entry(caro, node(nestra, 'take', takeArgs()))]],
  ['an extra approval', [good(), entry(caro, transfer(thief))]],
  ['another account', [entry(Keypair.random().publicKey(), node(nestra, 'take', takeArgs(), [transfer()]))]],
  ['nothing to approve', []],
])('W3: refuses %s', (_, asked) => {
  expect(() => assertIsWhatWasTapped(asked, tapped)).toThrow(NotWhatWasTapped)
})
