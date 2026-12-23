import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { network } from './stellar/network'
import { useStore, type Step } from './store'

/** Caro's steps for the screens: on Stellar when there is a deployment, simulated when there is not. */
interface VisitState {
  real: boolean
  /** Her purchase exists and she can act. */
  prepared: boolean
  busy: boolean
  /** 'refused': the approval was not what she tapped, so nothing was signed. */
  problem?: 'failed' | 'refused'
  /** The person already made their NESTRA account in this browser. */
  account?: string
  /** This device can ask for a fingerprint or a face. */
  fingerprint: boolean
  /** Gets things ready behind the scenes, before the person chooses how to enter. */
  arrive: () => void
  enter: (how: 'fingerprint' | 'trial') => void
  /** Only the NESTRA account, without joining the demo's purchase. */
  openAccount: () => void
  advance: (next: Step) => void
}

const VisitContext = createContext<VisitState | null>(null)
/** The Stellar library is large, so it only loads when it is needed. */
const stellar = () => import('./stellar/visit')

export function VisitProvider({ children }: { children: ReactNode }) {
  const { visit: saved, update } = useStore()
  // A visit from an older deployment is of no use.
  const visit = saved?.nestra === network?.nestra ? saved : undefined
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<'failed' | 'refused'>()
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
      setProblem((error as Error)?.name === 'NotWhatWasTapped' ? 'refused' : 'failed')
    }
    running.current = false
    setBusy(false)
  }

  // What the browser remembers may be old: the contract has the last word.
  useEffect(() => {
    if (network && visit?.id !== undefined) void run(async () => update({ step: await (await stellar()).readStep(visit) }))
  }, [])

  function enter(how: 'fingerprint' | 'trial') {
    if (!network || visit?.id !== undefined) return
    void run(async () => {
      const { makeAccount, newKey, prepare } = await stellar()
      let mine = visit ?? { nestra: network!.nestra, secret: newKey(), links: {} }
      if (how === 'fingerprint' && !mine.account) mine = { ...mine, account: await makeAccount(mine) }
      update({ step: 'none', visit: mine })
      update({ visit: { ...mine, id: await prepare(mine) } })
    })
  }

  const state: VisitState = {
    real: !!network,
    prepared: !network || visit?.id !== undefined,
    busy,
    problem,
    account: visit?.account?.address,
    fingerprint: 'PublicKeyCredential' in globalThis,
    arrive: () => {
      if (!network || visit?.id !== undefined) return
      if (visit?.account) return enter('fingerprint')
      void stellar().then(({ newKey, warmUp }) => {
        const mine = visit ?? { nestra: network!.nestra, secret: newKey(), links: {} }
        if (!visit) update({ step: 'none', visit: mine })
        return warmUp(mine)
      }).catch(console.error) // entering asks again, and there the person sees it
    },
    enter,
    openAccount: () => {
      if (!network || visit?.account) return
      void run(async () => {
        const { makeAccount, newKey } = await stellar()
        const mine = visit ?? { nestra: network!.nestra, secret: newKey(), links: {} }
        const account = await makeAccount(mine)
        // A purchase already started without the account cannot change hands.
        update({ step: 'none', visit: { ...mine, account, id: undefined, links: {} } })
      })
    },
    advance: (next) => {
      if (!network) return update({ step: next })
      if (!visit) return
      void run(async () => {
        const { advance, finish, readStep } = await stellar()
        try {
          const hash = await advance(visit, next)
          update({ visit: { ...visit, links: { ...visit.links, [next]: hash } } })
          if (next === 'picked') void finish(visit).catch(console.error) // she does not have to wait for it
        } finally {
          // Also after an error: the network may have done it all the same.
          update({ step: await readStep(visit) })
        }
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
