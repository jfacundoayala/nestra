import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { writeJoin } from '../purchase/join'
import { withFee } from '../purchase/money'
import { allBack, GROUP_DEPOSIT, holds, JOIN_STEPS, MINE, momentOf, OWN_STEPS, OWN_TIERS, sayOf, sureAt, type OwnAct, type OwnStep } from '../purchase/own'
import { usePast } from '../past'
import { network } from '../stellar/network'
import type { Own } from '../useOwn'
import { Invite } from './Invite'
import { useProgress } from './Progress'
import { StoredSpots } from './StoredSpots'
import { Trouble } from './Trouble'
import { TxLink } from './TxLink'
import { Unanswered } from './Unanswered'

const STEP: Record<OwnStep, TextKey> = { shop: 'ownStepShop', create: 'ownStepCreate', workshop: 'ownStepWorkshop', layout: 'ownStepLayout', open: 'ownStepOpen', group: 'ownStepGroup', money: 'ownStepMoney', take: 'ownStepTake' }
const ACT: [OwnAct, TextKey][] = [['close', 'ownDidClose'], ['back', 'ownDidBack'], ['ready', 'proofReady'], ['report', 'proofReported'], ['confirm', 'proofPicked']]

/** A sheet of this browser in the contract, from its first step until the person has their pieces or their money back. */
export function OwnTold({ mine: { own, busy, doing, problem, closed, opening, forgettable, retry, act, again, refresh }, left }: { mine: Own; /** They are done with it and it is gone from this browser. */ left: () => void }) {
  const { t, amount, clock, link } = useLanguage()
  const progress = useProgress()
  const moment = own && momentOf(own, closed)
  const say = useKeepFocus<HTMLParagraphElement>(busy ? 'busy' : `${moment} ${own?.returned} ${problem}`)
  // From that moment on the contract does not take a problem any more.
  const late = usePast(own?.told?.reviewUntil || undefined)
  if (!own) return null
  const taken = holds(own)
  const { told } = own
  const usdc = (text: string) => amount(BigInt(text))
  const button = (what: OwnAct, text: TextKey, look = 'cta', values?: Record<string, string>) =>
    <button className={look} disabled={busy} onClick={() => act(what)}>{busy && look === 'cta' ? progress(doing) : t(text, values)}</button>
  const order = own.joined ? JOIN_STEPS : OWN_STEPS
  const reading = doing?.what === 'sellerReading'
  /** The step under way. The deposit tells its own, and whoever came back in the middle sees the first one that is not done. */
  const next = doing ? (doing.what === 'ownStepMoney' ? 'money' : 'take') : order.find((step) => !own.done.includes(step)) ?? 'take'
  const under = { what: STEP[next], values: { deposit: BigInt(own.deposit), group: GROUP_DEPOSIT }, ...doing, n: order.indexOf(next) + 1, all: order.length }
  // The line above says which step goes on. Read aloud, the list would say each one again.
  const steps = (
    <ol className="own-steps" aria-live="off">
      {order.map((step, index) => (
        <li key={step} className={own.done.includes(step) ? 'done' : busy && own.done.length === index ? 'now' : undefined}>
          {own.done.includes(step) ? '✓ ' : ''}{t(STEP[step], { deposit: usdc(own.deposit), group: amount(GROUP_DEPOSIT) })}{' '}<TxLink hash={own.links[step]}>{t('proof')}</TxLink>
        </li>
      ))}
      {ACT.map(([what, text]) => own.links[what] && <li key={what} className="done">✓ {t(text)}{' '}<TxLink hash={own.links[what]}>{t('proof')}</TxLink></li>)}
    </ol>
  )
  /** It never got to the deposit, or the network refused it. */
  const stopped = !busy && own.unsent && !own.joined && !taken
  const paid = told ? String(BigInt(own.deposit) - BigInt(told.back)) : own.deposit

  return (
    <div className="own-told" aria-live="polite">
      {network && !taken && own.returned === undefined && moment !== 'paid' && steps}
      {(busy || opening) && !taken && own.returned === undefined && moment !== 'paid' && (
        <>
          <small data-testid="doing">{progress(reading ? doing : under)}</small>
          {!reading && <small>{t(own.joined ? 'joinBusy' : 'ownBusy')}</small>}
        </>
      )}
      <Trouble problem={problem} busy={busy} patience={own.joined || taken ? undefined : 150_000} />
      <Unanswered purchase={own.id} busy={busy} ask={refresh} />
      {network && own.returned !== undefined && <p className="say" ref={say} tabIndex={-1}>{t('ownReturned', { amount: usdc(own.returned) })}</p>}
      {network && own.returned === undefined && (taken || moment === 'paid') && (
        <div className="own-now" data-testid="own-now">
          <p className="say" ref={say} tabIndex={-1}>{t(
            sayOf(own, moment!),
            { first: amount(withFee(OWN_TIERS[0]!.price)), quote: usdc(told?.quote ?? '0'), amount: usdc(told?.waiting ?? '0'), paid: usdc(paid), time: clock(told?.deliverBy ?? 0) },
          )}</p>
          {moment === 'waiting' && own.id !== undefined && own.mine && own.seat === MINE && (
            <>
              <Invite link={link(`#/${writeJoin(own.id, own.mine, own.plan)}`, false)} text={t('ownInvite')} />
              <small>{t('ownAlone')}</small>
            </>
          )}
          {moment === 'waiting' && !own.joined && <small>{t('ownAfter', { time: clock(own.deadline ?? 0) })}</small>}
          {moment === 'late' && button('close', 'ownBack', 'cta', { deposit: usdc(own.deposit) })}
          {moment === 'full' && button('close', 'ownClose')}
          {moment === 'change' && button('back', 'ownTake', 'cta', { amount: usdc(told!.waiting) })}
          {moment === 'change' && !allBack(own) && <small>{t('whyTwo')}</small>}
          {moment === 'making' && own.shop && button('ready', 'ownReady')}
          {(moment === 'ready' || moment === 'reported') && button('confirm', moment === 'ready' ? 'pickedUp' : 'solved')}
          {moment === 'ready' && !late && button('report', 'agentComplain', 'outline')}
          {moment === 'ready' && <small>{t(late ? 'silentOver' : 'ownSilent', { time: clock(told!.reviewUntil) })}</small>}
        </div>
      )}
      {network && !taken && !busy && !opening && !forgettable && (
        <>
          <small role="status">{t('ownUnsure', { time: clock(Math.ceil((sureAt(own) ?? 0) / 1000)) })}</small>
          {!closed && <button className="cta" onClick={retry}>{t('retry')}</button>}
          <button className="outline" onClick={refresh}>{t('ownAsk')}</button>
        </>
      )}
      {own.stored && <StoredSpots own={own} stored={own.stored} />}
      {network && (taken || own.returned !== undefined || moment === 'paid') && <details open={own.returned !== undefined || moment === 'paid'}><summary>{t('ownProofs')}</summary>{steps}</details>}
      {stopped && <small role="status">{t('ownStopped')}</small>}
      {!busy && forgettable && <button className="small" onClick={() => { again(); left() }}>{t(own.joined ? 'joinForget' : stopped ? 'ownStartAgain' : 'ownAgain')}</button>}
    </div>
  )
}
