import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

/** Where Caro is in the purchase. With a deployment, the contract answers this. */
export type Step = 'none' | 'deposited' | 'closed' | 'refunded' | 'ready' | 'reported' | 'picked'

export interface Post { id: string; material: string; w: number; h: number; sale: boolean; price: string; place: string }
/** The account a person made with their fingerprint. */
export interface Account { address: string; credential: string }
/** Caro's own purchase on the test network. The key only ever holds test money. */
export interface Visit { nestra: string; secret: string; account?: Account; id?: number; links: Partial<Record<Step, string>> }
interface Data { step: Step; visit?: Visit; list: string[]; favourites: string[]; held: string[]; posts: Post[]; draft?: { material: string; w: number; h: number } }
interface Store extends Data { update: (change: Partial<Data>) => void; restart: () => void }

const EMPTY: Data = { step: 'none', list: [], favourites: [], held: [], posts: [] }
const KEY = 'nestra-demo-1'
const StoreContext = createContext<Store | null>(null)

function load(): Data {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return EMPTY
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(load)
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(data)) }, [data])
  const store: Store = {
    ...data,
    update: (change) => setData((old) => ({ ...old, ...change })),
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
