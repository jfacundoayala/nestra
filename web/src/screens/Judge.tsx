import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import type { Go } from '../App'
import { Page } from '../components/Basics'
import { Progress } from '../components/Progress'
import { Trouble } from '../components/Trouble'
import { TxLink } from '../components/TxLink'
import { useLanguage } from '../i18n'
import { player } from '../play'
import { FAILS_AT, played, RUN, simulateJudge, type JudgeTold } from '../purchase/judge'
import { network } from '../stellar/network'

/** The longest wait between two lines, with a new account or a deadline in it, is about 20 seconds. */
const NEXT_LINE = 45_000
/** For a day when the network is down: the failed purchase of docs/transactions.md. */
const FAILED_BEFORE = [
  ['proofDeposited', '3620d75b084717fee18d0a1a53afda94bb9993e2b53f2e1c3f11ca68d1ad1ece'],
  ['proofReturned', '5d8dac961d132e5af25f3c579ee7815d9ff18f8774f5fd8c386c89c8f382ddb8'],
] as const

/** At the end it gives the number of the whole purchase, once its record is complete. */
const run = player<JudgeTold>(RUN.length)
const start = () => run.start(async (tell, say) => {
  const purchase = await (network ? (await import('../stellar/judge')).runJudge(tell, say) : simulateJudge(tell))
  if (purchase !== undefined) played.add(purchase)
  return purchase
})

/** One tap plays a whole purchase and then one that fails, and each line arrives with its amounts and its transaction. */
export function Judge({ go }: { go: Go }) {
  const { t, amount, english } = useLanguage()
  const foot = useRef<HTMLDivElement>(null)
  const looking = useRef(false)
  // Whoever is looking at the foot keeps it in view as the lines arrive. Whoever scrolled up to read is left there.
  const now = useSyncExternalStore(useCallback((draw) => {
    const heard = () => {
      looking.current = !!foot.current && foot.current.getBoundingClientRect().top < innerHeight
      draw()
    }
    return run.listen(heard)
  }, []), run.now)
  useEffect(() => { if (looking.current) foot.current?.scrollIntoView({ block: 'nearest' }) }, [now])

  const told = now?.told ?? []
  const running = run.going()
  const lines = told.map(({ hash, money }, i) => (
    <li key={i} className={RUN[i]!.back && 'back'}>
      {t(RUN[i]!.text, Object.fromEntries(Object.entries(money ?? {}).map(([name, value]) => [name, amount(value)])))}
      {' '}<TxLink hash={hash}>{t('seeProof')}</TxLink>
    </li>
  ))
  return (
    <Page title={t('judgeTitle')} back={() => go('home')}>
      <p>{t('judgeLead')}</p>
      <p>{t('judgeHow')}</p>
      {network && <p>{t('judgeTime')}</p>}
      <div className="panel run">
        {/* In the other language it is another region. A screen reader would read again the lines that change in the same one. */}
        <div key={`${english}`} className="lines" aria-live="polite" data-testid="run">
          {told.length > 0 && <ol className="story">{lines.slice(0, FAILS_AT)}</ol>}
          {told.length >= FAILS_AT && <h2>{t('judgeFails')}</h2>}
          {told.length > FAILS_AT && <ol className="story" start={FAILS_AT + 1}>{lines.slice(FAILS_AT)}</ol>}
        </div>
        <div ref={foot}>
          <Progress doing={running ? { what: RUN[told.length]!.doing, ...now?.now, n: told.length + 1, all: RUN.length } : undefined} />
          <Trouble key={told.length} problem={now?.failed ? 'failed' : undefined} busy={running} patience={NEXT_LINE} />
          {/* It stays on while the run goes, so the keyboard is not left nowhere. */}
          <button className="cta wide" aria-disabled={running} onClick={() => void start()}>{t(running ? 'caseRunning' : now?.failed ? 'retry' : now ? 'judgeAgain' : 'judgeStart')}</button>
          {now?.purchase !== undefined && <button className="outline wide" onClick={() => go(`happened/${now.purchase}`)}>{t('judgeRecord')}</button>}
          {now?.failed && network?.network === 'testnet' && (
            <div className="proofs">
              <button className="outline wide" onClick={() => go('happened/reference')}>{t('storySeeReference')}</button>
              <b>{t('judgeFailedBefore')}</b>
              {FAILED_BEFORE.map(([name, hash]) => <TxLink key={hash} hash={hash}>{t(name)}</TxLink>)}
            </div>
          )}
        </div>
      </div>
      <button className="outline" onClick={() => go('cheat')}>{t('cheatTitle')}</button>
      {network && <small className="notice">{t('onStellar')}.</small>}
    </Page>
  )
}
