import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { contract, Keypair, type Operation } from '@stellar/stellar-sdk'
import { IndexedDBStorage, SmartAccountKit } from 'smart-account-kit'
import { quiet, type Say, type Values } from '../purchase/doing'
import type { TextKey } from '../i18n/texts'
import type { Account } from '../store'
import { net, NoAnswer, send, server, type Call, type Sent } from './client'
import { addressFor, birthOf, creatorIn, markOf } from './find'
import { assertIsWhatWasTapped } from './guard'
import { patience } from './patience'

/**
 * The person's NESTRA account: a contract that only obeys their fingerprint or
 * face. The browser's throwaway key pays the network, and nothing else: it
 * cannot move the person's money.
 */
const storage = new IndexedDBStorage()
const kits = new Map<string, SmartAccountKit>()

/** How long the network has to answer everything the library asks it in one go. */
const SILENCE = 60_000
/** Nobody answered in that time, so what was asked may be done. */
class NoWord extends Error {}
/** Hears what the person's device gave once they approved. */
type Approved = (answer: unknown) => void
/** The clock of the work that may ask for a fingerprint, by key. It stops while the person approves, who takes the time they need. */
const clocks = new Map<string, { start: () => void; stop: () => void; approved: Approved }>()

/**
 * The library puts no limit on its questions, and one without an answer would leave the person waiting for ever.
 * `payer`: this work may ask for the fingerprint. Once we stopped waiting for it, it cannot any more.
 */
async function inTime<T>(work: () => Promise<T>, { payer, approved = () => {}, most = SILENCE }: { payer?: string; approved?: Approved; most?: number } = {}): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  let giveUp = (_: Error) => {}
  const silence = new Promise<never>((_, reject) => { giveUp = reject })
  const clock = {
    start: () => { timer = setTimeout(() => { close(); giveUp(new NoWord('the network does not answer')) }, most) },
    stop: () => clearTimeout(timer),
    approved,
  }
  const close = () => { if (payer && clocks.get(payer) === clock) clocks.delete(payer) }
  if (payer) clocks.set(payer, clock)
  clock.start()
  try {
    return await Promise.race([work(), silence])
  } finally {
    clock.stop()
    close()
  }
}

/** The only way to the fingerprint. Nobody is asked for one unless something that we started is waiting for it. */
async function finger<T>(payer: string, ask: () => Promise<T>): Promise<T> {
  const clock = clocks.get(payer)
  if (!clock) throw new Error('nobody waits for this fingerprint')
  clock.stop()
  try {
    const answer = await ask()
    clock.approved(answer)
    return answer
  } finally {
    clock.start()
  }
}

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
      startAuthentication: (options) => finger(payer, () => startAuthentication(options)),
      startRegistration: ({ optionsJSON }) => finger(payer, () => startRegistration({ optionsJSON: { ...optionsJSON, user: { ...optionsJSON.user, id: markOf(Keypair.fromSecret(payer).publicKey()) } } })),
    },
  })
  kits.set(payer, kit)
  return kit
}

/** How long a new account can take to appear. The network takes its transaction for half a minute. */
const BORN = 45_000
/** Each look for it. A silence longer than a question hardly counts for `patience`, and the wait would last many minutes. */
const ONE_LOOK = 15_000

export async function createAccount(payer: string, say: Say = quiet): Promise<Account> {
  say('doingApprove')
  let credential = ''
  let lost: unknown
  try {
    const approved: Approved = (made) => { credential = (made as { id: string }).id; say('doingAccount') }
    const made = await inTime(() => kitFor(payer).createWallet('NESTRA', 'NESTRA', { autoSubmit: true }), { payer, approved })
    if (made.submitResult?.success) return { address: made.contractId, credential: made.credentialId }
    lost = made.submitResult?.error ?? new Error('the account was not created')
  } catch (error) {
    if (!credential || !(error instanceof NoWord)) throw error // it was not sent
    lost = error
  }
  // Sent without an answer is not the same as not sent, and a second try would ask for another fingerprint.
  const more = patience(BORN)
  for (;;) {
    try {
      return await inTime(() => openAccount(payer, Keypair.fromSecret(payer).publicKey(), credential), { most: ONE_LOOK })
    } catch {
      if (!more()) throw lost
      await new Promise((done) => setTimeout(done, 2000))
    }
  }
}

/** That fingerprint has no NESTRA account behind it. */
export class NoAccount extends Error { override name = 'NoAccount' }

/** The account that `creator` made for this fingerprint, as Stellar tells it. The library checks how it was born and whose it is. */
async function openAccount(payer: string, creator: string, credentialId: string): Promise<Account> {
  const birth = await inTime(() => birthOf(creator, credentialId))
  if (!birth) throw new NoAccount()
  const contractId = addressFor(creator, credentialId)
  await storage.save({ ...birth, credentialId, contractId, createdAt: Date.now(), isPrimary: true, deploymentStatus: 'deployed' })
  await inTime(() => kitFor(payer).connectWallet({ credentialId, contractId }))
  return { address: contractId, credential: credentialId }
}

/** Opens on this device an account made on another one (rule W7). */
export async function findAccount(payer: string, say: Say = quiet): Promise<Account> {
  say('doingApprove')
  const { credentialId, rawResponse } = await inTime(() => kitFor(payer).authenticatePasskey(), { payer })
  const creator = creatorIn(rawResponse.response.userHandle)
  if (!creator) throw new NoAccount()
  say('doingFind')
  return openAccount(payer, creator, credentialId)
}

/** The library tries it before anybody approves it. If the contract says no there, nothing was sent (client.ts says it the same way). */
const saidNo = (error: unknown, method: string) =>
  error instanceof contract.AssembledTransaction.Errors.SimulationFailed ? new NoAnswer(`${method}: no answer`, { cause: error }) : error

/** `money`: what the screen said this does with their USDC. `doing`: how the screen calls it while the network confirms it. `leaving`: hears of it before it is sent. */
interface Told { money?: Call; doing: TextKey; values?: Values; say?: Say; leaving?: (sent: Sent) => void }

/**
 * The person approves with their fingerprint and the payer key covers the network. The library only signs. Sending is ours,
 * as with any other transaction: one whose answer got lost is looked for, and nobody is told that it failed while it can get in.
 */
export async function sendAs(account: Account, payer: string, asked: Call, { money, doing, values, say = quiet, leaving }: Told): Promise<string> {
  const { contract: contractId, method, args } = asked
  const kit = kitFor(payer)
  say('doingCheck')
  if (kit.contractId !== account.address) await inTime(() => kit.connectWallet({ credentialId: account.credential, contractId: account.address }))
  const call = await contract.AssembledTransaction.build<unknown>({
    contractId, method, args, server,
    rpcUrl: net.rpc,
    networkPassphrase: net.passphrase,
    publicKey: Keypair.fromSecret(payer).publicKey(),
    parseResultXdr: (value) => value,
  })
  try { void call.simulationData } catch (error) { throw saidNo(error, method) }
  // What the library is going to sign, and not a copy of it.
  const { auth = [] } = call.built!.operations[0] as Operation.InvokeHostFunction
  assertIsWhatWasTapped(auth, { who: account.address, call: asked, money })
  say('doingApprove')
  await inTime(() => kit.sign(call), { payer })
  say(doing, values)
  return (await send(Keypair.fromSecret(payer), asked, { approved: auth, leaving })).hash
}
