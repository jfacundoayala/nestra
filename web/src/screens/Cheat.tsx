import { useRef, useState } from 'react'
import type { Go } from '../App'
import { Page } from '../components/Basics'
import { TxLink } from '../components/TxLink'
import { useLanguage } from '../i18n'
import { CHEATS, type Attempt, type Cheat as Which, type Verdict } from '../purchase/cheat'
import { EMILY_DEPOSIT } from '../purchase/demo'
import { money } from '../purchase/money'
import { network, realToo } from '../stellar/network'

type Said = Partial<Record<Which, Verdict | 'asking'>>
const REPORT = 'https://github.com/jfacundoayala/nestra/issues/new'

/** The figures of the attempts, as each language writes them. */
function useFigures() {
  const { amount } = useLanguage()
  return { low: amount(money('1')), deposit: amount(EMILY_DEPOSIT) }
}

/** A visitor tries to cheat and the live contract answers. The page decides nothing: it only says what came back. */
export function Cheat({ go }: { go: Go }) {
  const { t, english } = useLanguage()
  const [said, setSaid] = useState<Said>({})
  /** Two taps in the same instant arrive before the button knows that it is busy. */
  const busy = useRef(new Set<Which>())
  async function ask(which: Which[]) {
    const mine = which.filter((id) => !busy.current.has(id))
    const tell = (more: Said) => setSaid((now) => ({ ...now, ...more }))
    mine.forEach((id) => busy.current.add(id))
    tell(Object.fromEntries(mine.map((id) => [id, 'asking'])))
    // The code that asks can also fail to arrive.
    const attempt = await import('../stellar/cheat').then(({ newRound }) => newRound(), (error): (() => Promise<Verdict>) => { console.error(error); return async () => ({ is: 'silent' }) })
    await Promise.all(mine.map(async (id) => {
      const verdict = await attempt(id)
      busy.current.delete(id)
      tell({ [id]: verdict })
    }))
  }

  if (!network) return <Pretend go={go} />
  const answers = CHEATS.map(({ id }) => said[id])
  const asking = answers.includes('asking')
  const refused = answers.filter((one) => typeof one === 'object' && one.is === 'refused').length
  return (
    <Page title={t('cheatTitle')} back={() => go('judge')}>
      <p>{t('cheatLead')}</p>
      {/* It stays on while it asks, so the keyboard is not left nowhere. */}
      <button className="cta wide" aria-disabled={asking} onClick={() => { if (!asking) void ask(CHEATS.map(({ id }) => id)) }}>{t(asking ? 'cheatAsking' : 'cheatAll')}</button>
      <p key={`${english}`} role="status" data-testid="count">{!asking && answers.every(Boolean) && t('cheatCount', { n: refused, all: CHEATS.length })}</p>
      <div className="two cheats">
        {CHEATS.map((one) => <Try key={one.id} attempt={one} said={said[one.id]} onTry={() => void ask([one.id])} />)}
      </div>
      <small className="notice">{t('cheatHow')}</small>
      <small className="notice">{t('cheatRepeat')} <code>node scripts/judge.mjs</code></small>
    </Page>
  )
}

function Try({ attempt, said, onTry }: { attempt: Attempt; said?: Verdict | 'asking'; onTry: () => void }) {
  const { t, english } = useLanguage()
  const figures = useFigures()
  const asking = said === 'asking'
  const id = `cheat-${attempt.id}`
  return (
    <div className="panel" data-testid={id}>
      <h2 id={id}>{t(attempt.title, figures)}</h2>
      {/* Always there, because a screen reader only follows a place that was there before the words. In the other language it is another place. */}
      <div key={`${english}`} role="status">{said && !asking && <Answer attempt={attempt} verdict={said} />}</div>
      {/* Six buttons say the same, so each one is also called by what it tries. */}
      <button id={`${id}-do`} aria-labelledby={`${id}-do ${id}`} className="outline wide" aria-disabled={asking} onClick={() => { if (!asking) onTry() }}>{t(asking ? 'cheatAsking' : said ? 'cheatAgain' : 'cheatDo')}</button>
    </div>
  )
}

/** Only a refusal for the expected reason, next to the same request done right, is shown as a no. */
function Answer({ attempt: { error, protects, right, once }, verdict }: { attempt: Attempt; verdict: Verdict }) {
  const { t } = useLanguage()
  const figures = useFigures()
  if (verdict.is === 'silent') return <p className="box">{t('notAnswered')}</p>
  if (verdict.is === 'gone') return <p className="box">{t('cheatGone')}</p>
  if (verdict.is === 'accepted') return <div className="box no"><b>{t('cheatAccepted')}</b><div className="proofs"><a href={REPORT} target="_blank" rel="noreferrer">{t('cheatReport')} ↗</a></div></div>
  if (verdict.is === 'other') return <p className="box no">{t('cheatOther', { shown: verdict.shown, expected: error })}</p>
  if (verdict.is === 'unproven') return <p className="box no">{t('cheatUnproven', { shown: verdict.shown })}</p>
  return (
    <div className="box yes">
      <b>{t('cheatRefused')}</b> {t(protects)}
      <small>{t('cheatError', { shown: verdict.shown })} {t(right, figures)}</small>
      <div className="proofs">
        {once ? <TxLink hash={once.hash}>{t(once.text)}</TxLink> : network?.explorer && <a href={`${network.explorer}/contract/${network.nestra}`} target="_blank" rel="noreferrer">{t('cheatContract')} ↗</a>}
      </div>
    </div>
  )
}

/** Without the network there is no contract to say no, so nothing here pretends to be an answer. */
function Pretend({ go }: { go: Go }) {
  const { t, link } = useLanguage()
  const figures = useFigures()
  return (
    <Page title={t('cheatTitle')} back={() => go('judge')}>
      <p>{t('cheatPretend')}</p>
      {realToo && <p><a href={link('#/cheat', false)}>{t('backToNetwork')}</a></p>}
      <div className="panel">
        <p>{t('cheatThere')}</p>
        <ul>{CHEATS.map(({ id, title }) => <li key={id}>{t(title, figures)}</li>)}</ul>
      </div>
      <small className="notice">{t('cheatRepeat')} <code>node scripts/judge.mjs</code></small>
    </Page>
  )
}
