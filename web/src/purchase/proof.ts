import type { TextKey } from '../i18n/texts'

/**
 * How an agent paid for an order, told in three steps (docs/agents.md). A step
 * only gets a link when the page holds the hash of its real transaction.
 */

/** With its own money through x402, or with a limit its person gave it. */
export type Route = 'own' | 'limit'
/** The transactions the page saw happen. Asking for the spot is not one: it never has a hash. */
export interface Hashes { paid?: string; took?: string }
export interface PaidStep { text: TextKey; link?: string }

const TEXTS: Record<Route, [TextKey, TextKey, TextKey]> = {
  own: ['paidOwnAsked', 'paidOwnPaid', 'paidOwnTook'],
  limit: ['paidLimitAsked', 'paidLimitPaid', 'paidLimitTook'],
}
/** What Stellar calls a transaction: 64 letters and numbers. Anything else is not shown as one. */
const isHash = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)
/** Where anyone can read a transaction, if there is one to read. */
export const txLink = (explorer: string | undefined, hash: unknown) => (explorer && isHash(hash) ? `${explorer}/tx/${hash}` : undefined)
const isAddress = (value: unknown): value is string => typeof value === 'string' && /^[GC][A-Z2-7]{55}$/.test(value)

export function paidSteps(route: Route, explorer?: string, { paid, took }: Hashes = {}): PaidStep[] {
  const [asked, paying, taking] = TEXTS[route]
  return [{ text: asked }, { text: paying, link: txLink(explorer, paid) }, { text: taking, link: txLink(explorer, took) }]
}

/**
 * The order link of the open spot, as /api/agents gives it to an agent. Opened
 * without a payment it answers 402 with the deposit, and charges nothing.
 * A purchase this browser already bought would answer with its receipt, so it gets no link.
 */
export function real402(origin: string, purchase: unknown, account: unknown, bought?: { kept?: Kept; nestra: string }): string | undefined {
  if (typeof purchase !== 'number' || !Number.isInteger(purchase) || purchase < 0 || !isAddress(account)) return
  if (bought && keptBuy(bought.kept, bought.nestra, purchase).paid) return
  return `${origin}/api/agents/order?purchase=${purchase}&refund=${account}&owner=${account}`
}

/** The purchases start again at zero when the demo is published again, so the contract is part of the name. */
const nameOf = (nestra: string, purchase: number) => `${nestra}/${purchase}`
/** What the practice agent bought from this browser: the transaction of each purchase. */
export type Kept = Record<string, string>
export const keepBuy = (kept: Kept | undefined, nestra: string, purchase: number, hash: string): Kept => ({ ...kept, [nameOf(nestra, purchase)]: hash })
/** One `buy` pays and takes the spot, so both steps are that same transaction. */
export function keptBuy(kept: Kept | undefined, nestra: string, purchase: number): Hashes {
  const hash = kept?.[nameOf(nestra, purchase)]
  return isHash(hash) ? { paid: hash, took: hash } : {}
}
