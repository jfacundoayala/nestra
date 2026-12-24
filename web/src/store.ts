import { useSyncExternalStore } from 'react'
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
  /** An order of the practice agent that nobody could tell whether it got in. */
  unsure?: { hash: string; purchase: number }
  id?: number
  links: Partial<Record<Step, string>>
}
type Change = Partial<Data>
interface Data { step: Step; visit?: Visit; list: string[]; favourites: string[]; held: string[]; posts: Post[]; draft?: { material: string; w: number; h: number } }

const EMPTY: Data = { step: 'none', list: [], favourites: [], held: [], posts: [] }
/** The simulation never touches the purchase on Stellar. */
const KEY = network ? 'nestra-demo-1' : 'nestra-simulation'

/** What the browser remembers, or nothing if it does not let us, as in some private windows. */
function load(): Data | undefined {
  try {
    const saved: Data = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    // The demo was published again: its purchase is of no use, and the account still is.
    if (saved.visit && saved.visit.demo !== network?.demo) return { ...saved, step: 'none', visit: { ...saved.visit, demo: network?.demo ?? '', id: undefined, links: {} } }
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

/** Another tab may have moved since, so every change starts from what is saved. */
export function update(change: Change | ((now: Data) => Change)) {
  const now = (kept && load()) || read()
  write({ ...now, ...(typeof change === 'function' ? change(now) : change) })
}

/** A purchase another tab has by now stays, because it may hold a deposit. */
export const unlessAnother = (change: (now?: Visit) => Change) => ({ visit: now }: Data): Change => (now?.id !== undefined ? {} : change(now))
/** What happened in a purchase is only written in that one: another tab may have started over. */
export const inThat = (visit: Visit, change: (now: Visit) => Change) => ({ visit: now }: Data): Change => (!now || now.id !== visit.id ? {} : change(now))

/** The account is theirs, and it stays. */
const noPurchase = ({ visit }: Data): Change => ({ step: 'none', visit: visit?.account && { ...visit, id: undefined, links: {} } })
export const buyAgain = () => update(noPurchase)
/** Everything goes but the account. */
export const restart = () => update((now) => ({ ...EMPTY, draft: undefined, ...noPurchase(now) }))

if (typeof window !== 'undefined') {
  addEventListener('storage', ({ key }) => {
    if (key !== null && key !== KEY) return
    data = load() ?? data
    screens.forEach((draw) => draw())
  })
}

function follow(draw: () => void) {
  screens.add(draw)
  return () => { screens.delete(draw) }
}
export const useStore = () => ({ ...useSyncExternalStore(follow, read), update, restart })

export const toggle = (items: string[], item: string) =>
  items.includes(item) ? items.filter((x) => x !== item) : [...items, item]
