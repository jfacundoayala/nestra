import { createContext, useContext, useEffect, type ReactNode } from 'react'
import { network } from './stellar/network'
import { onMove } from './address'
import { alone, Elsewhere } from './alone'
import { askPending, noting, pendingIn } from './pending'
import { approved, EMILY_DOES, type Doing, type Say } from './purchase/doing'
import type { TextKey } from './i18n/texts'
import { inThat, latest, NOTHING, useStore, type Step, type Visit } from './store'
import { useRun, type Problem } from './useRun'

/** Emily's steps for the screens: on Stellar when there is a deployment, simulated when there is not. */
interface VisitState {
  real: boolean
  /** Her purchase exists and she can act. */
  prepared: boolean
  busy: boolean
  /** What it is busy with. */
  doing?: Doing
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
  advance: (next: keyof typeof EMILY_DOES) => void
  /** Asks Stellar again how the last step ended, when its answer never came. */
  ask: () => void
}

const NEW_ACCOUNT: TextKey[] = ['doingXlm', 'doingApprove', 'doingAccount']

const VisitContext = createContext<VisitState | null>(null)
/** The Stellar library is large, so it only loads when it is needed. */
const stellar = () => import('./stellar/visit')
const fresh = (secret: string): Visit => ({ nestra: network!.nestra, demo: network!.demo, secret, links: {} })
/** A visit from an older deployment is of no use. */
const current = (saved?: Visit) => (saved?.nestra === network?.nestra ? saved : undefined)

export function VisitProvider({ children }: { children: ReactNode }) {
  const { step, visit: saved, update } = useStore()
  const visit = current(saved)
  const { run: attempt, busy, problem, doing, saying, forgive } = useRun()

  /** One thing at a time, in this tab and in the others. `work` gets what is saved by then, which may not be what the screen shows. */
  const run = (work: (mine?: Visit) => Promise<void>, asked?: boolean) => attempt(() => alone(() => work(current(latest().visit))), asked)

  /** The person decided looking at this screen. If another tab has changed the purchase since, they look again first. */
  function sameAsSeen(mine?: Visit) {
    if (mine?.id !== visit?.id || latest().step !== step) throw new Elsewhere('another tab moved')
  }

  /** How what has no answer ended. The proof of a step that did get in goes with the others. */
  const settle = async (mine: Visit) => askPending(mine.id, (await stellar()).happened, ({ step, hash }) => update(inThat(mine, (now) => ({ visit: { ...now, links: { ...now.links, [step]: hash } } }))))

  /**
   * What the browser remembers may be old: the contract has the last word. A step without an answer may still get in, so the
   * screen shows what there is and the page asks for that step. Until it knows how it ended, nothing else is sent.
   */
  async function look(mine: Visit): Promise<Step> {
    const { readStep } = await stellar()
    const read = async () => {
      const { step, reviewUntil } = await readStep(mine)
      update(inThat(mine, (now) => ({ step, visit: { ...now, reviewUntil, ...(!pendingIn(mine.id).length && { paying: undefined }) } })))
      return step
    }
    const step = await read()
    if (!pendingIn(mine.id).length) return step
    saying()('doingAsk')
    await settle(mine)
    return read()
  }

  // If another tab is acting, it writes the answer itself.
  const ask = (asked: boolean) => run(async (mine) => {
    if (mine?.id === undefined) return
    saying()('sellerReading')
    if (await look(mine) !== 'none' || pendingIn(mine.id).length || !(await (await stellar()).shut(mine))) return
    // Whoever comes back after a month gets a new purchase, with the same key and account.
    update(inThat(mine, (now) => ({ visit: { ...now, ...NOTHING } })))
  }, asked)
  useEffect(() => { if (network && visit?.id !== undefined) void ask(false) }, [])
  // What went wrong belongs to the screen where it happened.
  useEffect(() => onMove(forgive), [])

  /** Puts them in a purchase of the demo. It keeps what other screens added meanwhile. */
  async function join(mine: Visit, say: Say) {
    const { value, hash } = await (await stellar()).setUp(mine, 'LastSpot', say)
    update(({ visit: now }) => ({ step: 'none', visit: { ...now, ...mine, ...NOTHING, id: value as number, opened: hash } }))
  }

  function enter(how: 'fingerprint' | 'trial') {
    if (!network || visit?.id !== undefined) return
    void run(async (saved) => {
      if (saved?.id !== undefined) return // another tab prepared it, and this one already shows it
      const { makeAccount, newKey } = await stellar()
      let mine = saved ?? fresh(newKey())
      const say = saying(mine.account ? [] : how === 'fingerprint' ? [...NEW_ACCOUNT, 'doingOrder'] : ['doingXlm', 'doingOrder'])
      if (how === 'fingerprint' && !mine.account) mine = { ...mine, account: await makeAccount(mine, say) }
      update(({ visit: now }) => ({ step: 'none', visit: { ...now, ...mine } }))
      await join(mine, say)
    })
  }

  const state: VisitState = {
    real: !!network,
    prepared: !network || visit?.id !== undefined,
    busy,
    doing,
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
        const account = await makeAccount(mine, saying(NEW_ACCOUNT))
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
        const say = saying() // whether a purchase is prepared at the end depends on what it finds, so nothing is counted
        const known = await openKnown({ ...(saved ?? fresh(newKey())), ...NOTHING }, say)
        update(({ visit: now }) => ({ step: known.step, visit: { ...now, ...known.visit } }))
        if (alsoJoin && known.visit.id === undefined) await join(known.visit, say)
      })
    },
    advance: (next) => {
      if (!network) return update({ step: next })
      if (!visit) return
      void run(async (mine) => {
        sameAsSeen(mine)
        if (!mine) return
        // The last step has no answer yet. If it got in after all, there is nothing to send.
        if (pendingIn(mine.id).length && await look(mine) !== step) return
        const { advance, finish, readStep } = await stellar()
        let done: Step | undefined
        let problem: unknown
        // If the answer never comes, the page still knows that there may be money in it.
        update(inThat(mine, (now) => ({ visit: { ...now, paying: true } })))
        try {
          const { doing, signed } = EMILY_DOES[next]
          const hash = await noting((note) => advance(mine, next, saying(mine.account && signed ? approved(doing) : []), note))
          done = next
          update(inThat(mine, (now) => ({ visit: { ...now, links: { ...now.links, [next]: hash } } })))
          if (next === 'picked') void finish(mine).catch(console.error) // she does not have to wait for it
        } catch (error) {
          problem = error
        }
        // Also after an error: the network may have done it all the same, and then there is nothing to tell.
        const told = await readStep(mine).catch(() => undefined)
        const now = told?.step ?? done
        if (problem && now === next) await settle(mine).catch(() => {}) // the contract has it, so only its proof is missing
        if (now) update(inThat(mine, (was) => ({ step: now, visit: { ...was, ...(told && { reviewUntil: told.reviewUntil }), ...(!pendingIn(mine.id).length && { paying: undefined }) } })))
        if (problem && now !== next) throw problem
      })
    },
    ask: () => void ask(true),
  }
  return <VisitContext value={state}>{children}</VisitContext>
}

export function useVisit(): VisitState {
  const visit = useContext(VisitContext)
  if (!visit) throw new Error('useVisit needs VisitProvider')
  return visit
}
