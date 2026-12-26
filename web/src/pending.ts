import { useSyncExternalStore } from 'react'
import { network } from './stellar/network'

/**
 * What this browser sent to Stellar and has no answer yet. Each one is written before it leaves, so closing the page in the
 * middle does not lose it, and it goes away once somebody knows how it ended. It only has what Stellar makes public: no key,
 * no signature and nothing that lets anybody send it again.
 */
export interface Pending {
  network: string
  contract: string
  method: string
  purchase: number
  /** Nothing when anybody can do that step. */
  buyer?: string
  /** How the screen calls this step, for the link to its proof. */
  step: string
  hash: string
  /** Until when the network can take it, and when it was written, in milliseconds. */
  expiresAt: number
  createdAt: number
}

interface Sent { hash: string; until: number }
/** Writes down one step. What it gives is the `leaving` of stellar/client.ts. */
export type Note = (call: { contract: string; method: string }, step: string, purchase: number, buyer?: string) => (sent: Sent) => void
/** For whoever sends with a throwaway account that nobody will come back to. */
export const unnoted: Note = () => () => {}

const KEY = 'nestra-pending'
/** The network forgets a transaction after about this long, and then only the contract can say what happened. */
const FORGOTTEN = 7 * 24 * 3600_000

const isPending = (one: Partial<Pending> | null): one is Pending =>
  !!one && ['network', 'contract', 'method', 'step', 'hash'].every((name) => typeof one[name as keyof Pending] === 'string') && ['string', 'undefined'].includes(typeof one.buyer) && [one.purchase, one.expiresAt, one.createdAt].every(Number.isFinite)

let list: Pending[] | undefined
/** What the browser refused to write down: only this page has it, and it lasts as long as the page. */
let loose: Pending[] = []
const screens = new Set<() => void>()

function load(): Pending[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter(isPending).filter((one) => one.expiresAt > Date.now() - FORGOTTEN) : []
  } catch {
    return []
  }
}
const all = () => (list ??= load())
const without = (some: Pending[], others: Pending[]) => some.filter(({ hash }) => !others.some((one) => one.hash === hash))
/** What the browser keeps, where another tab may have written meanwhile, and what only this page has. */
const together = () => { const saved = load(); return [...saved, ...without(loose, saved)] }

function write(change: (now: Pending[]) => Pending[]) {
  list = change(together())
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
    loose = []
  } catch {
    loose = without(list, load())
  }
  screens.forEach((draw) => draw())
}
const drop = (hash: string) => write((now) => now.filter((one) => one.hash !== hash))

/** What has no answer yet in one purchase of the contracts that this page uses. */
export const pendingIn = (purchase?: number, from = all()) =>
  !network || purchase === undefined ? [] : from.filter((one) => one.purchase === purchase && one.network === network!.network && [network!.nestra, network!.demo].includes(one.contract))

/** Does `work` with a way to write down what it sends. One thing leaves after another, so the next one says that the last one ended. */
export async function noting<T>(work: (note: Note) => Promise<T>): Promise<T> {
  let last: string | undefined
  const ended = () => { if (last) drop(last); last = undefined }
  try {
    const told = await work(({ contract, method }, step, purchase, buyer) => ({ hash, until }) => {
      ended()
      last = hash
      write((now) => [...now, { network: network!.network, contract, method, purchase, buyer, step, hash, expiresAt: until, createdAt: Date.now() }])
    })
    ended()
    return told
  } catch (error) {
    // Any other error says that it did not get in, or that it never left.
    if ((error as Error | undefined)?.name !== 'Unsure') ended()
    throw error
  }
}

/**
 * Asks how each thing without an answer ended, waiting while it can still get in. `arrived` hears of those that did.
 * If the network does not answer, it stays written and the error goes on: nobody may take that for a no.
 */
export async function askPending(purchase: number | undefined, happened: (sent: Sent) => Promise<boolean>, arrived: (one: Pending) => void): Promise<void> {
  for (const one of pendingIn(purchase)) {
    if (await happened({ hash: one.hash, until: one.expiresAt })) arrived(one)
    drop(one.hash)
  }
}

if (typeof window !== 'undefined') {
  addEventListener('storage', ({ key }) => {
    if (key !== null && key !== KEY) return
    list = together()
    screens.forEach((draw) => draw())
  })
}
function follow(draw: () => void) {
  screens.add(draw)
  return () => { screens.delete(draw) }
}
/** The last thing without an answer in this purchase, and whether the browser keeps it after closing the page. */
export function usePending(purchase?: number) {
  const sent = pendingIn(purchase, useSyncExternalStore(follow, all)).at(-1)
  return { sent, kept: !sent || !loose.includes(sent) }
}
