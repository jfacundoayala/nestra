import { useEffect, useState } from 'react'
import type { Go } from '../App'
import { Line, Page, Steps } from '../components/Basics'
import { OpenKnown } from '../components/OpenKnown'
import { useProgress } from '../components/Progress'
import { Trouble } from '../components/Trouble'
import { Unanswered } from '../components/Unanswered'
import { WhoHolds } from '../components/WhoHolds'
import { TxLink } from '../components/TxLink'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY_DEAL, EMILY_DEPOSIT, EMILY_REFUND } from '../purchase/demo'
import type { EMILY_DOES } from '../purchase/doing'
import { usePast } from '../past'
import { network } from '../stellar/network'
import { buyAgain, useStore, type Step } from '../store'
import { useVisit } from '../visit'

const STEPS: TextKey[] = ['stepDeposited', 'stepGroup', 'stepReady', 'stepPicked']
/** For each moment: steps already done, what to say, the one big button and where it leads. */
const MOMENTS: Record<Exclude<Step, 'none'>, { done: number; text: TextKey; button?: TextKey; next?: keyof typeof EMILY_DOES }> = {
  deposited: { done: 1, text: 'soldOut', button: 'close', next: 'closed' },
  closed: { done: 2, text: 'finalPrice', button: 'takeBack', next: 'refunded' },
  refunded: { done: 2, text: 'tookBack', button: 'simulateReady', next: 'ready' },
  ready: { done: 3, text: 'pickUp', button: 'pickedUp', next: 'picked' },
  reported: { done: 3, text: 'reported', button: 'solved', next: 'picked' },
  picked: { done: 4, text: 'done' },
  undone: { done: 0, text: 'undone', button: 'takeAll', next: 'returned' },
  returned: { done: 0, text: 'returned' },
}

const PROOFS: [Step, TextKey][] = [
  ['deposited', 'proofDeposited'], ['closed', 'proofClosed'], ['refunded', 'proofRefunded'], ['ready', 'proofReady'], ['reported', 'proofReported'], ['picked', 'proofPicked'], ['returned', 'proofReturned'],
]

/** Nobody decides for the arbiter during a visit, so these are two decisions we made in other test purchases. */
const DECISIONS: [TextKey, string][] = [
  ['decidedBuyer', 'e88ea9b001db316e81c5ce841ea77acffb8df1c89d99c94cb9b2eac01b489b79'],
  ['decidedShop', '1665d45541b174809673ef394c07263f631242f54f6a0c313e2ed5b71fbe549c'],
]

function Decisions() {
  const { t } = useLanguage()
  if (network?.network !== 'testnet') return null
  return (
    <div className="proofs">
      <b>{t('decisions')}</b>
      {DECISIONS.map(([name, hash]) => <TxLink key={hash} hash={hash}>{t(name)}</TxLink>)}
    </div>
  )
}

/** Each step has its own public transaction. */
function Proofs() {
  const { t } = useLanguage()
  const { step, visit } = useStore()
  const { account } = useVisit()
  const { english } = useLanguage()
  const [cost, setCost] = useState<bigint>()
  useEffect(() => {
    if (network && visit && step === 'picked') void import('../stellar/visit').then(({ networkCost }) => networkCost(visit)).then(setCost, console.error)
  }, [step])
  const done = PROOFS.filter(([step]) => visit?.links[step])
  if (!network || !done.length) return null
  return (
    <div className="proofs">
      <b>{t('proof')}</b>
      {done.map(([step, name]) => <TxLink key={step} hash={visit!.links[step]}>{t(name)}</TxLink>)}
      {cost !== undefined && <small data-testid="cost">{t('networkCost', { xlm: (Number(cost) / 1e7).toLocaleString(english ? 'en' : 'es', { minimumFractionDigits: 3, maximumFractionDigits: 3 }), n: done.length })}</small>}
      {account && <a data-testid="account" href={`${network.explorer}/contract/${account}`} target="_blank" rel="noreferrer">{t('myAccount')} {account.slice(0, 4)}…{account.slice(-4)} ↗</a>}
    </div>
  )
}

export function MyPurchase({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const { step, visit } = useStore()
  const { real, busy, doing, problem, advance, ask } = useVisit()
  const progress = useProgress()
  // From that moment on the contract does not take a problem any more.
  const late = usePast(visit?.reviewUntil)
  const say = useKeepFocus<HTMLParagraphElement>(busy ? 'busy' : `${step} ${problem}`)
  if (step === 'none') {
    return (
      <Page title={t('myPurchase')} back={() => go('home')}>
        <p>{t('noPurchase')}</p>
        <button className="cta" onClick={() => go('last-spot')}>{t('seeLastSpot')}</button>
        <OpenKnown alone />
      </Page>
    )
  }
  const { done, text, button, next } = MOMENTS[step]
  const values = { deposit: amount(EMILY_DEPOSIT), cost: amount(EMILY_DEAL.cost), refund: amount(EMILY_REFUND) }
  return (
    <Page title={t('myPurchase')} back={() => go('last-spot')}>
      {done > 0 && <Steps steps={STEPS} done={done} />}
      <div className="panel" aria-live="polite">
        <p className="say" ref={say} tabIndex={-1}>{t(text, values)}</p>
        {(step === 'ready' || step === 'reported') && <small>{t('confirmWarning')}</small>}
        {step === 'ready' && <small>{t(late ? 'silentOver' : 'silentPays')}</small>}
        {step === 'closed' && <small>{t('whyTwo')}</small>}
        <Trouble problem={problem} busy={busy} />
        <Unanswered purchase={visit?.id} busy={busy} ask={ask} />
        {button && next && <button className="cta wide" disabled={busy} onClick={() => advance(next)}>{busy ? progress(doing) : t(button, values)}</button>}
        {step === 'ready' && !late && <button className="outline wide" disabled={busy} onClick={() => { if (confirm(t('agentComplainAsk'))) advance('reported') }}>{t('agentComplain')}</button>}
        {step === 'picked' && (
          <div className="box split">
            <b>{t('whoGotPaid', values)}</b>
            {/* As `pay` in the contract moves it: two transfers leave and the fee is booked inside. */}
            <small>{t(real ? 'paidLeft' : 'paidLeftSim')}</small>
            <Line label={t('shop')}>{amount(EMILY_DEAL.shop)}</Line>
            <Line label={t('workshop')}>{amount(EMILY_DEAL.workshop)}</Line>
            <small>{t(real ? 'paidStays' : 'paidStaysSim')}</small>
            <Line label={t('sellerService')}>{amount(EMILY_DEAL.nestra)}</Line>
            <small data-testid="paid-demo">{t(real ? 'paidDemo' : 'paidDemoSim')}</small>
          </div>
        )}
        {step === 'picked' && <button className="outline wide" onClick={() => go('happened')}>{t('happenedTitle')}</button>}
      </div>
      <WhoHolds />
      {step === 'reported' && <Decisions />}
      <Proofs />
      <div className="actions">
        <button className="small" onClick={() => go('seller')}>{t('sellerSee')}</button>
        <button className="small" onClick={() => go('what-if')}>{t('whatIfTitle')}</button>
        <button className="small" onClick={() => go('agent')}>{t('agentTitle')}</button>
        {network && <button className="small" onClick={() => go('happened/reference')}>{t('storySeeReference')}</button>}
        {(step === 'picked' || step === 'returned') && <button className="small" onClick={() => { buyAgain(); go('last-spot') }}>{t('again')}</button>}
      </div>
      {real && <small className="notice">{t('onStellar')}.</small>}
    </Page>
  )
}
