import { Keypair } from '@stellar/stellar-sdk'
import { CHEATS, ERRORS, type Cheat, type Verdict } from '../purchase/cheat'
import { EMILY, EMILY_DEPOSIT } from '../purchase/demo'
import { money } from '../purchase/money'
import { PAID } from '../purchase/states'
import { address, i128, net, NoAnswer, read, u32, type Call } from './client'
import { unitsSold, type Campaign } from './contract'
import { newestPurchase } from './find'
import { REFERENCE } from './reference'

/**
 * Asks the live contract to break its own rules, as scripts/judge.mjs does. The simulator of Stellar runs each call
 * with the code and the data of now and keeps nothing. No call here is signed or sent.
 */

/** The buyer of the finished purchase of docs/transactions.md. */
export const BUYER = 'CCVTQB3HJO4F2AGWDP4R6HWD4NWYW5FN6UZJSOG5I5PLHXS42JZM25AX'
/** Far less than the piece can cost. */
const TOO_LITTLE = money('1')
/** An order about to close could close between two questions. */
const MARGIN_SECS = 120
/** The open spot is nearly always among the last ones, and a phone downloads less. */
const FEW = 40

const nestra = (method: string, ...args: Call['args']): Call => ({ contract: net.nestra, method, args })
/** The buyer is the account that issues the test USDC, because it never runs out. It signs nothing. */
const take = (purchase: number, seat: number, amount: bigint) => nestra('take', u32(purchase), u32(0), u32(seat), address(net.usdcIssuer), i128(amount))

/** An order of the demo that waits only for its last person. */
const isOpen = ({ supplier, status, deadline, stock, orders, shared }: Campaign) => {
  const seats = shared[0]?.seats
  return supplier === net.demo && status[0] === 'Open' && Number(deadline) > Date.now() / 1000 + MARGIN_SECS && unitsSold({ orders, shared }) < stock
    && seats?.length === 3 && seats.every(({ buyer }, seat) => !!buyer === (seat !== EMILY))
}

interface No { name: string; shown: string }
/** The reason inside a refusal. Without one it was not the contract who answered. */
function reasonOf(error: unknown): No | undefined {
  const [, kind, code] = (error instanceof NoAnswer && /Error\((\w+), #?(\w+)\)/.exec(String(error.cause))) || []
  if (!kind || !code) return undefined
  return kind === 'Contract' ? { name: ERRORS[code] ?? code, shown: `${code} ${ERRORS[code] ?? ''}`.trim() } : { name: kind, shown: `${kind} ${code}` }
}

/** One round of attempts. They share the open spot, so it is looked for once and a new round looks again. */
export function newRound() {
  const reader = Keypair.random().publicKey()
  /** Why the contract says no, or nothing when it says yes. A network that fails is neither, so that error goes on. */
  async function refusal(call: Call, signatures?: 'enforce'): Promise<No | undefined> {
    try {
      await read(reader, call, signatures)
    } catch (error) {
      const no = reasonOf(error)
      if (!no) throw error
      return no
    }
  }

  let spot: Promise<number | undefined> | undefined
  const openSpot = () => (spot ??= newestPurchase(isOpen, FEW))
  let finished: Promise<Campaign | undefined> | undefined
  /** The finished purchase as the contract keeps it. Another deployment does not have it. */
  const reference = () => (finished ??= read<Campaign>(reader, nestra('get', u32(REFERENCE.purchase))).catch((error) => { if (reasonOf(error)) return undefined; throw error }))

  /** Whether the same request done right goes through. Anybody can take the open spot while we ask. */
  type Right = 'yes' | 'no' | 'gone'
  async function rightSpot(purchase: number): Promise<Right> {
    const no = await refusal(take(purchase, EMILY, EMILY_DEPOSIT))
    return !no ? 'yes' : ['SeatTaken', 'Full', 'Closed'].includes(no.name) ? 'gone' : 'no'
  }
  const recorded = async (shows: (purchase: Campaign) => boolean | undefined): Promise<Right> => {
    const purchase = await reference()
    return purchase && shows(purchase) ? 'yes' : 'no'
  }
  const buyerOf = ({ shared }: Campaign) => shared[0]?.seats.find(({ buyer }) => buyer === BUYER)

  async function attempt(which: Cheat): Promise<Verdict> {
    const old = which === 'refund' || which === 'pickup'
    const purchase = old ? REFERENCE.purchase : await openSpot()
    if (purchase === undefined) return { is: 'gone' }
    const no = await {
      seat: () => refusal(take(purchase, 0, EMILY_DEPOSIT)),
      price: () => refusal(take(purchase, EMILY, TOO_LITTLE)),
      unsigned: () => refusal(take(purchase, EMILY, EMILY_DEPOSIT), 'enforce'),
      refund: () => refusal(nestra('claim', u32(purchase), address(BUYER))),
      pickup: () => refusal(nestra('confirm', u32(purchase), address(BUYER))),
      early: () => refusal(nestra('settle', u32(purchase))),
    }[which]()
    // An order with all its spots paid may close before its date, so only that yes needs a second look.
    if (!no && which !== 'early') return { is: 'accepted' }
    // Asked after the attempt: a spot that is still open now was open then too.
    const right = await {
      seat: () => rightSpot(purchase),
      price: () => rightSpot(purchase),
      unsigned: () => rightSpot(purchase),
      refund: () => recorded((one) => (buyerOf(one)?.returned ?? 0n) > 0n),
      pickup: () => recorded((one) => buyerOf(one)?.state === PAID),
      early: async () => {
        const spot = await rightSpot(purchase)
        return no && spot === 'yes' ? recorded(({ status }) => status[0] === 'Settled') : spot
      },
    }[which]()
    if (right === 'gone') return { is: 'gone' }
    if (!no) return { is: 'accepted' }
    if (no.name !== CHEATS.find(({ id }) => id === which)!.error) return { is: 'other', shown: no.shown }
    return { is: right === 'yes' ? 'refused' : 'unproven', shown: no.shown }
  }

  return (which: Cheat): Promise<Verdict> => attempt(which).catch((error) => {
    console.error(error)
    return { is: 'silent' }
  })
}
