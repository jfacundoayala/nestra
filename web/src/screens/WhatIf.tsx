import { useRef, useState } from 'react'
import type { Go } from '../App'
import { Page } from '../components/Basics'
import { SheetPlan } from '../components/SheetPlan'
import { Trouble } from '../components/Trouble'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import { problemOf, type Problem } from '../layout/pack'
import { CASES, simulateCase, type CaseTold, type FailedCase } from '../purchase/cases'
import { EMILY, EMILY_DEPOSIT, PIECES } from '../purchase/demo'
import { network } from '../stellar/network'

/** What happens to the money when a purchase goes wrong. Anyone can make it go wrong here. */
export function WhatIf({ go }: { go: Go }) {
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  return (
    <Page title={t('whatIfTitle')} back={() => go('last-spot')}>
      <p>{t('whatIfLead')}</p>
      <div className="two">
        {(['NoDelivery', 'NobodyCame'] as const).map((which) => <Case key={which} which={which} busy={busy} setBusy={setBusy} />)}
        <OnTop />
      </div>
      <small className="notice">{t('automatic')}. {t(network ? 'onStellar' : 'notOnStellar')}.</small>
    </Page>
  )
}

/** The longest wait between two lines of a case, with its deadline, is about 20 seconds. */
const NEXT_LINE = 45_000
const OWNERS = ['Sarah', 'Mike', 'Emily']

/** Two pieces in the same place: the plan is checked by the contract, not by this page (A18). */
function OnTop() {
  const { t } = useLanguage()
  const [placed, setPlaced] = useState(PIECES)
  const [answer, setAnswer] = useState<Problem | 'fits' | 'failed' | 'asking'>()
  /** An answer about a plan that has changed since is of no use. */
  const asked = useRef(0)
  const move = (index: number, x: number, y: number) => {
    asked.current++
    setAnswer(undefined)
    setPlaced((now) => now.map((p, i) => (i === index ? { ...p, x, y } : p)))
  }
  const says = useKeepFocus<HTMLParagraphElement>(answer)
  async function ask() {
    const mine = ++asked.current
    let said: typeof answer
    setAnswer('asking')
    try {
      said = (network ? await (await import('../stellar/layout')).checkLayout(placed) : problemOf(placed)) ?? 'fits'
    } catch (error) {
      console.error(error)
      said = 'failed'
    }
    if (mine === asked.current) setAnswer(said)
  }
  return (
    <div className="panel" data-testid="OnTop">
      <h2>{t('onTop')}</h2>
      <p>{t('onTopLead')}</p>
      <SheetPlan placed={placed} label={({ piece }) => OWNERS[piece]} onMove={move} />
      <div className="actions">
        <button className="small" onClick={() => move(EMILY, PIECES[1]!.x, PIECES[1]!.y + 200)}>{t('onTopDo')}</button>
        <button className="small" onClick={() => { asked.current++; setPlaced(PIECES); setAnswer(undefined) }}>{t('onTopUndo')}</button>
      </div>
      <p aria-live="polite" className="say" ref={says} tabIndex={-1} hidden={!answer || answer === 'asking'}>{answer && answer !== 'asking' && t(({ overlap: 'onTopOverlap', outside: 'onTopOutside', fits: 'onTopFits', failed: 'notAnswered' } as const)[answer])}</p>
      <button className="cta wide" disabled={answer === 'asking'} onClick={() => void ask()}>{t(answer === 'asking' ? 'caseRunning' : 'onTopAsk')}</button>
      <small>{t(network ? 'onTopWho' : 'onTopLocal')}</small>
    </div>
  )
}

function Case({ which, busy, setBusy }: { which: FailedCase; busy: boolean; setBusy: (busy: boolean) => void }) {
  const { t, amount } = useLanguage()
  const [told, setTold] = useState<CaseTold[]>()
  const [failed, setFailed] = useState(false)
  const { title, button, story, doing } = CASES[which]
  const running = !!told && !failed && told.length < story.length
  const list = useKeepFocus<HTMLOListElement>(running)

  async function start() {
    setBusy(true)
    setFailed(false)
    setTold([])
    const tell = (one: CaseTold) => setTold((before) => [...before!, one])
    try {
      await (network ? (await import('../stellar/cases')).runCase(which, tell) : simulateCase(which, tell))
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
    setBusy(false)
  }
  return (
    <div className="panel" data-testid={which}>
      <h2>{t(title)}</h2>
      {told && (
        <ol className="story" aria-live="polite" ref={list} tabIndex={-1}>
          {told.map(({ hash, amount: back }, i) => (
            <li key={i} className={back === undefined ? '' : 'back'}>
              {t(story[i]!, { deposit: amount(EMILY_DEPOSIT), amount: back === undefined ? '' : amount(back) })}
              {hash && network?.explorer && <> <a href={`${network.explorer}/tx/${hash}`} target="_blank" rel="noreferrer">{t('seeProof')} ↗</a></>}
            </li>
          ))}
        </ol>
      )}
      {/* A wait of many seconds says what it is waiting for. */}
      {running && <small className="notice doing" role="status" data-testid="doing">{t('caseStep', { n: told.length + 1, all: story.length })} · {t(doing[told.length]!)}</small>}
      <Trouble key={told?.length} problem={failed ? 'failed' : undefined} busy={running} patience={NEXT_LINE} />
      <button className="cta wide" disabled={busy} onClick={start}>{running ? t('caseRunning') : t(button)}</button>
    </div>
  )
}
