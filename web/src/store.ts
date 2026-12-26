import { useSyncExternalStore } from 'react'
import { savedSpots } from './data/shops'
import { savedHistory, track, type Bought } from './purchase/history'
import { forgetOwn, ownLoose, ownPending } from './ownStore'
import { network } from './stellar/network'

/** Where Emily is in the purchase. With a deployment, the contract answers this. */
export type Step = 'none' | 'deposited' | 'closed' | 'refunded' | 'ready' | 'reported' | 'picked'
  /** The purchase came undone: her money waits for her, and then she has all of it. */
  | 'undone' | 'returned'

export interface Post { id: string; material: string; w: number; h: number; sale: boolean; price: string; place: string }
/** The account a person made with their fingerprint. */
export interface Account { address: string; credential: string }
/** Emily's own purchase on the test network. The key only ever holds test money. */
export interface Visit {
  nestra: string
  /** The shop of the demo, which prepared the purchase. */
  demo: string
  secret: string
  account?: Account
  /** Key of the practice agent, which never has any USDC. */
  practice?: string
  /** An order that the practice agent sent and nobody knows yet whether it got in. `until`: when the network stops taking it, in milliseconds. */
  unsure?: { hash: string; purchase: number; until?: number }
  /** The transaction of each purchase the practice agent made from this browser (purchase/proof.ts). */
  agentBuys?: Record<string, string>
  id?: number
  /** A step was sent and the network has not said yet whether it was done. */
  paying?: boolean
  /** When the time to report a problem ends, in seconds. Nothing until the shop says it is ready. */
  reviewUntil?: number
  links: Partial<Record<Step, string>>
  /** The transaction where the shop of the demo published this purchase. Not one of her steps. */
  opened?: string
}
type Change = Partial<Data>
interface Data { step: Step; visit?: Visit; list: string[]; favourites: string[]; held: string[]; posts: Post[]; /** The spots taken in each simulated sheet. The person's own is the first. */ taken: Record<string, number[]>; /** The purchases this browser saw happen, the newest first. */ history: Bought[]; /** What the person says their own round trip to each shop costs, as they typed it, by shop. */ trips: Record<string, string>; draft?: { material: string; w?: number; h?: number } }

/** An account without a purchase. */
export const NOTHING = { id: undefined, paying: undefined, reviewUntil: undefined, links: {}, opened: undefined }
const EMPTY: Data = { step: 'none', list: [], favourites: [], held: [], posts: [], taken: {}, history: [], trips: {} }
/** The simulation never touches the purchase on Stellar. */
const KEY = network ? 'nestra-demo-1' : 'nestra-simulation'

/** Only texts are kept. What each one says is checked where it is used. */
const savedTrips = (saved: unknown): Record<string, string> =>
  Object.fromEntries(Object.entries((saved ?? {}) as Record<string, unknown>).filter((one): one is [string, string] => typeof one[1] === 'string'))

/** What the browser remembers, or nothing if it does not let us, as in some private windows. */
function load(): Data | undefined {
  try {
    const was = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const saved: Data = { ...EMPTY, ...was, taken: savedSpots(was?.taken), history: savedHistory(was?.history), trips: savedTrips(was?.trips) }
    // The demo was published again: its purchase is of no use, and the account still is.
    if (saved.visit && saved.visit.demo !== network?.demo) return { ...saved, step: 'none', visit: { ...saved.visit, demo: network?.demo ?? '', ...NOTHING } }
    return saved
  } catch {
    return undefined
  }
}

let data: Data | undefined
let kept = true
const screens = new Set<() => void>()
const read = (): Data => (data ??= load() ?? EMPTY)

function write(next: Data) {
  data = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
    kept = true
  } catch {
    kept = false // then it lasts as long as the page
  }
  screens.forEach((draw) => draw())
}

/** What is saved right now, also by another tab. */
export const latest = () => (kept && load()) || read()

export function update(change: Change | ((now: Data) => Change)) {
  const now = latest()
  const next = { ...now, ...(typeof change === 'function' ? change(now) : change) }
  // Whatever screen moved a purchase, the history hears of it here.
  write({ ...next, history: track(now, next) })
}

/** What happened in a purchase is only written in that one: another tab may have started over. */
export const inThat = (visit: Visit, change: (now: Visit) => Change) => ({ visit: now }: Data): Change => (!now || now.id !== visit.id ? {} : change(now))

/** The account is theirs, and it stays. So does the browser's key while the deposit of a sheet opened from Cut has to come back to it. */
const noPurchase = ({ visit }: Data): Change => ({ step: 'none', visit: visit && (visit.account || ownPending(visit.nestra)) ? { ...visit, ...NOTHING } : undefined })
export const buyAgain = () => update(noPurchase)
/** Only the history goes. The purchase under way is not touched. */
export const forget = () => update({ history: [] })
/** Everything goes but the account and a sheet of Cut that still keeps a deposit. */
export const restart = () => {
  if (network) forgetOwn(network.nestra)
  update((now) => ({ ...EMPTY, draft: undefined, ...noPurchase(now) }))
}

if (typeof window !== 'undefined') {
  addEventListener('storage', ({ key }) => {
    if (key !== null && key !== KEY) return
    if (!kept) return // a full browser left what is new only in this page
    data = load() ?? data
    screens.forEach((draw) => draw())
  })
}

const PROBE = 'nestra-probe'
let lasts: boolean | undefined
/** Whether this browser keeps what the page writes, asked by writing something. Some private windows do not. */
export function remembers(): boolean {
  if (lasts === undefined) {
    try {
      localStorage.setItem(PROBE, '1')
      localStorage.removeItem(PROBE)
      lasts = true
    } catch {
      lasts = false
    }
  }
  return kept && lasts && !ownLoose()
}

function follow(draw: () => void) {
  screens.add(draw)
  return () => { screens.delete(draw) }
}
export const useStore = () => ({ ...useSyncExternalStore(follow, read), update, restart })

export const toggle = (items: string[], item: string) =>
  items.includes(item) ? items.filter((x) => x !== item) : [...items, item]
