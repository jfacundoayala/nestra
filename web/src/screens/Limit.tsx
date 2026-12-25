import { useEffect, useRef, useState } from 'react'
import type { Go } from '../App'
import { Bot, Choice, CopyRequest } from '../components/Basics'
import { LimitBoard } from '../components/LimitBoard'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY_DEPOSIT } from '../purchase/demo'
import { colorOf } from '../purchase/limit'
import { UNIT } from '../purchase/money'
import { keepBuy } from '../purchase/proof'
import { network } from '../stellar/network'
import type { Wallet } from '../stellar/permit'
import { useStore } from '../store'
import { whyOf, type Problem } from '../visit'

const LIMITS = [30, 50, 100]
const LASTS: [number, TextKey][] = [[1, 'limitDay'], [7, 'limitWeek'], [30, 'limitMonth']]
/** What went wrong, for the person. Anything else is the network. */
const WHY: Partial<Record<Problem, TextKey>> = { refused: 'refused', cancelled: 'cancelled' }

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
  const [busy, setBusy] = useState<TextKey | undefined>('limitFilling')
  const [problem, setProblem] = useState<TextKey>()
  const [told, setTold] = useState<Told>()
  const message = useRef<HTMLDivElement>(null)

  const asked = useRef(0)
  /** A slow answer never covers a newer one. */
  const look = async () => {
    const mine = ++asked.current
    const now = await (await stellar()).readWallet(visit!)
    if (mine === asked.current) setWallet(now)
  }
  async function run(what: TextKey, work: () => Promise<Told | undefined>) {
    setBusy(what)
    setProblem(undefined)
    setTold(undefined)
    let answer: Told | undefined
    try {
      answer = await work()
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
    setBusy(undefined)
  }

  const buy = (who = visit!) => run('limitBuying', async () => {
    try {
      const { hash, purchase } = await (await stellar()).practiceBuy(who, (unsure) => update(({ visit: now }) => ({ visit: { ...now!, unsure } })))
      // The order screen links its steps to this transaction, and to no other.
      update(({ visit: now }) => ({ visit: { ...now!, agentBuys: keepBuy(now!.agentBuys, network!.nestra, purchase, hash) } }))
      return { text: 'limitBought', proof: hash }
    } catch (error) {
      if ((error as Error).name === 'OverLimit') return { text: 'limitOver', refused: true }
      throw error
    }
  })
  /** The first time, the account gets its test money and the page a key for the practice agent. */
  async function start() {
    let left = false
    await run('limitFilling', async () => {
      const [{ Keypair }, { fillPocket, isBuying }] = await Promise.all([import('@stellar/stellar-sdk'), stellar()])
      const secret = visit!.practice ?? Keypair.random().secret()
      if (!visit!.practice) update(({ visit: now }) => ({ visit: { ...now!, practice: secret } }))
      setPractice(Keypair.fromSecret(secret).publicKey())
      left = isBuying()
      if (!left) await fillPocket(visit!)
      return undefined
    })
    if (left) await buy() // the person left in the middle of a purchase, and came back
  }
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
  const give = () => run('sending', async () => ({ text: 'limitGiven', proof: await (await stellar()).giveLimit(visit!, chosen!, BigInt(limit) * UNIT, days) }))
  const stop = () => run('sending', async () => ({ text: 'limitStopped', proof: await (await stellar()).stopLimit(visit!) }))
  /** The page gives the practice agent its test money. The person's own needs what the account has. */
  const enough = !!permit && permit.left >= EMILY_DEPOSIT && (isPractice || wallet!.money >= EMILY_DEPOSIT)
  const request = t('limitAsk', { site: `${location.origin}/api/agents`, account: me, limit: permit ? amount(permit.limit) : '' })

  return (
    <div className="panel agent" data-testid="limit" aria-busy={!!busy}>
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
            {told.proof && network?.explorer && <> <a href={`${network.explorer}/tx/${told.proof}`} target="_blank" rel="noreferrer">{t('seeProof')} ↗</a></>}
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
      {!wallet ? (
        <button className="cta wide" disabled={!!busy} onClick={() => void start()}>{t(busy ?? 'limitRetry')}</button>
      ) : !permit ? (
        <>
          <Choice label={t('limitCap')} value={limit} onChange={setLimit} options={LIMITS.map((n) => [n, `${n} USDC`])} />
          <Choice label={t('limitLasts')} value={days} onChange={setDays} options={LASTS.map(([n, text]) => [n, t(text)])} />
          <Choice label={t('limitWho')} value={mine} onChange={setMine} options={[[false, t('limitPractice')], [true, t('limitMine')]]} />
          {mine ? <label>{t('limitAddress')}<input value={agent} spellCheck={false} autoCapitalize="characters" placeholder="G…" aria-invalid={problem === 'limitBadAddress'} onChange={(e) => setAgent(e.target.value)} /></label> : <small data-testid="practice-real">{t('practiceReal')}</small>}
          <button className="cta wide" disabled={!!busy || !chosen} onClick={() => void give()}>{t(busy ?? 'limitGive')}</button>
        </>
      ) : (
        <>
          {isPractice
            ? <><button className="cta wide" disabled={!!busy} onClick={() => void buy()}>{t(busy ?? (permit.left < permit.limit ? 'limitBuyAgain' : 'limitBuy'))}</button><small data-testid="practice-real">{t('practiceReal')}</small></>
            : <CopyRequest text={request} />}
          <button className="outline wide" disabled={!!busy} onClick={() => void stop()}>{t('limitStop')}</button>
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
