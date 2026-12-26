import { useRef, useState, useSyncExternalStore } from 'react'
import type { Go } from '../App'
import { Page } from '../components/Basics'
import { Progress } from '../components/Progress'
import { SheetPlan } from '../components/SheetPlan'
import { Trouble } from '../components/Trouble'
import { TxLink } from '../components/TxLink'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import { problemOf, type Problem } from '../layout/pack'
import { player } from '../play'
import { CASES, simulateCase, type CaseTold, type FailedCase } from '../purchase/cases'
import { EMILY, EMILY_DEPOSIT, PIECES } from '../purchase/demo'
import { network } from '../stellar/network'

const PLAYS = { NoDelivery: player<CaseTold>(CASES.NoDelivery.story.length), NobodyCame: player<CaseTold>(CASES.NobodyCame.story.length) }
/** One at a time, because both are read as they happen. */
const anyGoing = () => PLAYS.NoDelivery.going() || PLAYS.NobodyCame.going()
const start = (which: FailedCase) => {
  if (!anyGoing()) void PLAYS[which].start(async (tell, say) => (network ? (await import('../stellar/cases')).runCase(which, tell, say) : simulateCase(which, tell)))
}
const listen = (draw: () => void) => {
  const stops = [PLAYS.NoDelivery.listen(draw), PLAYS.NobodyCame.listen(draw)]
  return () => stops.forEach((stop) => stop())
}

/** What happens to the money when a purchase goes wrong. Anyone can make it go wrong here. */
export function WhatIf({ go }: { go: Go }) {
  const { t } = useLanguage()
  const busy = useSyncExternalStore(listen, anyGoing)
  return (
    <Page title={t('whatIfTitle')} back={() => go('last-spot')}>
      <p>{t('whatIfLead')}</p>
      <div className="two">
        {(['NoDelivery', 'NobodyCame'] as const).map((which) => <Case key={which} which={which} busy={busy} />)}
        <OnTop />
      </div>
      <p><button className="outline" onClick={() => go('cheat')}>{t('cheatTitle')}</button></p>
      <small className="notice">{t('automatic')}.{network && ` ${t('onStellar')}.`}</small>
    </Page>
  )
}

/** The longest wait between two lines of a case, with its deadline, is about 20 seconds. */
const NEXT_LINE = 45_000
const NAMES = ['Sarah', 'Mike']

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
      <SheetPlan placed={placed} material="mdf" label={({ piece }) => NAMES[piece] ?? t('you')} onMove={move} />
      <div className="actions">
        <button className="small" onClick={() => move(EMILY, PIECES[1]!.x, PIECES[1]!.y + 200)}>{t('onTopDo')}</button>
        <button className="small" onClick={() => { asked.current++; setPlaced(PIECES); setAnswer(undefined) }}>{t('onTopUndo')}</button>
      </div>
      <p aria-live="polite" className="say" ref={says} tabIndex={-1} hidden={!answer || answer === 'asking'}>{answer && answer !== 'asking' && t(({ mismatch: 'onTopMismatch', overlap: 'onTopOverlap', outside: 'onTopOutside', fits: 'onTopFits', failed: 'notAnswered' } as const)[answer])}</p>
      <button className="cta wide" disabled={answer === 'asking'} onClick={() => void ask()}>{t(answer === 'asking' ? 'caseRunning' : 'onTopAsk')}</button>
      <small>{t(network ? 'onTopWho' : 'onTopLocal')}</small>
    </div>
  )
}

function Case({ which, busy }: { which: FailedCase; busy: boolean }) {
  const { t, amount, english } = useLanguage()
  const { told, now, failed } = useSyncExternalStore(PLAYS[which].listen, PLAYS[which].now) ?? {}
  const { title, button, story, doing } = CASES[which]
  const running = PLAYS[which].going()
  const list = useKeepFocus<HTMLOListElement>(running)
  return (
    <div className="panel" data-testid={which}>
      <h2>{t(title)}</h2>
      {told && (
        // In the other language it is another list, as in Judge: a screen reader would read again the lines that change.
        <ol key={`${english}`} className="story" aria-live="polite" ref={list} tabIndex={-1}>
          {told.map(({ hash, amount: back }, i) => (
            <li key={i} className={back === undefined ? '' : 'back'}>
              {t(story[i]!, { deposit: amount(EMILY_DEPOSIT), amount: back === undefined ? '' : amount(back) })}
              {' '}<TxLink hash={hash}>{t('seeProof')}</TxLink>
            </li>
          ))}
        </ol>
      )}
      {/* A wait of many seconds says what it is waiting for. */}
      <Progress doing={running ? { what: doing[told!.length]!, ...now, n: told!.length + 1, all: story.length } : undefined} />
      <Trouble key={told?.length} problem={failed ? 'failed' : undefined} busy={running} patience={NEXT_LINE} />
      <button className="cta wide" disabled={busy} onClick={() => start(which)}>{running ? t('caseRunning') : t(button)}</button>
    </div>
  )
}
