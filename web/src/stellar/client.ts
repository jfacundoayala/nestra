import { Account, Asset, Config, Contract, Keypair, nativeToScVal, Operation, rpc, scValToNative, TransactionBuilder, type Transaction, type xdr } from '@stellar/stellar-sdk'
import { network } from './network'

/** Sends and reads contract calls. Nothing here knows about the purchase. */

if (!network) throw new Error('There is no deployment for this network')
export const net = network
// Only the local network, inside this computer, works without encryption.
if (net.rpc.startsWith('http://localhost')) Config.setAllowHttp(true)
const server = new rpc.Server(net.rpc)

export const u32 = (value: number) => nativeToScVal(value, { type: 'u32' })
export const i128 = (value: bigint) => nativeToScVal(value, { type: 'i128' })
export const address = (value: string) => nativeToScVal(value, { type: 'address' })
/** A contract enum without data. */
export const variant = (value: string) => nativeToScVal([value], { type: ['symbol'] })

export interface Call { contract: string; method: string; args: xdr.ScVal[] }

/** Most we offer the network per operation, in stroops: 0.01 XLM of test money. */
const MAX_FEE = '100000'

const build = (from: Account, { contract, method, args }: Call) =>
  new TransactionBuilder(from, { fee: MAX_FEE, networkPassphrase: net.passphrase })
    .addOperation(new Contract(contract).call(method, ...args))
    .setTimeout(60)
    .build()

let last: Promise<unknown> = Promise.resolve()

/** Signs, sends and waits until the network confirms it. One at a time: two at once from one account collide. */
export function send(signer: Keypair, call: Call): Promise<{ hash: string; value: unknown }> {
  const mine = last.then(() => sendNow(signer, call))
  last = mine.catch(() => {})
  return mine
}

async function sendNow(signer: Keypair, call: Call) {
  const account = await server.getAccount(signer.publicKey())
  const { hash, result } = await submit(signer, await server.prepareTransaction(build(account, call)), call.method)
  return { hash, value: result.returnValue && scValToNative(result.returnValue) }
}

async function submit(signer: Keypair, transaction: Transaction, what: string) {
  transaction.sign(signer)
  const sent = await server.sendTransaction(transaction)
  if (sent.status === 'ERROR' || sent.status === 'TRY_AGAIN_LATER') throw new Error(`${what}: ${sent.status}`)
  const result = await server.pollTransaction(sent.hash, { attempts: 60 })
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error(`${what}: ${result.status} ${sent.hash}`)
  return { hash: sent.hash, result }
}

/** Swaps test XLM for test USDC in the network's own market. */
export async function buyUsdc(signer: Keypair, xlm: string, atLeast: string): Promise<void> {
  const usdc = new Asset('USDC', net.usdcIssuer)
  const transaction = new TransactionBuilder(await server.getAccount(signer.publicKey()), { fee: MAX_FEE, networkPassphrase: net.passphrase })
    .addOperation(Operation.changeTrust({ asset: usdc }))
    .addOperation(Operation.pathPaymentStrictSend({ sendAsset: Asset.native(), sendAmount: xlm, destination: signer.publicKey(), destAsset: usdc, destMin: atLeast }))
    .setTimeout(60)
    .build()
  await submit(signer, transaction, 'buyUsdc')
}

/** The contract itself said no. Any other error is the network, and says nothing about the money. */
export class NoAnswer extends Error { override name = 'NoAnswer' }

/** Asks the contract something. Signs nothing and costs nothing. */
export async function read<T>(reader: string, call: Call): Promise<T> {
  const answer = await server.simulateTransaction(build(new Account(reader, '0'), call))
  if (!rpc.Api.isSimulationSuccess(answer) || !answer.result) throw new NoAnswer(`${call.method}: no answer`, { cause: 'error' in answer ? answer.error : undefined })
  return scValToNative(answer.result.retval) as T
}

const funding = new Map<string, Promise<void>>()

/** The test network drops requests when several arrive at once, so it is asked up to four times. */
async function ask(who: string, left = 3): Promise<void> {
  try {
    await server.getAccount(who).catch(() => server.fundAddress(who, net.friendbot))
  } catch (error) {
    if (!left) throw error
    await new Promise((resolve) => setTimeout(resolve, 300 + Math.random() * 900))
    await ask(who, left - 1)
  }
}

/** Asks the test network for XLM, unless the account already exists. */
export async function fund(who: string): Promise<void> {
  const asking = funding.get(who) ?? ask(who)
  funding.set(who, asking)
  try {
    await asking
  } finally {
    funding.delete(who)
  }
}
