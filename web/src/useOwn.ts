import { useEffect, useRef, useState } from 'react'
import { alone, Elsewhere } from './alone'
import { keepOwn, keptOwn, forgetOwn, ownPending, watchOwn } from './ownStore'
import { askPending, noting, pendingIn, type Note } from './pending'
import { ANSWERS, approved, type Say } from './purchase/doing'
import type { FoundSheet } from './purchase/join'
import { askAfter, cannotGetIn, closesAt, holds, mayForget, type KeptSheet, type OwnAct } from './purchase/own'
import { DISPUTED, PAID } from './purchase/states'
import type { StepResult } from './stellar/own'
import { network } from './stellar/network'
import { latest, useStore, type Visit } from './store'
import { useRun, whyOf } from './useRun'

/** The Stellar library is large, so it only loads when it is needed. */
const stellar = () => import('./stellar/own')
/** What the contract says once each thing is done, also when its answer got lost. */
const DONE: Record<OwnAct, (own: KeptSheet) => boolean> = {
  close: ({ told }) => told?.status !== 'Open',
  back: ({ told }) => told?.status !== 'Open' && told?.waiting === '0',
  ready: ({ told }) => !!told?.reviewUntil,
  confirm: ({ told }) => told?.state === PAID,
  report: ({ told }) => told?.state === DISPUTED,
}

export type Begin = (visit: Visit, tell: (step: KeptSheet['done'][number], told: StepResult) => void, say: Say, note: Note) => Promise<void>

/** The sheet this browser has in the contract, opened from Cut or joined from a link, and what can be done with it. */
export function useOwn() {
  const { update } = useStore()
  const [own, setOwn] = useState<KeptSheet | undefined>(() => (network ? keptOwn(network.nestra) : undefined))
  const { run: attempt, busy, problem, doing, saying, forgive, running } = useRun()
  const [now, setNow] = useState(() => Date.now())
  const last = useRef(own)

  /** What is kept now, maybe by another tab or by this screen before the person left it. */
  const current = () => (network && keptOwn(network.nestra)) ?? last.current

  /** Each step is kept as it happens, so leaving the page loses nothing that was sent. */
  function write(change: (was: KeptSheet | undefined) => KeptSheet | undefined) {
    last.current = change(current())
    setOwn(last.current)
    if (network) keepOwn(last.current)
  }

  const run = (work: () => Promise<void>) => attempt(work).then(() => setNow(Date.now()))

  /** The contract has the last word about what it keeps. */
  async function refresh() {
    const mine = current()
    if (mine?.id === undefined || !mine.buyer) return
    const asked = Date.now()
    const { deadline, stored, told, returned } = await (await stellar()).readOwn(mine.id, mine.buyer)
    // An answer that took longer than a newer one says nothing new. One from the future comes from a clock that was put right.
    write((was) => !was || was.id !== mine.id || ((was.asked ?? 0) > asked && was.asked! <= Date.now()) ? was : {
      ...was, deadline, stored, told, asked,
      // The spot is theirs, also when the deposit that got in left from another device and the one from here was refused.
      ...(stored.some((spot) => spot.mine) && { unsent: undefined, ...(!was.done.includes('take') && { done: [...was.done, 'take'] }) }),
      ...(returned !== undefined && { returned: String(returned) }),
      // Somebody else has their spot, and it never changes hands. So their deposit is not there and cannot get in.
      ...(stored[was.seat]?.limit !== undefined && !stored.some((spot) => spot.mine) && { unsent: true }),
    })
  }

  /** How what has no answer ended, with the proof of what did get in. Until the network says it, nothing else is sent. False when there was nothing to ask. */
  async function settle(): Promise<boolean> {
    const id = current()?.id
    if (!pendingIn(id).length) return false
    saying()('doingAsk')
    await askPending(id, (await stellar()).happened, ({ step, hash }) => write((was) => was && was.id === id ? { ...was, links: { ...was.links, [step]: hash } } : was))
    await refresh()
    return true
  }

  /** What was sent is done, so an answer that does not come is not a failure of it. The page asks again by itself. */
  const look = () => refresh().catch(console.error)

  /** An answer that got lost is not a lost deposit. When a step fails, the contract says whether it was done. */
  async function orAsk(work: () => Promise<void>, done: (own: KeptSheet) => boolean) {
    try {
      await work()
    } catch (error) {
      await refresh().catch(() => {}) // the first error is the one to tell
      if (!last.current || !done(last.current)) throw error
      await settle().catch(() => {}) // the contract has it, so only its proof is missing
    }
  }

  /** A deposit was signed and nobody knows whether it got in. From now on nothing signed for it is good for long. */
  const doubt = () => write((was) => was && was.buyer && !was.unsent && !holds(was) ? { ...was, unsure: Date.now() } : was)

  /** A sheet without a buyer never got to the deposit. If nobody is opening it any more, it can be forgotten. */
  async function check() {
    if (current()?.buyer) {
      saying()('sellerReading')
      await refresh()
      await alone(async () => { await settle() }).catch((error) => { if (!(error instanceof Elsewhere)) throw error })
      // The page was closed while the deposit was on its way. No other tab is sending it, so the doubt starts now.
      if (current()?.unsure === undefined) await alone(async () => doubt()).catch((error) => { if (!(error instanceof Elsewhere)) throw error })
      return
    }
    try {
      await alone(async () => write((was) => was && !was.buyer ? { ...was, unsent: true } : was))
    } catch (error) {
      if (!(error instanceof Elsewhere)) throw error // it is still being opened, and each step shows here
    }
  }

  useEffect(() => {
    if (!network) return
    const stop = watchOwn(() => { last.current = keptOwn(network!.nestra); setOwn(last.current) })
    if (own && own.returned === undefined && !(own.unsent && !own.buyer)) void run(check)
    return stop
  }, [])
  const closes = own && closesAt(own)
  useEffect(() => {
    if (closes === undefined || closes <= Date.now()) return
    // Somebody may have filled the sheet in its last minute, so the contract is asked before saying that nobody did.
    const timer = setTimeout(() => void refresh().catch(() => {}).then(() => setNow(Date.now())), closes - Date.now())
    return () => clearTimeout(timer)
  }, [closes])
  // The other person acts from another phone, so the page keeps asking until there is nothing left to wait for.
  const waits = !!network && !!own && holds(own)
  useEffect(() => {
    if (!waits) return
    let timer: ReturnType<typeof setTimeout>
    let since = Date.now()
    const ask = () => {
      if (running.current || document.hidden) return
      void refresh().then(() => setNow(Date.now()), () => {}) // the next one asks again
    }
    const wait = () => { timer = setTimeout(() => { ask(); wait() }, askAfter(Date.now() - since)) }
    // Whoever comes back to the tab sees at once what happened meanwhile.
    const back = () => {
      if (document.hidden) return
      clearTimeout(timer)
      since = Date.now()
      ask()
      wait()
    }
    wait()
    document.addEventListener('visibilitychange', back)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', back) }
  }, [waits])

  /** The account they already use in the demo or, without one, a key of this browser that only ever holds test money. */
  async function visitor(): Promise<Visit> {
    const known = latest().visit
    if (known && known.nestra === network!.nestra) return known
    const fresh: Visit = { nestra: network!.nestra, demo: network!.demo, secret: (await import('./stellar/visit')).newKey(), links: {} }
    update({ step: 'none', visit: fresh })
    return fresh
  }

  /** Each step as the network confirms it. One that is done again counts once. */
  const tell = (step: KeptSheet['done'][number], { hash, id, deadline, buyer, shop }: StepResult) => write((was) => was && {
    ...was,
    done: [...was.done.filter((one) => one !== step), step],
    links: { ...was.links, ...(hash && { [step]: hash }) },
    ...(id !== undefined && { id, deadline }),
    ...(buyer && { buyer }),
    ...(shop && { shop }),
  })

  /** Opens a sheet or joins one. Each step is kept as the network confirms it. */
  const begin = (sheet: Pick<KeptSheet, 'plan' | 'pieces' | 'mine' | 'seat' | 'deposit'> & Partial<KeptSheet>, work: Begin) => run(async () => {
    await orAsk(() => alone(async () => {
      if (ownPending(network!.nestra)) return write((was) => was) // another tab opened one: it is shown, not replaced
      write(() => ({ nestra: network!.nestra, links: {}, done: [], ...sheet }))
      let signed = false
      try {
        const who = await visitor()
        signed = !!who.account
        await noting((note) => work(who, tell, saying(), note))
      } catch (error) {
        // Or nothing was signed: there was nobody to deposit yet, or the person did not approve it.
        if (!current()?.buyer || cannotGetIn((error as Error)?.name, signed) || ['cancelled', 'refused'].includes(whyOf(error))) write((was) => was && { ...was, unsent: true })
        else doubt()
        throw error
      }
    }), holds)
    await look()
  })

  /**
   * The deposit once more, when nobody knows whether the first one was sent. A failure here
   * says nothing about the first one, so the sheet stays as it was until the contract answers.
   */
  const retry = () => run(async () => {
    await orAsk(() => alone(async () => {
      await settle()
      await refresh()
      const mine = current()
      if (mine?.id === undefined || !mine.buyer || mine.unsent || holds(mine)) return
      const { id, seat, buyer, deposit } = mine
      // Another deposit is about to be signed, so the wait for certainty starts again when this one ends.
      write((was) => was && { ...was, unsure: undefined })
      try {
        const [{ takeAgain }, who] = [await stellar(), await visitor()]
        await noting((note) => takeAgain(who, { id, seat, buyer, deposit: BigInt(deposit) }, tell, saying(), note))
      } catch (error) {
        doubt()
        throw error
      }
    }), holds)
    await look()
  })

  const act = (what: OwnAct) => run(async () => {
    const mine = current()
    if (mine?.id === undefined || !mine.buyer) return
    const { id, buyer, shop } = mine
    const { closeOwn, readyOwn, sayOwn } = await stellar()
    await orAsk(() => alone(async () => {
      if (await settle() && DONE[what](current()!)) return // the last one got in after all
      const visit = await visitor()
      const signs = (what === 'confirm' || what === 'report') && visit.account?.address === buyer
      const say = saying(what === 'close' ? ['doingClose', 'doingBack'] : signs ? approved(ANSWERS[what]) : [])
      if (what === 'ready') say('doingReady')
      const did = (step: OwnAct, hash: string) => write((was) => (was?.id === id ? { ...was, links: { ...was.links, [step]: hash } } : was))
      await noting(async (note) => what === 'close' || what === 'back' ? closeOwn(visit, id, buyer, did, say, note)
        : did(what, what === 'ready' ? await readyOwn(shop!, id, note) : await sayOwn(visit, id, buyer, what, say, note)))
    }), DONE[what])
    await look()
  })

  /** A sheet where their account has a spot, opened or joined from another device or before this browser lost its memory. */
  const follow = (sheet: FoundSheet) => run(async () => {
    const asked = Date.now()
    const { returned, ...read } = await (await stellar()).readOwn(sheet.id, sheet.buyer)
    await alone(async () => {
      if (!ownPending(network!.nestra)) write(() => ({ nestra: network!.nestra, links: {}, done: ['take'], ...sheet, ...read, asked, ...(returned !== undefined && { returned: String(returned) }) }))
    })
  })

  const again = () => {
    forgive()
    if (network) forgetOwn(network.nestra) // it looks at what is kept now, not at what is on the screen
    else write(() => undefined)
  }

  return {
    own, busy, doing, problem, now, write, begin, follow, retry, act, again,
    /** Asked by hand. It goes through `check`, so a doubt that could not be written when the page opened is written now. */
    refresh: () => run(check),
    /** The date of the offer is past for sure. */
    closed: closes !== undefined && now >= closes,
    /** It has not got to the deposit yet, here or in another tab. */
    opening: !!network && !!own && !own.buyer && !own.unsent,
    forgettable: !own || !network || mayForget(own),
  }
}
export type Own = ReturnType<typeof useOwn>
