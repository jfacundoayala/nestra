import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { network } from './stellar/network'
import { onMove } from './address'
import { inThat, unlessAnother, useStore, type Step, type Visit } from './store'

/** Emily's steps for the screens: on Stellar when there is a deployment, simulated when there is not. */
export type Problem = 'failed' | 'refused' | 'unknown' | 'cancelled'
interface VisitState {
  real: boolean
  /** Her purchase exists and she can act. */
  prepared: boolean
  busy: boolean
  /** 'refused': the approval was not what she tapped, so nothing was signed. 'unknown': no account behind that fingerprint. 'cancelled': she said no. */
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
const WHY: Record<string, Problem> = { NotWhatWasTapped: 'refused', NoAccount: 'unknown', NotAllowedError: 'cancelled' }
/** Libraries wrap the error of the browser in their own. */
export function whyOf(error: unknown): Problem {
  for (let one = error as Error | undefined; one; one = one.cause as Error | undefined) if (WHY[one.name]) return WHY[one.name]!
  return 'failed'
}
/** The Stellar library is large, so it only loads when it is needed. */
const stellar = () => import('./stellar/visit')
const fresh = (secret: string): Visit => ({ nestra: network!.nestra, demo: network!.demo, secret, links: {} })

export function VisitProvider({ children }: { children: ReactNode }) {
  const { step, visit: saved, update } = useStore()
  // A visit from an older deployment is of no use.
  const visit = saved?.nestra === network?.nestra ? saved : undefined
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const running = useRef(false)

  async function run(work: () => Promise<void>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      await work()
    } catch (error) {
      console.error(error)
      setProblem(whyOf(error))
    }
    running.current = false
    setBusy(false)
  }

  // What the browser remembers may be old: the contract has the last word.
  useEffect(() => {
    if (network && visit?.id !== undefined) void run(async () => {
      const step = await (await stellar()).readStep(visit)
      update(inThat(visit, () => ({ step })))
    })
  }, [])
  // What went wrong belongs to the screen where it happened.
  useEffect(() => onMove(() => setProblem(undefined)), [])

  function enter(how: 'fingerprint' | 'trial') {
    if (!network || visit?.id !== undefined) return
    void run(async () => {
      const { makeAccount, newKey, prepare } = await stellar()
      let mine = visit ?? fresh(newKey())
      if (how === 'fingerprint' && !mine.account) mine = { ...mine, account: await makeAccount(mine) }
      update(unlessAnother(() => ({ step: 'none', visit: mine })))
      const id = await prepare(mine)
      update(unlessAnother((now) => ({ visit: { ...now, ...mine, id } }))) // keeps what another screen added, and the account this purchase is for
    })
  }

  const state: VisitState = {
    real: !!network,
    prepared: !network || visit?.id !== undefined,
    busy,
    problem,
    account: visit?.account?.address,
    unfinished: !!network && !visit?.account && !['none', 'picked', 'returned'].includes(step),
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
      void run(async () => {
        const { makeAccount, newKey } = await stellar()
        const mine = visit ?? fresh(newKey())
        const account = await makeAccount(mine)
        // A purchase already started without the account cannot change hands.
        update({ step: 'none', visit: { ...mine, account, id: undefined, links: {} } })
      })
    },
    openKnown: (join) => {
      if (!network || visit?.account) return
      void run(async () => {
        const { newKey, openKnown, prepare } = await stellar()
        const known = await openKnown(visit ?? fresh(newKey()))
        update(known)
        if (!join || known.visit.id !== undefined) return
        const id = await prepare(known.visit)
        update(unlessAnother((now) => ({ visit: { ...now, ...known.visit, id } })))
      })
    },
    advance: (next) => {
      if (!network) return update({ step: next })
      if (!visit) return
      void run(async () => {
        const { advance, finish, readStep } = await stellar()
        let done: Step | undefined
        let problem: unknown
        try {
          const hash = await advance(visit, next)
          done = next
          update(inThat(visit, (now) => ({ visit: { ...now, links: { ...now.links, [next]: hash } } })))
          if (next === 'picked') void finish(visit).catch(console.error) // she does not have to wait for it
        } catch (error) {
          problem = error
        }
        // Also after an error: the network may have done it all the same, and then there is nothing to tell.
        const now = await readStep(visit).catch(() => done)
        if (now) update(inThat(visit, () => ({ step: now })))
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
