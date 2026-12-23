import { useEffect } from 'react'
import type { Go } from '../App'
import { sizeText } from '../components/Basics'
import { Share } from '../components/Share'
import { SheetPlan } from '../components/SheetPlan'
import { WhoHolds } from '../components/WhoHolds'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { CARO, CARO_ALONE, CARO_DEAL, CARO_DEPOSIT, CARO_REFUND, PIECES, snapshot } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { useStore } from '../store'
import { useVisit } from '../visit'

const NAMES = ['Ana', 'Beto', 'Caro']
const BEFORE = snapshot(false)
const AFTER = snapshot(true)

/** The scene of the demo: Caro's piece fills the sheet and everyone's price drops. */
export function LastSpot({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const { step } = useStore()
  const { real, prepared, busy, problem, account, fingerprint, arrive, enter, advance } = useVisit()
  useEffect(arrive, [])
  useEffect(() => { if (step === 'deposited') scrollTo(0, 0) }, [step])
  const joined = step !== 'none'
  const now = joined ? AFTER : BEFORE
  return (
    <article className={`last-spot ${joined ? 'complete' : ''}`}>
      <div aria-live="polite">
        <h1>{t(joined ? 'sheetComplete' : 'lastSpot')}</h1>
        <p className="lead">{t(joined ? 'droppedForAll' : 'lastSpotLead')}</p>
      </div>
      <SheetPlan
        placed={PIECES}
        label={({ piece }) => (piece !== CARO || joined ? NAMES[piece] : t('freeSpot'))}
        className={({ piece }) => (piece !== CARO ? '' : joined ? 'arrives' : 'open')}
      />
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
          <tr data-testid="caro">
            <th scope="row">{t('you')} · {sizeText(PIECES[CARO]!)}</th>
            <td><small>{t('aloneYou', { price: amount(CARO_ALONE) })}</small> <b>{amount(CARO_DEAL.cost)}</b></td>
          </tr>
        </tbody>
      </table>
      {joined ? (
        <button className="cta wide" onClick={() => go('purchase')}>{t('seeMyPurchase')} ↗</button>
      ) : (
        <>
          <p className="terms">{t('beforeDeposit', { deposit: amount(CARO_DEPOSIT), cost: amount(CARO_DEAL.cost), refund: amount(CARO_REFUND) })}</p>
          {problem && <p role="alert">{t(problem === 'refused' ? 'refused' : prepared ? 'notSent' : 'notPrepared')}</p>}
          {prepared || busy ? (
            <button className="cta wide" disabled={busy} onClick={() => advance('deposited')}>
              {busy ? t(prepared ? 'sending' : 'preparing') : t('deposit', { deposit: amount(CARO_DEPOSIT) })}
            </button>
          ) : (
            <>
              {fingerprint && <button className="cta wide" onClick={() => enter('fingerprint')}>{t(account ? 'retry' : 'enterFingerprint')}</button>}
              {fingerprint && !account && <small className="notice">{t('fingerprintHelp')}</small>}
              {!account && <button className={fingerprint ? 'outline wide' : 'cta wide'} onClick={() => enter('trial')}>{t('enterTrial')}</button>}
            </>
          )}
        </>
      )}
      {account && <small className="notice">{t('approveHelp')}</small>}
      <WhoHolds />
      <button className="small" onClick={() => go('what-if')}>{t('whatIfTitle')} ↗</button>
      <Share />
      <small className="notice">{t('automatic')}. {t(real ? 'onStellar' : 'notOnStellar')}.</small>
    </article>
  )
}
