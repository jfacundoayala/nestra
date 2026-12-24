import { useEffect } from 'react'
import type { Go } from '../App'
import { sizeText } from '../components/Basics'
import { OpenKnown } from '../components/OpenKnown'
import { Share } from '../components/Share'
import { SheetPlan } from '../components/SheetPlan'
import { Trouble } from '../components/Trouble'
import { Uses } from '../components/Uses'
import { WhoHolds } from '../components/WhoHolds'
import { allOffers } from '../data/offers'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY, EMILY_ALONE, EMILY_DEAL, EMILY_DEPOSIT, EMILY_REFUND, PIECES, snapshot } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { useStore } from '../store'
import { useVisit } from '../visit'

const NAMES = ['Sarah', 'Mike']
const BEFORE = snapshot(false)
const AFTER = snapshot(true)
const OFFER = allOffers([]).find((offer) => offer.kind === 'spot')!

/** The scene of the demo: Emily's piece fills the sheet and everyone's price drops. */
export function LastSpot({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const { step } = useStore()
  const { real, prepared, busy, problem, account, fingerprint, arrive, enter, advance } = useVisit()
  useEffect(arrive, [])
  useEffect(() => { if (step === 'deposited') scrollTo(0, 0) }, [step])
  const joined = step !== 'none'
  const title = useKeepFocus<HTMLHeadingElement>(busy ? 'busy' : `${joined} ${prepared} ${problem}`)
  const now = joined ? AFTER : BEFORE
  return (
    <article className={`last-spot ${joined ? 'complete' : ''}`}>
      <div aria-live="polite">
        <button className="back" aria-label={t('back')} onClick={() => go('home')}>←</button>
        <h1 ref={title} tabIndex={-1}>{t(joined ? 'sheetComplete' : 'lastSpot')}</h1>
        <p className="lead">{t(joined ? 'droppedForAll' : 'lastSpotLead')}</p>
      </div>
      <SheetPlan
        placed={PIECES}
        label={({ piece }) => NAMES[piece] ?? t(joined ? 'you' : 'freeSpot')}
        className={({ piece }) => (piece !== EMILY ? '' : joined ? 'arrives' : 'open')}
      />
      <small className="notice about">{t('thisSheet')}</small>
      <div className="counter">
        <b data-testid="units">{now.units}</b>
        <span>{t('sheetsInGroup')}<br />{amount(withFee(now.price))} {t('each')}</span>
        <span className="dots" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= now.units ? 'on' : ''} />)}</span>
      </div>
      <table>
        <caption>{t('whoPays')}, {t('testMoney')}</caption>
        <tbody>
          {now.orders.map((order, i) => (
            <tr key={order.who} data-testid={order.who}>
              <th scope="row">{t(order.who as TextKey)}</th>
              <td>{joined && <s>{amount(BEFORE.orders[i]!.deal.cost)}</s>} <b>{amount(order.deal.cost)}</b></td>
            </tr>
          ))}
          {NAMES.map((name, i) => (
            <tr key={name} data-testid={name}>
              <th scope="row">{name} · {sizeText(PIECES[i]!)}</th>
              {/* Until the sheet is full, their part of it is not sold either. */}
              <td>{joined ? <b>{amount(AFTER.seats[i]!.deal.cost)}</b> : <span>{t('waits')}</span>}</td>
            </tr>
          ))}
          <tr data-testid="emily">
            <th scope="row">{t('you')} · {sizeText(PIECES[EMILY]!)}</th>
            <td><small>{t('aloneYou', { price: amount(EMILY_ALONE) })}</small> <b>{amount(EMILY_DEAL.cost)}</b></td>
          </tr>
        </tbody>
      </table>
      <small className="notice">{t('cutIncluded')}</small>
      {joined ? (
        <button className="cta wide" onClick={() => go('purchase')}>{t('seeMyPurchase')}</button>
      ) : (
        <>
          <p className="terms">{t('beforeDeposit', { deposit: amount(EMILY_DEPOSIT), cost: amount(EMILY_DEAL.cost), refund: amount(EMILY_REFUND) })}</p>
          <Trouble problem={problem} busy={busy} failed={prepared ? 'notSent' : 'notPrepared'} />
          {prepared || busy ? (
            <button className="cta wide" disabled={busy} onClick={() => advance('deposited')}>
              {busy ? t(prepared ? 'sending' : 'preparing') : t('deposit', { deposit: amount(EMILY_DEPOSIT) })}
            </button>
          ) : (
            <>
              {fingerprint && <button className="cta wide" onClick={() => enter('fingerprint')}>{t(account ? 'retry' : 'enterFingerprint')}</button>}
              {fingerprint && !account && <small className="notice">{t('fingerprintHelp')}</small>}
              {!account && <button className={fingerprint ? 'outline wide' : 'cta wide'} onClick={() => enter('trial')}>{t('enterTrial')}</button>}
              <OpenKnown join />
            </>
          )}
        </>
      )}
      {account && <small className="notice">{t('approveHelp')}</small>}
      <WhoHolds />
      <button className="small" onClick={() => go('what-if')}>{t('whatIfTitle')}</button>
      <Share />
      <Uses offer={OFFER} go={go} />
      <small className="notice">{t('automatic')}. {t(real ? 'onStellar' : 'notOnStellar')}.</small>
    </article>
  )
}
