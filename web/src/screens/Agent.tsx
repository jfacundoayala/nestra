import { useEffect, useState } from 'react'
import type { Go } from '../App'
import { AgentPaid } from '../components/AgentPaid'
import { Bot, CopyRequest, Line, Page, sizeText, Steps } from '../components/Basics'
import { LimitBoard } from '../components/LimitBoard'
import { SheetPlan } from '../components/SheetPlan'
import { Trouble } from '../components/Trouble'
import { OpenKnown, useLeave } from '../components/OpenKnown'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY, EMILY_DEPOSIT, PIECES } from '../purchase/demo'
import { money } from '../purchase/money'
import { keptBuy, real402 } from '../purchase/proof'
import { network } from '../stellar/network'
import type { AgentOrder, Moment } from '../stellar/order'
import { useStore } from '../store'
import { useVisit, whyOf, type Problem } from '../visit'
import { Limit } from './Limit'

const NOW: Record<Moment, TextKey> = { waiting: 'agentWaiting', ready: 'agentReady', disputed: 'agentDisputed', paid: 'agentPaid', refunded: 'agentRefunded' }
const STEPS: TextKey[] = ['stepDeposited', 'stepReady', 'stepPicked']
const DONE: Record<Moment, number> = { waiting: 1, ready: 2, disputed: 2, paid: 3, refunded: 0 }

/** What a person needs so their own AI agent buys for them, and the order it made (docs/agents.md). */
export function Agent({ order, go }: { order?: string; go: Go }) {
  const { t } = useLanguage()
  return (
    <Page title={t(order ? 'agentOrderTitle' : 'agentTitle')} back={() => go(order ? 'agent' : 'project')}>
      {!network ? <><p>{t('agentNeedsNetwork')}</p><div className="panel"><AgentPaid route="own" /></div></> : order ? <Order mailbox={order} go={go} /> : <Invite go={go} />}
      <small className="notice">{t(network ? 'onStellar' : 'notOnStellar')}.</small>
    </Page>
  )
}

function Account() {
  const { t } = useLanguage()
  const { busy, problem, openAccount, fingerprint } = useVisit()
  const leave = useLeave()
  return (
    <>
      <Trouble problem={problem} busy={busy} failed="notPrepared" />
      <button className="cta wide" disabled={busy || !fingerprint} onClick={() => { if (leave()) openAccount() }}>{t(busy ? 'preparing' : 'enterFingerprint')}</button>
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
    fetch('/api/agents').then((answer) => answer.json()).then(({ spots }: { spots?: { purchase?: number }[] }) => { if (here) { setOpen(spots?.[0]?.purchase); setFailed(typeof spots?.[0]?.purchase !== 'number') } }).catch((error) => { console.error(error); if (here) setFailed(true) })
    return () => { here = false }
  }, [opened, bought])
  const link = real402(location.origin, open, account, { kept: bought, nestra: network!.nestra })
  // Without an account there is nobody to name as the owner, so the order is asked for with our Demo contract in that place.
  // It can receive USDC, which the server checks before it answers 402. Nothing is paid, so nothing ever reaches it.
  const tryLink = real402(location.origin, open, network!.demo)
  return (
    <>
      <p>{t('agentExtra')}</p>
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
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const [proof, setProof] = useState<string>()
  const look = async () => setOrder(await (await import('../stellar/order')).readAgentOrder(mailbox))
  // Until the shop has it ready the page looks again by itself. A network that
  // does not answer is not a wrong link: that is tried again too.
  const settled = order === 'failed' || (order && order.moment !== 'waiting' && (order.moment !== 'refunded' || order.returned === order.limit))
  useEffect(() => {
    if (settled) return
    const again = () => look().catch((error) => { console.error(error); if ((error as Error).name === 'NotAnOrder') setOrder('failed') })
    void again()
    const timer = setInterval(again, 5000)
    return () => clearInterval(timer)
  }, [mailbox, settled])
  // Closing the purchase is the agent's last step. If it forgot, or the network failed, the order would wait for ever.
  // The same with the money of a purchase that came undone.
  const waiting = order && order !== 'failed' && (order.moment === 'waiting' || (order.moment === 'refunded' && order.returned < order.limit)) ? order : undefined
  useEffect(() => {
    if (!waiting) return
    const close = async () => (await import('../stellar/order')).closeOrder(waiting)
    void close()
    const timer = setInterval(() => void close(), 30_000)
    return () => clearInterval(timer)
  }, [mailbox, !waiting])

  async function answer(method: 'confirm' | 'dispute') {
    setBusy(true)
    setProblem(undefined)
    try {
      setProof(await (await import('../stellar/order')).answerOrder(visit!, mailbox, method))
    } catch (error) {
      console.error(error)
      setProblem(whyOf(error))
    }
    // Also after an error: the network may have done it all the same.
    await look().catch(console.error)
    setBusy(false)
  }
  if (!order) return <><p role="status">{t('agentLooking')}</p><Trouble busy /></>
  if (order === 'failed') return <p role="alert">{t('agentNotFound')}</p>
  const mine = order.owner === account
  return (
    <div className="panel" aria-live="polite">
      {order.fromDemo && (
        <SheetPlan placed={PIECES} label={({ piece }) => (piece === EMILY ? t('yourPiece', { size: sizeText(PIECES[EMILY]!) }) : '')} className={({ piece }) => (piece === EMILY ? '' : 'others')} />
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
          <button className="cta wide" disabled={busy} onClick={() => void answer('confirm')}>{t(busy ? 'sending' : 'pickedUp')}</button>
          <button className="outline wide" disabled={busy} onClick={() => { if (confirm(t('agentComplainAsk'))) void answer('dispute') }}>{t('agentComplain')}</button>
        </>
      ) : <p>{t('agentNotYours')}</p>)}
      <button className="outline wide" onClick={() => go(`happened/${order.purchase}`)}>{t('happenedTitle')}</button>
      {network!.explorer && <a href={`${network!.explorer}/${proof ? `tx/${proof}` : `contract/${mailbox}`}`} target="_blank" rel="noreferrer">{t('proof')} ↗</a>}
    </div>
  )
}
