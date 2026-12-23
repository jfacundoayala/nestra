import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { network } from './stellar/network'

/** Where Emily is in the purchase. With a deployment, the contract answers this. */
export type Step = 'none' | 'deposited' | 'closed' | 'refunded' | 'ready' | 'reported' | 'picked'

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
  id?: number
  links: Partial<Record<Step, string>>
}
type Change = Partial<Data>
interface Data { step: Step; visit?: Visit; list: string[]; favourites: string[]; held: string[]; posts: Post[]; draft?: { material: string; w: number; h: number } }
interface Store extends Data { update: (change: Change | ((now: Data) => Change)) => void; restart: () => void }

const EMPTY: Data = { step: 'none', list: [], favourites: [], held: [], posts: [] }
const KEY = 'nestra-demo-1'
const StoreContext = createContext<Store | null>(null)

function load(): Data {
  try {
    const saved: Data = { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    // The demo was published again: its purchase is of no use, and the account still is.
    if (saved.visit && saved.visit.demo !== network?.demo) return { ...saved, step: 'none', visit: { ...saved.visit, demo: network?.demo ?? '', id: undefined, links: {} } }
    return saved
  } catch {
    return EMPTY
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(load)
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(data)) }, [data])
  const store: Store = {
    ...data,
    update: (change) => setData((old) => ({ ...old, ...(typeof change === 'function' ? change(old) : change) })),
    // The account is theirs: starting over only forgets the purchase.
    restart: () => setData(({ visit }) => (visit?.account ? { ...EMPTY, visit: { ...visit, id: undefined, links: {} } } : EMPTY)),
  }
  return <StoreContext value={store}>{children}</StoreContext>
}

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore needs StoreProvider')
  return store
}

export const toggle = (items: string[], item: string) =>
  items.includes(item) ? items.filter((x) => x !== item) : [...items, item]
