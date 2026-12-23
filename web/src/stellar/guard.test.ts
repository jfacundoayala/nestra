import { Address, Keypair, nativeToScVal, StrKey, xdr } from '@stellar/stellar-sdk'
import { expect, test } from 'vitest'
import { assertIsWhatWasTapped, NotWhatWasTapped, type Tapped } from './guard'

const contract = (n: number) => StrKey.encodeContract(new Uint8Array(32).fill(n))
const [nestra, usdc, emily, thief] = [contract(1), contract(2), contract(3), contract(4)]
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

const takeArgs = (purchase = 9, limit = 200_000_000n) => [u32(purchase), u32(0), u32(2), address(emily), i128(limit)]
const transfer = (to = nestra, amount = 200_000_000n, token = usdc) => node(token, 'transfer', [address(emily), address(to), i128(amount)])
const money = { contract: usdc, method: 'transfer', args: [address(emily), address(nestra), i128(200_000_000n)] }
const tapped: Tapped = { who: emily, money, call: { contract: nestra, method: 'take', args: takeArgs() } }
const good = () => entry(emily, node(nestra, 'take', takeArgs(), [transfer()]))

test('W3: the deposit she tapped goes through', () => {
  expect(() => assertIsWhatWasTapped([good()], tapped)).not.toThrow()
})

test('W3: confirming moves no money from her account', () => {
  const args = [u32(9), address(emily)]
  const confirm: Tapped = { who: emily, call: { contract: nestra, method: 'confirm', args } }
  expect(() => assertIsWhatWasTapped([entry(emily, node(nestra, 'confirm', args))], confirm)).not.toThrow()
  expect(() => assertIsWhatWasTapped([entry(emily, node(nestra, 'confirm', args, [transfer()]))], confirm)).toThrow(NotWhatWasTapped)
})

test.each<[string, xdr.SorobanAuthorizationEntry[]]>([
  ['another destination', [entry(emily, node(nestra, 'take', takeArgs(), [transfer(thief)]))]],
  ['more money', [entry(emily, node(nestra, 'take', takeArgs(), [transfer(nestra, 200_000_001n)]))]],
  ['another token', [entry(emily, node(nestra, 'take', takeArgs(), [transfer(nestra, 200_000_000n, thief)]))]],
  ['another purchase', [entry(emily, node(nestra, 'take', takeArgs(10), [transfer()]))]],
  ['another limit', [entry(emily, node(nestra, 'take', takeArgs(9, 900_000_000n), [transfer()]))]],
  ['another contract', [entry(emily, node(thief, 'take', takeArgs(), [transfer()]))]],
  ['another function', [entry(emily, node(nestra, 'claim', takeArgs(), [transfer()]))]],
  ['an extra transfer', [entry(emily, node(nestra, 'take', takeArgs(), [transfer(), transfer(thief)]))]],
  ['no transfer', [entry(emily, node(nestra, 'take', takeArgs()))]],
  ['an extra approval', [good(), entry(emily, transfer(thief))]],
  ['another account', [entry(Keypair.random().publicKey(), node(nestra, 'take', takeArgs(), [transfer()]))]],
  ['nothing to approve', []],
])('W3: refuses %s', (_, asked) => {
  expect(() => assertIsWhatWasTapped(asked, tapped)).toThrow(NotWhatWasTapped)
})

// A limit for an agent: the person approves the permission and the token's allowance, at once.
const [permit, agent] = [contract(5), Keypair.random().publicKey()]
const allowArgs = (who = agent, limit = 300_000_000n, until = 900) => [address(emily), address(who), i128(limit), u32(until)]
const approve = (to = permit, limit = 300_000_000n, until = 900) => node(usdc, 'approve', [address(emily), address(to), i128(limit), u32(until)])
const allowed: Tapped = {
  who: emily,
  call: { contract: permit, method: 'allow', args: allowArgs() },
  money: { contract: usdc, method: 'approve', args: [address(emily), address(permit), i128(300_000_000n), u32(900)] },
}

test('W3: the limit she chose goes through', () => {
  expect(() => assertIsWhatWasTapped([entry(emily, node(permit, 'allow', allowArgs(), [approve()]))], allowed)).not.toThrow()
})

test.each<[string, xdr.SorobanAuthorizedInvocation]>([
  ['another agent', node(permit, 'allow', allowArgs(thief), [approve()])],
  ['a higher limit', node(permit, 'allow', allowArgs(agent, 900_000_000n), [approve(permit, 900_000_000n)])],
  ['a higher allowance than the limit', node(permit, 'allow', allowArgs(), [approve(permit, 900_000_000n)])],
  ['a later date', node(permit, 'allow', allowArgs(agent, 300_000_000n, 901), [approve(permit, 300_000_000n, 901)])],
  ['an allowance for someone else', node(permit, 'allow', allowArgs(), [approve(thief)])],
  ['a payment in place of the allowance', node(permit, 'allow', allowArgs(), [transfer(permit, 300_000_000n)])],
  ['a second allowance', node(permit, 'allow', allowArgs(), [approve(), approve(thief)])],
])('W3: refuses a limit with %s', (_, asked) => {
  expect(() => assertIsWhatWasTapped([entry(emily, asked)], allowed)).toThrow(NotWhatWasTapped)
})
