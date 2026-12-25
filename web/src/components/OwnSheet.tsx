import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import type { Placed, Size } from '../layout/pack'
import { TIERS } from '../purchase/demo'
import { withFee, type Money } from '../purchase/money'
import { closesAt, depositFor, forgetOwn, holds, keepOwn, keptOwn, MAX_SPOTS, mayForget, MIN_SPOTS, MOST_DEPOSIT, OPEN_MINUTES, OWN_STEPS, ownPending, spotsOf, spotsWrong, watchOwn, type OwnSheet as Own, type OwnStep, type StoredSpot } from '../purchase/own'
import { network } from '../stellar/network'
import { latest, useStore, type Visit } from '../store'
import { alone, Elsewhere } from '../alone'
import { whyOf, type Problem } from '../visit'
import { Line, sizeText } from './Basics'
import { Trouble } from './Trouble'

const STEP: Record<OwnStep, TextKey> = { shop: 'ownStepShop', create: 'ownStepCreate', workshop: 'ownStepWorkshop', layout: 'ownStepLayout', open: 'ownStepOpen', money: 'ownStepMoney', take: 'ownStepTake' }
/** The Stellar library is large, so it only loads when it is needed. */
const stellar = () => import('../stellar/own')
/** Errors that say the deposit did not move: the network refused it, or the person did not approve it. */
const NOTHING_MOVED = ['Failed', 'Refused']

/**
 * The plan of Cut, opened as a shared sheet in the contract on the test network:
 * one spot for each piece, and the person takes one. Without the network it does
 * the same sums and says that it is a simulation.
 */
export function OwnSheet({ plan, sheet, placed, labels, cutting }: { plan: string; sheet: Size; placed: Placed[] | null; labels: string[]; cutting: Money }) {
  const { t, amount } = useLanguage()
  const { visit, update } = useStore()
  const [own, setOwn] = useState<Own | undefined>(() => (network ? keptOwn(network.nestra) : undefined))
  const [seat, setSeat] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const [now, setNow] = useState(() => Date.now())
  const last = useRef(own)
  const running = useRef(false)

  /** What is kept now, maybe by another tab or by this screen before the person left it. */
  const current = () => (network && keptOwn(network.nestra)) ?? last.current

  /** Each step is kept as it happens, so leaving the page loses nothing that was sent. */
  function write(change: (was: Own | undefined) => Own | undefined) {
    last.current = change(current())
    setOwn(last.current)
    if (network) keepOwn(last.current)
  }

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
    setNow(Date.now())
  }

  /** The contract has the last word about what it keeps. */
  async function refresh() {
    const mine = current()
    if (mine?.id === undefined || !mine.buyer) return
    const asked = Date.now()
    const { deadline, stored, returned } = await (await stellar()).readOwn(mine.id, mine.buyer)
    write((was) => was && was.id !== mine.id ? was : was && {
      ...was, deadline, stored, asked,
      ...(stored.some((spot) => spot.mine) && !was.done.includes('take') && { done: [...was.done, 'take'] }),
      ...(returned > 0n && { returned: String(returned) }),
    })
  }

  /** An answer that got lost is not a lost deposit. When a step fails, the contract says whether it was done. */
  async function orAsk(work: () => Promise<void>, done: (own: Own) => boolean) {
    try {
      await work()
    } catch (error) {
      await refresh().catch(() => {}) // the first error is the one to tell
      if (!last.current || !done(last.current)) throw error
    }
  }

  /** A sheet without a buyer never got to the deposit. If nobody is opening it any more, it can be forgotten. */
  async function check() {
    if (current()?.buyer) return refresh()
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
    if (closes === undefined || own?.returned || closes <= Date.now()) return
    const timer = setTimeout(() => setNow(Date.now()), closes - Date.now())
    return () => clearTimeout(timer)
  }, [closes, own?.returned])

  const count = placed?.length ?? 0
  const seats = placed && !spotsWrong(count) ? spotsOf(placed, cutting) : undefined
  const mine = Math.min(seat, count - 1)
  const deposit = seats && depositFor(seats, mine)
  const tooMuch = deposit !== undefined && deposit > MOST_DEPOSIT
  const pieces = (placed ?? []).map(({ w, h }, index) => ({ label: labels[index] ?? '', w, h }))

  function simulate() {
    if (!seats || deposit === undefined) return
    const stored = seats.map(({ weight, work }, index): StoredSpot => ({ weight: String(weight), work: String(work), mine: index === mine, ...(index === mine && { limit: String(deposit) }) }))
    write(() => ({ nestra: '', plan, pieces, seat: mine, deposit: String(deposit), links: {}, done: [], stored }))
  }

  /** The account they already use in the demo or, without one, a key of this browser that only ever holds test money. */
  async function visitor(): Promise<Visit> {
    const known = latest().visit
    if (known && known.nestra === network!.nestra) return known
    const fresh: Visit = { nestra: network!.nestra, demo: network!.demo, secret: (await import('../stellar/visit')).newKey(), links: {} }
    update({ step: 'none', visit: fresh })
    return fresh
  }

  const open = () => run(async () => {
    if (!placed || !seats || deposit === undefined) return
    const { openOwn } = await stellar()
    await orAsk(() => alone(async () => {
      if (ownPending(network!.nestra)) return write((was) => was) // another tab opened one: it is shown, not replaced
      write(() => ({ nestra: network!.nestra, plan, pieces, seat: mine, deposit: String(deposit), links: {}, done: [] }))
      try {
        await openOwn(await visitor(), { sheet, placed, seats, seat: mine, deposit }, (step, { hash, id, buyer }) => write((was) => was && {
          ...was,
          done: [...was.done, step],
          links: { ...was.links, ...(hash && { [step]: hash }) },
          ...(id !== undefined && { id, deadline: Math.floor(Date.now() / 1000) + OPEN_MINUTES * 60 }),
          ...(buyer && { buyer }),
        }))
      } catch (error) {
        if (!current()?.buyer || NOTHING_MOVED.includes((error as Error)?.name) || ['cancelled', 'refused'].includes(whyOf(error))) write((was) => was && { ...was, unsent: true })
        throw error
      }
    }), holds)
    await refresh()
  })

  const back = () => run(async () => {
    const mine = current()
    if (mine?.id === undefined || !mine.buyer) return
    const { closeOwn } = await stellar()
    const { id, buyer } = mine
    await orAsk(() => alone(async () => {
      const done = await closeOwn(await visitor(), id, buyer)
      write((was) => was && { ...was, returned: String(done.amount), links: { ...was.links, back: done.back, ...(done.close && { close: done.close }) } })
    }), ({ returned }) => returned !== undefined)
    await refresh()
  })

  const again = () => {
    setProblem(undefined)
    if (network) forgetOwn(network.nestra) // it looks at what is kept now, not at what is on the screen
    else write(() => undefined)
  }

  const link = (hash?: string) => hash && network?.explorer && <> <a href={`${network.explorer}/tx/${hash}`} target="_blank" rel="noreferrer">{t('proof')} ↗</a></>
  const taken = !!own && holds(own)
  /** It has not got to the deposit yet, here or in another tab. */
  const opening = !!network && !!own && !own.buyer && !own.unsent
  const prices = <small>{t('ownPrices', { first: amount(withFee(TIERS[0]!.price)), next: amount(withFee(TIERS[1]!.price)) })}</small>

  return (
    <div className="box own" data-testid="own">
      <b>{t('ownTitle')}</b>
      <small className={network ? undefined : 'warn'}>{t(network ? 'ownWhat' : 'ownWhatSim')}</small>
      {!own ? (
        <>
          {prices}
          {!placed ? null : !seats ? <small role="status">{t('ownSpots', { min: MIN_SPOTS, max: MAX_SPOTS, n: count })}</small> : (
            <>
              <label>{t('ownMine')}
                <select value={mine} onChange={(e) => setSeat(Number(e.target.value))}>
                  {pieces.map((piece, index) => <option key={index} value={index}>{piece.label} · {sizeText(piece)}</option>)}
                </select>
              </label>
              <div aria-live="polite">
                <Line label={t('ownDeposit')}>{amount(deposit!)}</Line>
                <small>{t(cutting > 0n ? 'ownDepositNote' : 'ownDepositNoCut')}</small>
                {tooMuch && network && <p className="warn">{t('ownTooMuch', { max: amount(MOST_DEPOSIT) })}</p>}
              </div>
              <Trouble problem={problem} busy={busy} patience={150_000} />
              <button className="cta" disabled={busy || (tooMuch && !!network)} onClick={network ? open : simulate}>{t(network ? 'ownOpen' : 'ownOpenSim')}</button>
              {network && visit?.account && <small>{t('approveHelp')}</small>}
            </>
          )}
        </>
      ) : (
        <div className="own-told" aria-live="polite">
          {network && (
            <ol className="own-steps">
              {OWN_STEPS.map((step, index) => (
                <li key={step} className={own.done.includes(step) ? 'done' : busy && own.done.length === index ? 'now' : undefined}>
                  {own.done.includes(step) ? '✓ ' : ''}{t(STEP[step], { deposit: amount(BigInt(own.deposit)) })}{link(own.links[step])}
                </li>
              ))}
            </ol>
          )}
          {(busy || opening) && !taken && <small role="status">{t('ownBusy')}</small>}
          <Trouble problem={problem} busy={busy} patience={150_000} />
          {own.stored && (
            <>
              <b>{t(network ? 'ownStored' : 'ownStoredSim')}</b>
              {own.id !== undefined && <small>{t('ownPurchase', { id: own.id })}</small>}
              <ul className="own-spots">
                {own.stored.map((spot, index) => (
                  <li key={index} className={spot.mine ? 'mine' : undefined}>
                    <b>{own.pieces[index]?.label} · {own.pieces[index] && sizeText(own.pieces[index])}</b>
                    <span>{t('ownRow', { weight: spot.weight, work: amount(BigInt(spot.work)) })}</span>
                    <span>{spot.limit === undefined ? t('freeSpot') : t(spot.mine ? 'ownTaken' : 'ownTakenOther', { deposit: amount(BigInt(spot.limit)) })}</span>
                  </li>
                ))}
              </ul>
              <small>{t('ownNotStored')}</small>
              {prices}
            </>
          )}
          {network && (own.returned !== undefined ? (
            <p>{t('ownReturned', { amount: amount(BigInt(own.returned)) })}{link(own.links.close)}{link(own.links.back)}</p>
          ) : taken ? (
            <>
              <small>{t('ownAfter', { minutes: OPEN_MINUTES })}</small>
              <button className="outline" disabled={busy || closes === undefined || now < closes} onClick={back}>{t('ownBack', { deposit: amount(BigInt(own.deposit)) })}</button>
              {closes !== undefined && now < closes && <small role="status">{t('ownWait', { minutes: OPEN_MINUTES })}</small>}
            </>
          ) : !busy && !opening && !mayForget(own) && (
            <>
              <small role="status">{t('ownUnsure', { minutes: OPEN_MINUTES })}</small>
              <button className="outline" onClick={() => run(refresh)}>{t('ownAsk')}</button>
            </>
          ))}
          {!busy && (!network || mayForget(own)) && <button className="small" onClick={again}>{t('ownAgain')}</button>}
        </div>
      )}
    </div>
  )
}
