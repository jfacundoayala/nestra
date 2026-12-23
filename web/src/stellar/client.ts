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
  const ready = await server.prepareTransaction(build(account, call)).catch((error: Error) => {
    // The contract said no at the last moment, and nothing was sent.
    throw /HostError|Error\(Contract/.test(error.message) ? new NoAnswer(`${call.method}: no answer`, { cause: error.message }) : error
  })
  const { hash, result } = await submit(signer, ready, call.method)
  return { hash, value: result.returnValue && scValToNative(result.returnValue) }
}

/** The network tried it and it failed, so nothing moved. */
export class Failed extends Error { override name = 'Failed' }
/** The network did not take it, so nothing moved. */
class Refused extends Error { override name = 'Refused' }

/** Nobody answered in all that time. It may be done: ask `happened` before sending another one. */
export class Unsure extends Error {
  override name = 'Unsure'
  constructor(readonly hash: string, options?: ErrorOptions) { super(hash, options) }
}
export const happened = async (hash: string) => (await server.getTransaction(hash)).status === rpc.Api.GetTransactionStatus.SUCCESS

/** An answer that gets lost is not a lost transaction: it is sent and asked for again, until the network cannot take it any more. */
async function submit(signer: Keypair, transaction: Transaction, what: string) {
  transaction.sign(signer)
  const hash = Array.from(transaction.hash(), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const end = Number(transaction.timeBounds!.maxTime) * 1000 + 10_000
  let arrived = false
  let lost: unknown
  while (Date.now() < end) {
    try {
      if (!arrived) {
        const { status } = await server.sendTransaction(transaction) // sent twice, it counts once
        if (status === 'ERROR' && !lost) throw new Refused(`${what}: ${status}`)
        arrived = status !== 'TRY_AGAIN_LATER'
      }
      const result = await server.getTransaction(hash)
      if (result.status === rpc.Api.GetTransactionStatus.FAILED) throw new Failed(`${what}: ${hash}`)
      if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) return { hash, result }
    } catch (error) {
      if (error instanceof Failed || error instanceof Refused) throw error
      lost = error
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Unsure(hash, { cause: lost })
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

/** The number of the last ledger. Dates on Stellar are counted in ledgers, one every 5 seconds or so. */
export const lastLedger = async () => (await server.getLatestLedger()).sequence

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
