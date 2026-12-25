import { network } from './network'

/**
 * A transaction that was sent and whose answer is not known yet.
 * Only public metadata is kept: never a key, a seed or anything that can sign.
 */
export interface Pending {
  network: string
  contract: string
  method: string
  purchaseId?: number
  buyer?: string
  hash: string
  expiresAt: number
  createdAt: number
}

const KEY = 'nestra-pending'
/** When the browser saves nothing, the page still remembers until it is closed. */
let unsaved: Pending | undefined

const isHash = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value)

/** What was saved, or nothing when it is missing, of another network, or not a pending transaction. */
export function keptPending(): Pending | undefined {
  if (unsaved) return unsaved.network === (network?.network ?? '') ? unsaved : undefined
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Pending | null
    if (!saved || saved.network !== network?.network || !isHash(saved.hash) || typeof saved.contract !== 'string' || typeof saved.method !== 'string') return
    if (typeof saved.expiresAt !== 'number' || typeof saved.createdAt !== 'number') return
    return saved
  } catch {
    return undefined
  }
}

export function keepPending(pending: Pending | undefined) {
  unsaved = undefined
  try {
    if (pending) localStorage.setItem(KEY, JSON.stringify(pending))
    else localStorage.removeItem(KEY)
  } catch {
    unsaved = pending
  }
}

/** Records the transaction before it leaves, so a reload can look it up. */
export function leavingPending(about: Omit<Pending, 'hash' | 'expiresAt' | 'createdAt' | 'network'> & { network?: string }) {
  return ({ hash, until }: { hash: string; until: number }) => {
    keepPending({
      network: about.network ?? network?.network ?? '',
      contract: about.contract,
      method: about.method,
      ...(about.purchaseId !== undefined && { purchaseId: about.purchaseId }),
      ...(about.buyer && { buyer: about.buyer }),
      hash,
      expiresAt: until,
      createdAt: Date.now(),
    })
  }
}

export function forgetPending() {
  keepPending(undefined)
}
