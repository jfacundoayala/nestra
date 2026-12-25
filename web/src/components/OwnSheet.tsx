import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import type { Placed, Size } from '../layout/pack'
import { TIERS } from '../purchase/demo'
import { withFee, type Money } from '../purchase/money'
import { depositFor, keepOwn, keptOwn, MAX_SPOTS, MIN_SPOTS, MOST_DEPOSIT, OPEN_MINUTES, OWN_STEPS, spotsOf, spotsWrong, type OwnSheet as Own, type OwnStep, type StoredSpot } from '../purchase/own'
import { network } from '../stellar/network'
import { latest, useStore, type Visit } from '../store'
import { whyOf, type Problem } from '../visit'
import { Line, sizeText } from './Basics'
import { Trouble } from './Trouble'

const STEP: Record<OwnStep, TextKey> = { shop: 'ownStepShop', create: 'ownStepCreate', workshop: 'ownStepWorkshop', layout: 'ownStepLayout', open: 'ownStepOpen', money: 'ownStepMoney', take: 'ownStepTake' }
/** The Stellar library is large, so it only loads when it is needed. */
const stellar = () => import('../stellar/own')
/** The network's clock and the person's are never quite the same. */
const MARGIN = 6_000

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

  /** Each step is kept as it happens, so leaving the page loses nothing that was sent. */
  function write(change: (was: Own | undefined) => Own | undefined) {
    last.current = change(last.current)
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
    const mine = last.current
    if (mine?.id === undefined || !mine.buyer) return
    const { deadline, stored } = await (await stellar()).readOwn(mine.id, mine.buyer)
    write((was) => was && { ...was, deadline, stored })
  }

  useEffect(() => {
    if (network && own?.links.take) void run(refresh)
  }, [])
  const closes = own?.deadline === undefined ? undefined : own.deadline * 1000 + MARGIN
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
    write(() => ({ nestra: network!.nestra, plan, pieces, seat: mine, deposit: String(deposit), links: {}, done: [] }))
    await openOwn(await visitor(), { sheet, placed, seats, seat: mine, deposit }, (step, { hash, id, buyer }) => write((was) => was && {
      ...was,
      done: [...was.done, step],
      links: { ...was.links, ...(hash && { [step]: hash }) },
      ...(id !== undefined && { id, deadline: Math.floor(Date.now() / 1000) + OPEN_MINUTES * 60 }),
      ...(buyer && { buyer }),
    }))
    await refresh()
  })

  const back = () => run(async () => {
    const mine = last.current
    if (mine?.id === undefined || !mine.buyer) return
    const { closeOwn } = await stellar()
    const done = await closeOwn(await visitor(), mine.id, mine.buyer)
    write((was) => was && { ...was, returned: String(done.amount), links: { ...was.links, back: done.back, ...(done.close && { close: done.close }) } })
    await refresh()
  })

  const link = (hash?: string) => hash && network?.explorer && <> <a href={`${network.explorer}/tx/${hash}`} target="_blank" rel="noreferrer">{t('proof')} ↗</a></>
  const taken = !!own?.links.take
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
          {busy && !taken && <small role="status">{t('ownBusy')}</small>}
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
          {network && taken && (own.returned !== undefined ? (
            <p>{t('ownReturned', { amount: amount(BigInt(own.returned)) })}{link(own.links.close)}{link(own.links.back)}</p>
          ) : (
            <>
              <small>{t('ownAfter', { minutes: OPEN_MINUTES })}</small>
              <button className="outline" disabled={busy || closes === undefined || now < closes} onClick={back}>{t('ownBack', { deposit: amount(BigInt(own.deposit)) })}</button>
              {closes !== undefined && now < closes && <small role="status">{t('ownWait', { minutes: OPEN_MINUTES })}</small>}
            </>
          ))}
          {!busy && (!network || !taken || own.returned !== undefined) && <button className="small" onClick={() => { setProblem(undefined); write(() => undefined) }}>{t('ownAgain')}</button>}
        </div>
      )}
    </div>
  )
}
