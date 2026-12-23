import { useEffect, useState } from 'react'
import type { Go } from '../App'
import { Line, Page } from '../components/Basics'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { network } from '../stellar/network'
import type { AgentOrder, Moment } from '../stellar/order'
import { useStore } from '../store'
import { useVisit } from '../visit'

const NOW: Record<Moment, TextKey> = { waiting: 'agentWaiting', ready: 'agentReady', disputed: 'agentDisputed', paid: 'agentPaid', refunded: 'agentRefunded' }

/** What a person needs so their own AI agent buys for them, and the order it made (docs/agents.md). */
export function Agent({ order, go }: { order?: string; go: Go }) {
  const { t } = useLanguage()
  return (
    <Page title={t(order ? 'agentOrderTitle' : 'agentTitle')} back={() => go('project')}>
      {!network ? <p>{t('agentNeedsNetwork')}</p> : order ? <Order mailbox={order} /> : <Invite />}
      <small className="notice">{t(network ? 'onStellar' : 'notOnStellar')}.</small>
    </Page>
  )
}

function Account() {
  const { t } = useLanguage()
  const { busy, problem, openAccount, fingerprint } = useVisit()
  return (
    <>
      {problem && <p role="alert">{t('notPrepared')}</p>}
      <button className="cta wide" disabled={busy || !fingerprint} onClick={openAccount}>{t(busy ? 'preparing' : 'enterFingerprint')}</button>
      <small>{t(fingerprint ? 'fingerprintHelp' : 'agentNoFingerprint')}</small>
    </>
  )
}

function Invite() {
  const { t } = useLanguage()
  const { account } = useVisit()
  const [copied, setCopied] = useState(false)
  if (!account) return <div className="panel"><p>{t('agentLead')}</p><Account /></div>
  const text = t('agentAsk', { site: `${location.origin}/api/agents`, account })
  return (
    <div className="panel">
      <p>{t('agentLead')}</p>
      <p className="box">{text}</p>
      <button className="cta wide" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true), () => prompt(t('agentCopy'), text))}>{t(copied ? 'agentCopied' : 'agentCopy')}</button>
      <small>{t('agentYours')}</small>
    </div>
  )
}

function Order({ mailbox }: { mailbox: string }) {
  const { t, amount } = useLanguage()
  const { visit } = useStore()
  const { account } = useVisit()
  const [order, setOrder] = useState<AgentOrder | 'failed'>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<TextKey>()
  const [proof, setProof] = useState<string>()
  const look = async () => setOrder(await (await import('../stellar/order')).readAgentOrder(mailbox))
  // Until the shop has it ready the page looks again by itself. A network that
  // does not answer is not a wrong link: that is tried again too.
  const settled = order === 'failed' || (order && order.moment !== 'waiting')
  useEffect(() => {
    if (settled) return
    const again = () => look().catch((error) => { console.error(error); if ((error as Error).name === 'NotAnOrder') setOrder('failed') })
    void again()
    const timer = setInterval(again, 5000)
    return () => clearInterval(timer)
  }, [mailbox, settled])

  async function answer(method: 'confirm' | 'dispute') {
    setBusy(true)
    setProblem(undefined)
    try {
      setProof(await (await import('../stellar/order')).answerOrder(visit!, mailbox, method))
    } catch (error) {
      console.error(error)
      setProblem((error as Error)?.name === 'NotWhatWasTapped' ? 'refused' : 'notSent')
    }
    // Also after an error: the network may have done it all the same.
    await look().catch(console.error)
    setBusy(false)
  }
  if (!order) return <p>{t('agentLooking')}</p>
  if (order === 'failed') return <p role="alert">{t('agentNotFound')}</p>
  const mine = order.owner === account
  return (
    <div className="panel" aria-live="polite">
      <p className="say">{t(NOW[order.moment])}</p>
      <Line label={t('agentPut')}>{amount(order.limit)}</Line>
      <Line label={t('agentBack')}>{amount(order.returned)}</Line>
      {problem && <p role="alert">{t(problem)}</p>}
      {order.moment === 'ready' && (mine ? (
        <>
          <small>{t('confirmWarning')}</small>
          <button className="cta wide" disabled={busy} onClick={() => void answer('confirm')}>{t(busy ? 'sending' : 'pickedUp')}</button>
          <button className="outline wide" disabled={busy} onClick={() => { if (confirm(t('agentComplainAsk'))) void answer('dispute') }}>{t('agentComplain')}</button>
        </>
      ) : <p>{t('agentNotYours')}</p>)}
      {network!.explorer && <a href={`${network!.explorer}/${proof ? `tx/${proof}` : `contract/${mailbox}`}`} target="_blank" rel="noreferrer">{t('proof')} ↗</a>}
    </div>
  )
}
