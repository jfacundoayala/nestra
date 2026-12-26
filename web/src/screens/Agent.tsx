import { useEffect, useRef, useState } from 'react'
import { alone } from '../alone'
import type { Go } from '../App'
import { AgentPaid } from '../components/AgentPaid'
import { Bot, CopyRequest, Line, Page, sizeText, Steps } from '../components/Basics'
import { LimitBoard } from '../components/LimitBoard'
import { Progress, useProgress } from '../components/Progress'
import { SheetPlan } from '../components/SheetPlan'
import { Trouble } from '../components/Trouble'
import { OpenKnown, useLeave } from '../components/OpenKnown'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY, EMILY_DEPOSIT, PIECES } from '../purchase/demo'
import { ANSWERS, approved } from '../purchase/doing'
import { money } from '../purchase/money'
import { keptBuy, real402, txLink } from '../purchase/proof'
import { usePast } from '../past'
import { network, realToo } from '../stellar/network'
import type { AgentOrder, Moment } from '../stellar/order'
import { useStore } from '../store'
import { useRun } from '../useRun'
import { useVisit } from '../visit'
import { Limit } from './Limit'

const NOW: Record<Moment, TextKey> = { waiting: 'agentWaiting', ready: 'agentReady', disputed: 'agentDisputed', paid: 'agentPaid', refunded: 'agentRefunded' }
const STEPS: TextKey[] = ['stepDeposited', 'stepReady', 'stepPicked']
const DONE: Record<Moment, number> = { waiting: 1, ready: 2, disputed: 2, paid: 3, refunded: 0 }

/** What a person needs so their own AI agent buys for them, and the order it made (docs/agents.md). */
export function Agent({ order, go }: { order?: string; go: Go }) {
  const { t, link } = useLanguage()
  return (
    <Page title={t(order ? 'agentOrderTitle' : 'agentTitle')} back={() => go(order ? 'agent' : 'project')}>
      {!network ? (
        <>
          <p>{t('agentNeedsNetwork')}</p>
          <p>{t('agentTwoWays')}</p>
          {/* Nothing can be done here without the network, so there is always a way on. */}
          <div className="actions">
            {realToo && <a className="cta" href={link('#/agent', false)}>{t('agentGoReal')}</a>}
            <button className="outline" onClick={() => go('last-spot')}>{t('seeLastSpot')}</button>
          </div>
          <div className="panel"><AgentPaid route="own" /></div>
        </>
      ) : order ? <Order mailbox={order} go={go} /> : <Invite go={go} />}
      {network && <small className="notice">{t('onStellar')}.</small>}
    </Page>
  )
}

function Account() {
  const { t } = useLanguage()
  const { busy, doing, problem, openAccount, fingerprint } = useVisit()
  const leave = useLeave()
  return (
    <>
      <Trouble problem={problem} busy={busy} failed="notPrepared" />
      <Progress doing={doing} />
      <button className="cta wide" disabled={busy || !fingerprint} onClick={() => { if (leave()) openAccount() }}>{t(busy ? 'caseRunning' : 'enterFingerprint')}</button>
      <small>{t(fingerprint ? 'fingerprintHelp' : 'agentNoFingerprint')}</small>
      <OpenKnown />
    </>
  )
}

function Invite({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const { account } = useVisit()
  const { visit } = useStore()
  // The open spot is in the public list. It is asked for each time somebody opens this part,
  // and again when the practice agent buys: that spot is taken, and its link would not answer 402.
  const [opened, setOpened] = useState(0)
  const [open, setOpen] = useState<number>()
  const [failed, setFailed] = useState(false)
  const bought = visit?.agentBuys
  useEffect(() => {
    if (!opened) return
    let here = true
    setOpen(undefined)
    setFailed(false)
    fetch('/api/agents', { signal: AbortSignal.timeout(60_000) }).then((answer) => answer.json()).then(({ spots }: { spots?: { purchase?: number }[] }) => { if (here) { setOpen(spots?.[0]?.purchase); setFailed(typeof spots?.[0]?.purchase !== 'number') } }).catch((error) => { console.error(error); if (here) setFailed(true) })
    return () => { here = false }
  }, [opened, bought])
  const link = real402(location.origin, open, account, { kept: bought, nestra: network!.nestra })
  // Without an account there is nobody to name as the owner, so the order is asked for with our Demo contract in that place.
  // It can receive USDC, which the server checks before it answers 402. Nothing is paid, so nothing ever reaches it.
  const tryLink = real402(location.origin, open, network!.demo)
  return (
    <>
      <p>{t('agentExtra')}</p>
      <p>{t('agentTwoWays')}</p>
      <small className="notice" data-testid="real-practice">{t('agentRealPractice')}</small>
      {account ? <Limit go={go} /> : (
        <div className="panel agent">
          <div className="who"><Bot /><h2>{t('limitTitle')}</h2><small className="state">{t('example')}</small></div>
          <LimitBoard orders={[{ limit: EMILY_DEPOSIT }]} limit={money('50')} left={money('30')} />
          <p>{t('agentLead')}</p>
          <Account />
        </div>
      )}
      {!account && (
        <div className="panel agent try" data-testid="try-402">
          <p>{t('agentTryLead')}</p>
          <button className="outline wide" aria-expanded={opened > 0} onClick={() => setOpened((times) => times + 1)}>{t('agentTryOpen')}</button>
          <div aria-live="polite">
            {opened > 0 && (tryLink ? (
              <p className="see-402"><a href={tryLink} target="_blank" rel="noreferrer">{t('see402')} ↗</a> <small>{t('see402Help')} {t('agentTryStand')}</small></p>
            ) : <small>{t(failed ? 'agentTryNone' : 'agentTryLooking')}</small>)}
          </div>
        </div>
      )}
      {account && (
        <details className="panel other" onToggle={(e) => { if (e.currentTarget.open) setOpened((times) => times + 1) }}>
          <summary>{t('agentOwnWallet')}</summary>
          <p>{t('agentOwnWalletLead')}</p>
          <CopyRequest text={t('agentAsk', { site: `${location.origin}/api/agents`, account, deposit: amount(EMILY_DEPOSIT) })} />
          <small>{t('agentYours', { deposit: amount(EMILY_DEPOSIT) })}</small>
          {link && <p className="see-402"><a href={link} target="_blank" rel="noreferrer">{t('see402')} ↗</a> <small>{t('see402Help')}</small></p>}
        </details>
      )}
    </>
  )
}

function Order({ mailbox, go }: { mailbox: string; go: Go }) {
  const { t, amount } = useLanguage()
  const { visit } = useStore()
  const { account } = useVisit()
  const [order, setOrder] = useState<AgentOrder | 'failed'>()
  const { run, busy, problem, doing, saying } = useRun()
  const progress = useProgress()
  const [proof, setProof] = useState<string>()
  const [asked, heard] = [useRef(0), useRef(0)]
  /** A slow answer never covers a newer one. */
  const look = async () => {
    const mine = ++asked.current
    const now = await (await import('../stellar/order')).readAgentOrder(mailbox)
    if (mine > heard.current) setOrder(now)
    heard.current = Math.max(mine, heard.current)
    return now
  }
  // Until the shop has it ready the page looks again by itself. A network that
  // does not answer is not a wrong link: that is tried again too.
  const unfinished = order && order !== 'failed' && order.unfinished ? order : undefined
  const settled = order && !unfinished
  useEffect(() => {
    if (settled) return
    const again = () => look().catch((error) => ((error as Error).name === 'NotAnOrder' ? setOrder('failed') : console.error(error)))
    void again()
    const timer = setInterval(again, 5000)
    return () => clearInterval(timer)
  }, [mailbox, settled])
  // Closing the purchase is the agent's last step. If it forgot, or the network failed, the order would wait for ever.
  // The same with money that can still go back, also when the shop was ready or paid first.
  useEffect(() => {
    if (!unfinished) return
    const close = async () => (await import('../stellar/order')).closeOrder(unfinished)
    void close()
    const timer = setInterval(() => void close(), 30_000)
    return () => clearInterval(timer)
  }, [mailbox, !unfinished])

  const answer = (method: 'confirm' | 'dispute') => run(async () => {
    let failed: unknown
    try {
      await alone(async () => setProof(await (await import('../stellar/order')).answerOrder(visit!, mailbox, method, saying(approved(ANSWERS[method])))))
    } catch (error) {
      failed = error
    }
    // Also after an error: the network may have done it all the same, and then there is nothing to tell.
    const now = await look().catch(console.error)
    if (failed && now?.moment !== (method === 'confirm' ? 'paid' : 'disputed')) throw failed
  })
  // From that moment on the contract does not take a problem any more.
  const late = usePast(order && order !== 'failed' ? order.reviewUntil : undefined)
  if (!order) return <><p role="status">{t('agentLooking')}</p><Trouble busy /></>
  if (order === 'failed') return <p role="alert">{t('agentNotFound')}</p>
  const mine = order.owner === account
  return (
    <div className="panel" aria-live="polite">
      {order.fromDemo && (
        <SheetPlan placed={PIECES} material="mdf" label={({ piece }) => (piece === EMILY ? t('yourPiece', { size: sizeText(PIECES[EMILY]!) }) : '')} className={({ piece }) => (piece === EMILY ? '' : 'others')} />
      )}
      {DONE[order.moment] > 0 && <Steps steps={STEPS} done={DONE[order.moment]} />}
      <p className="say">{t(NOW[order.moment])}</p>
      <Line label={t('agentPut')}>{amount(order.limit)}</Line>
      <Line label={t('agentBack')}>{amount(order.returned)}</Line>
      {order.route && <AgentPaid route={order.route} explorer={network!.explorer} deposit={order.limit} hashes={mine && order.route === 'limit' ? keptBuy(visit?.agentBuys, network!.nestra, order.purchase) : undefined} />}
      <Trouble problem={problem} busy={busy} />
      {order.moment === 'ready' && (mine ? (
        <>
          <small>{t('confirmWarning')}</small>
          <small>{t(late ? 'silentOver' : 'silentPays')}</small>
          <button className="cta wide" disabled={busy} onClick={() => void answer('confirm')}>{busy ? progress(doing) : t('pickedUp')}</button>
          {!late && <button className="outline wide" disabled={busy} onClick={() => { if (confirm(t('agentComplainAsk'))) void answer('dispute') }}>{t('agentComplain')}</button>}
        </>
      ) : <p>{t('agentNotYours')}</p>)}
      <button className="outline wide" onClick={() => go(`happened/${order.purchase}`)}>{t('happenedTitle')}</button>
      {network!.explorer && <a href={txLink(network!.explorer, proof) ?? `${network!.explorer}/contract/${mailbox}`} target="_blank" rel="noreferrer">{t('proof')} ↗</a>}
    </div>
  )
}
