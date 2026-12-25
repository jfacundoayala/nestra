import { useEffect, useRef, useState } from 'react'
import { alone } from '../alone'
import type { Go } from '../App'
import { Bot, Choice, CopyRequest } from '../components/Basics'
import { LimitBoard } from '../components/LimitBoard'
import { Progress } from '../components/Progress'
import { Trouble } from '../components/Trouble'
import { TxLink } from '../components/TxLink'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY_DEPOSIT } from '../purchase/demo'
import { approved, follow, type Doing, type Say } from '../purchase/doing'
import { colorOf } from '../purchase/limit'
import { UNIT } from '../purchase/money'
import { keepBuy } from '../purchase/proof'
import { network } from '../stellar/network'
import type { Memory, PracticeBuy, Wallet } from '../stellar/permit'
import { latest, useStore } from '../store'
import { whyOf, type Problem } from '../useRun'

const LIMITS = [30, 50, 100]
const LASTS: [number, TextKey][] = [[1, 'limitDay'], [7, 'limitWeek'], [30, 'limitMonth']]
/** What went wrong, for the person. Anything else is the network. */
const WHY: Partial<Record<Problem, TextKey>> = { refused: 'refused', cancelled: 'cancelled', elsewhere: 'elsewhere' }
/** Giving the first limit also brings the test money, and that is normally over by then. */
const SLOW = 40_000

const stellar = () => import('../stellar/permit')
type Told = { text: TextKey; proof?: string; refused?: boolean }

/** The person lets an agent spend up to a limit, and sees Stellar keep it (docs/agents.md). */
export function Limit({ go }: { go: Go }) {
  const { t, amount, english } = useLanguage()
  const { visit, update } = useStore()
  const me = visit!.account!.address
  const [wallet, setWallet] = useState<Wallet>()
  const [practice, setPractice] = useState<string>()
  const [mine, setMine] = useState(false)
  const [agent, setAgent] = useState('')
  const [limit, setLimit] = useState(LIMITS[0]!)
  const [days, setDays] = useState(7)
  const [busy, setBusy] = useState(true)
  const [doing, setDoing] = useState<Doing>()
  const [problem, setProblem] = useState<TextKey>()
  const [told, setTold] = useState<Told>()
  const message = useRef<HTMLDivElement>(null)

  const [asked, heard] = [useRef(0), useRef(0)]
  /** A slow answer never covers a newer one. */
  const look = async () => {
    const mine = ++asked.current
    const now = await (await stellar()).readWallet(visit!)
    if (mine > heard.current) setWallet(now)
    heard.current = Math.max(mine, heard.current)
  }
  // Two taps in the same instant arrive before the button knows that it is busy.
  const running = useRef(false)
  /** `steps`: the ones of this work, for the count. */
  async function run(steps: TextKey[], work: (say: Say) => Promise<Told | undefined>) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    setTold(undefined)
    let answer: Told | undefined
    try {
      answer = await work(follow(steps, setDoing))
    } catch (error) {
      console.error(error)
      setProblem((error as Error)?.name === 'BadAddress' ? 'limitBadAddress' : WHY[whyOf(error)] ?? 'notSent')
    }
    // Before telling it, so the figures are the new ones. Also after an error: the network may have done it all the same.
    await look().catch(look).catch((error) => {
      console.error(error)
      if (!wallet) setProblem('notSent')
    })
    setTold(answer)
    setBusy(false)
    setDoing(undefined)
    running.current = false
  }

  /** What the page keeps of a purchase that is on its way. */
  const memory = (say: Say): Memory => ({ read: () => latest().visit!, remember: (unsure) => update(({ visit: now }) => ({ visit: { ...now!, unsure } })), say })
  /** How a purchase of the practice agent ended, or nothing when there was none. */
  async function ended(buying: Promise<PracticeBuy | undefined>): Promise<Told | undefined> {
    try {
      const done = await buying
      if (!done) return
      // The order screen links its steps to this transaction, and to no other.
      update(({ visit: now }) => ({ visit: { ...now!, agentBuys: keepBuy(now!.agentBuys, network!.nestra, done.purchase, done.hash) } }))
      return { text: 'limitBought', proof: done.hash }
    } catch (error) {
      if ((error as Error).name === 'OverLimit') return { text: 'limitOver', refused: true }
      throw error
    }
  }
  const buy = () => run([], async (say) => ended((await stellar()).practiceBuy(memory(say))))
  /** The first time, the account gets its test money and the page a key for the practice agent. */
  const start = () => run([], async (say) => {
    const { addressOf, fillPocket, isBuying, lastBuy, newKey } = await stellar()
    const secret = visit!.practice ?? newKey()
    if (!visit!.practice) update(({ visit: now }) => ({ visit: { ...now!, practice: secret } }))
    setPractice(addressOf(secret))
    // The person left in the middle of a purchase, or closed the page before its answer came. Nobody asked for another one.
    if (isBuying() || latest().visit!.unsure) {
      say('limitBuying')
      const told = await ended(lastBuy(memory(say)))
      if (told) return told
    }
    await fillPocket(visit!, undefined, say)
    return undefined
  })
  useEffect(() => void start(), [me])

  const permit = wallet?.permit
  const isPractice = permit?.agent === practice
  // The person's own agent buys somewhere else, the change takes a moment, and a permission may arrive after
  // its answer got lost: the page asks from time to time.
  useEffect(() => {
    if (!wallet || busy) return
    const timer = setInterval(() => { if (!document.hidden) void look().catch(console.error) }, 8000)
    return () => clearInterval(timer)
  }, [!wallet, busy])
  useEffect(() => setProblem(undefined), [permit?.agent]) // it did happen
  // The button that was tapped may be gone, and a screen reader would be left nowhere.
  useEffect(() => {
    if (told && document.activeElement === document.body) message.current?.focus()
  }, [told])

  const chosen = mine ? agent.trim() : practice
  /** One fingerprint, and its transaction. */
  const sign = (text: TextKey, doing: TextKey, work: (say: Say) => Promise<string>) => run(approved(doing), async (say) => {
    let proof: string | undefined
    await alone(async () => { proof = await work(say) })
    return { text, proof }
  })
  const give = () => sign('limitGiven', 'doingLimit', async (say) => (await stellar()).giveLimit(visit!, chosen!, BigInt(limit) * UNIT, days, say))
  const stop = () => sign('limitStopped', 'doingStop', async (say) => (await stellar()).stopLimit(visit!, say))
  /** The page gives the practice agent its test money. The person's own needs what the account has. */
  const enough = !!permit && permit.left >= EMILY_DEPOSIT && (isPractice || wallet!.money >= EMILY_DEPOSIT)
  const request = t('limitAsk', { site: `${location.origin}/api/agents`, account: me, limit: permit ? amount(permit.limit) : '' })

  return (
    <div className="panel agent" data-testid="limit" aria-busy={busy}>
      <div className="who">
        <Bot />
        <h2>{t(!permit ? 'limitTitle' : isPractice ? 'limitPractice' : 'limitYours')}</h2>
        {permit && <small className={`state ${enough ? 'on' : ''}`}>{t(enough ? 'limitOn' : 'limitShort')}</small>}
      </div>
      {permit
        ? <LimitBoard orders={wallet!.orders} limit={permit.limit} left={permit.left} refused={told?.refused} />
        : <><p>{t('limitLead')}</p><LimitBoard limit={BigInt(limit) * UNIT} /></>}
      <div ref={message} className="told" aria-live="polite" tabIndex={-1}>
        {told && (
          <div className={`box ${told.refused ? 'no' : 'yes'}`}>
            {t(told.text, { left: permit ? amount(permit.left) : '' })}
            {' '}<TxLink hash={told.proof}>{t('seeProof')}</TxLink>
          </div>
        )}
      </div>
      {!!wallet?.orders.length && (
        <div className="bought">
          <span>{t('limitOrders')}</span>
          {wallet.orders.map(({ mailbox }, i) => <button key={mailbox} onClick={() => go(`order/${mailbox}`)}><i aria-hidden="true" className={`color-${colorOf(wallet.orders, i)}`} />{t('limitOrder', { n: `${wallet.orders.length - i}` })}</button>)}
        </div>
      )}
      {problem && <p role="alert">{t(problem)}</p>}
      <Trouble busy={busy} patience={SLOW} />
      <Progress doing={doing} />
      {!wallet ? (
        <button className="cta wide" disabled={busy} onClick={() => void start()}>{t(busy ? 'caseRunning' : 'limitRetry')}</button>
      ) : !permit ? (
        <>
          <Choice label={t('limitCap')} value={limit} onChange={setLimit} options={LIMITS.map((n) => [n, `${n} USDC`])} />
          <Choice label={t('limitLasts')} value={days} onChange={setDays} options={LASTS.map(([n, text]) => [n, t(text)])} />
          <Choice label={t('limitWho')} value={mine} onChange={setMine} options={[[false, t('limitPractice')], [true, t('limitMine')]]} />
          {mine ? <label>{t('limitAddress')}<input value={agent} spellCheck={false} autoCapitalize="characters" placeholder="G…" aria-invalid={problem === 'limitBadAddress'} onChange={(e) => setAgent(e.target.value)} /></label> : <small data-testid="practice-real">{t('practiceReal')}</small>}
          <button className="cta wide" disabled={busy || !chosen} onClick={() => void give()}>{t(busy ? 'caseRunning' : 'limitGive')}</button>
        </>
      ) : (
        <>
          {isPractice
            ? <><button className="cta wide" disabled={busy} onClick={() => void buy()}>{t(busy ? 'caseRunning' : permit.left < permit.limit ? 'limitBuyAgain' : 'limitBuy')}</button><small data-testid="practice-real">{t('practiceReal')}</small></>
            : <CopyRequest text={request} />}
          <button className="outline wide" disabled={busy} onClick={() => void stop()}>{t('limitStop')}</button>
        </>
      )}
      {wallet && (
        <dl className="facts">
          <div><dt>{t('limitMoney')}</dt><dd>{amount(wallet.money)}</dd></div>
          {permit && <div><dt>{t('limitUntil')}</dt><dd>{permit.ends.toLocaleDateString(english ? 'en-US' : 'es-AR', { day: 'numeric', month: 'long' })}</dd></div>}
          <div><dt>{t('limitShop')}</dt><dd>{t('limitDemoShop')}</dd></div>
        </dl>
      )}
      <small>{t('limitHonest')}</small>
    </div>
  )
}
