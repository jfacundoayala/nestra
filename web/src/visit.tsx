import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { network } from './stellar/network'
import { onMove } from './address'
import { alone, Elsewhere } from './alone'
import { inThat, latest, NOTHING, useStore, type Step, type Visit } from './store'

/** Emily's steps for the screens: on Stellar when there is a deployment, simulated when there is not. */
export type Problem = 'failed' | 'refused' | 'unknown' | 'cancelled' | 'elsewhere'
interface VisitState {
  real: boolean
  /** Her purchase exists and she can act. */
  prepared: boolean
  busy: boolean
  /** 'refused': the approval was not what she tapped, so nothing was signed. 'unknown': no account behind that fingerprint. 'cancelled': she said no. 'elsewhere': another tab is acting. */
  problem?: Problem
  /** The person already made their NESTRA account in this browser. */
  account?: string
  /** They are in the middle of a purchase without an account, which cannot change hands. */
  unfinished: boolean
  /** This device can ask for a fingerprint or a face. */
  fingerprint: boolean
  /** Gets things ready behind the scenes, before the person chooses how to enter. */
  arrive: () => void
  enter: (how: 'fingerprint' | 'trial') => void
  /** Only the NESTRA account, without joining the demo's purchase. */
  openAccount: () => void
  /** The account they made on another device, and the purchase it is in (rule W7). `join`: if it is in none, one is prepared. */
  openKnown: (join?: boolean) => void
  advance: (next: Step) => void
}

const VisitContext = createContext<VisitState | null>(null)
const WHY: Record<string, Problem> = { NotWhatWasTapped: 'refused', NoAccount: 'unknown', NotAllowedError: 'cancelled', Elsewhere: 'elsewhere' }
/** Libraries wrap the error of the browser in their own. */
export function whyOf(error: unknown): Problem {
  for (let one = error as Error | undefined; one; one = one.cause as Error | undefined) if (WHY[one.name]) return WHY[one.name]!
  return 'failed'
}
/** The Stellar library is large, so it only loads when it is needed. */
const stellar = () => import('./stellar/visit')
const fresh = (secret: string): Visit => ({ nestra: network!.nestra, demo: network!.demo, secret, links: {} })
/** A visit from an older deployment is of no use. */
const current = (saved?: Visit) => (saved?.nestra === network?.nestra ? saved : undefined)

export function VisitProvider({ children }: { children: ReactNode }) {
  const { step, visit: saved, update } = useStore()
  const visit = current(saved)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const running = useRef(false)

  /** One thing at a time, in this tab and in the others. `work` gets what is saved by then, which may not be what the screen shows. */
  async function run(work: (mine?: Visit) => Promise<void>, asked = true) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      await alone(() => work(current(latest().visit)))
    } catch (error) {
      if (asked || !(error instanceof Elsewhere)) {
        console.error(error)
        setProblem(whyOf(error))
      }
    }
    running.current = false
    setBusy(false)
  }

  /** The person decided looking at this screen. If another tab has changed the purchase since, they look again first. */
  function sameAsSeen(mine?: Visit) {
    if (mine?.id !== visit?.id || latest().step !== step) throw new Elsewhere('another tab moved')
  }

  // What the browser remembers may be old: the contract has the last word. If another tab is acting, it writes the answer itself.
  useEffect(() => {
    if (network && visit?.id !== undefined) void run(async (mine) => {
      if (mine?.id === undefined) return
      const step = await (await stellar()).readStep(mine)
      update(inThat(mine, (now) => ({ step, visit: { ...now, paying: undefined } })))
    }, false)
  }, [])
  // What went wrong belongs to the screen where it happened.
  useEffect(() => onMove(() => setProblem(undefined)), [])

  /** Puts them in a purchase of the demo. It keeps what other screens added meanwhile. */
  async function join(mine: Visit) {
    const { value, hash } = await (await stellar()).setUp(mine, 'LastSpot')
    update(({ visit: now }) => ({ step: 'none', visit: { ...now, ...mine, ...NOTHING, id: value as number, opened: hash } }))
  }

  function enter(how: 'fingerprint' | 'trial') {
    if (!network || visit?.id !== undefined) return
    void run(async (saved) => {
      if (saved?.id !== undefined) return // another tab prepared it, and this one already shows it
      const { makeAccount, newKey } = await stellar()
      let mine = saved ?? fresh(newKey())
      if (how === 'fingerprint' && !mine.account) mine = { ...mine, account: await makeAccount(mine) }
      update(({ visit: now }) => ({ step: 'none', visit: { ...now, ...mine } }))
      await join(mine)
    })
  }

  const state: VisitState = {
    real: !!network,
    prepared: !network || visit?.id !== undefined,
    busy,
    problem,
    account: visit?.account?.address,
    unfinished: !!network && !visit?.account && (!!visit?.paying || !['none', 'picked', 'returned'].includes(step)),
    fingerprint: 'PublicKeyCredential' in globalThis,
    arrive: () => {
      if (!network || visit?.id !== undefined) return
      if (visit?.account) return enter('fingerprint')
      void stellar().then(({ newKey, warmUp }) => {
        const mine = visit ?? fresh(newKey())
        // She may have tapped before this was ready, and then she already has her account.
        if (!visit) update(({ visit: now }) => (now ? {} : { step: 'none', visit: mine }))
        return warmUp(mine)
      }).catch(console.error) // entering asks again, and there the person sees it
    },
    enter,
    openAccount: () => {
      if (!network || visit?.account) return
      void run(async (saved) => {
        if (saved?.account) return
        sameAsSeen(saved)
        const { makeAccount, newKey } = await stellar()
        const mine = saved ?? fresh(newKey())
        const account = await makeAccount(mine)
        // A purchase already started without the account cannot change hands.
        update(({ visit: now }) => ({ step: 'none', visit: { ...now, ...mine, ...NOTHING, account } }))
      })
    },
    openKnown: (alsoJoin) => {
      if (!network || visit?.account) return
      void run(async (saved) => {
        if (saved?.account) return
        sameAsSeen(saved)
        const { newKey, openKnown } = await stellar()
        const known = await openKnown({ ...(saved ?? fresh(newKey())), ...NOTHING })
        update(({ visit: now }) => ({ step: known.step, visit: { ...now, ...known.visit } }))
        if (alsoJoin && known.visit.id === undefined) await join(known.visit)
      })
    },
    advance: (next) => {
      if (!network) return update({ step: next })
      if (!visit) return
      void run(async (mine) => {
        sameAsSeen(mine)
        if (!mine) return
        const { advance, finish, readStep } = await stellar()
        let done: Step | undefined
        let problem: unknown
        // If the answer never comes, the page still knows that there may be money in it.
        update(inThat(mine, (now) => ({ visit: { ...now, paying: true } })))
        try {
          const hash = await advance(mine, next)
          done = next
          update(inThat(mine, (now) => ({ visit: { ...now, links: { ...now.links, [next]: hash } } })))
          if (next === 'picked') void finish(mine).catch(console.error) // she does not have to wait for it
        } catch (error) {
          problem = error
        }
        // Also after an error: the network may have done it all the same, and then there is nothing to tell.
        const now = await readStep(mine).catch(() => done)
        if (now) update(inThat(mine, (was) => ({ step: now, visit: { ...was, paying: undefined } })))
        if (problem && now !== next) throw problem
      })
    },
  }
  return <VisitContext value={state}>{children}</VisitContext>
}

export function useVisit(): VisitState {
  const visit = useContext(VisitContext)
  if (!visit) throw new Error('useVisit needs VisitProvider')
  return visit
}
