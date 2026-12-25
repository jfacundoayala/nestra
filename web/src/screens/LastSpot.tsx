import { useEffect } from 'react'
import type { Go } from '../App'
import { sizeText } from '../components/Basics'
import { FitTold } from '../components/FitTold'
import { OpenKnown } from '../components/OpenKnown'
import { Share } from '../components/Share'
import { SheetPlan } from '../components/SheetPlan'
import { Trip, useCutPlace } from '../components/Trip'
import { Trouble } from '../components/Trouble'
import { Uses } from '../components/Uses'
import { WhoHolds } from '../components/WhoHolds'
import { fitFor, letterOf } from '../data/fit'
import { LESS_THAN_WHOLE, WHOLE } from '../data/gain'
import { allOffers } from '../data/offers'
import { carried } from '../data/plan'
import { SHOPS } from '../data/shops'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY, EMILY_ALONE, EMILY_DEAL, EMILY_DEPOSIT, EMILY_REFUND, PIECES, snapshot } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { network } from '../stellar/network'
import { buyAgain, useStore } from '../store'
import { useVisit } from '../visit'

const NAMES = ['Sarah', 'Mike']
const BEFORE = snapshot(false)
const AFTER = snapshot(true)
const OFFER = allOffers([]).find((offer) => offer.kind === 'spot')!
const SHOP = SHOPS.find(({ id }) => id === OFFER.shop)!

/** The scene of the demo: Emily's piece fills the sheet and everyone's price drops. */
export function LastSpot({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const { step } = useStore()
  const cutPlace = useCutPlace()
  const { real, prepared, busy, problem, account, fingerprint, arrive, enter, advance } = useVisit()
  // Also when another order starts on this same screen.
  useEffect(arrive, [step === 'none'])
  useEffect(() => { if (step === 'deposited') scrollTo(0, 0) }, [step])
  const joined = step !== 'none'
  const title = useKeepFocus<HTMLHeadingElement>(busy ? 'busy' : `${joined} ${prepared} ${problem}`)
  const now = joined ? AFTER : BEFORE
  // The pieces somebody brought from Cut, drawn on the open place. Once the spot is taken there is no place to look at.
  const plan = carried()
  const fit = plan && fitFor(plan, OFFER, undefined, step)
  const mine = (fit?.placed ?? []).map((one) => ({ ...one, piece: PIECES.length + one.piece }))
  return (
    <article className={`last-spot ${joined ? 'complete' : ''}`}>
      <div aria-live="polite">
        <button className="back" aria-label={t('back')} onClick={() => go('home')}>←</button>
        <h1 ref={title} tabIndex={-1}>{t(joined ? 'sheetComplete' : 'lastSpot')}</h1>
        <p className="lead">{t(joined ? 'droppedForAll' : 'lastSpotLead', { cost: amount(EMILY_DEAL.cost), alone: amount(EMILY_ALONE), whole: amount(WHOLE) })}</p>
      </div>
      <SheetPlan
        placed={[...PIECES, ...mine]}
        label={({ piece }) => (piece >= PIECES.length ? letterOf(plan!, piece - PIECES.length) : NAMES[piece] ?? (mine.length ? '' : t(joined ? 'you' : 'freeSpot')))}
        className={({ piece }) => (piece >= PIECES.length ? 'mine' : piece !== EMILY ? '' : joined ? 'arrives' : 'open')}
      />
      <small className="notice about">{t('thisSheet')}</small>
      {fit && <FitTold state={fit.state} drawn={mine.length > 0} />}
      <div className="counter">
        <b data-testid="units">{now.units}</b>
        <span>{t('sheetsInGroup')}<br />{amount(withFee(now.price))} {t('each')}</span>
        <span className="dots" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= now.units ? 'on' : ''} />)}</span>
      </div>
      {/* The cause of the drop, next to the drop itself. Once it happened the prices come first: on a phone they are all seen without scrolling. */}
      {!joined && <p className="terms" data-testid="step">{t('lastSpotStep', { now: amount(withFee(BEFORE.price)), next: amount(withFee(AFTER.price)) })}</p>}
      {!joined && <p className="terms" data-testid="rule">{t('lastSpotRule')}</p>}
      {/* On a phone the rows are not laid out as a table, so each part says what it is. */}
      <table role="table">
        <caption>{t('whoPays')}, {t('testMoney')}</caption>
        <tbody role="rowgroup">
          {now.orders.map((order, i) => (
            <tr role="row" key={order.who} data-testid={order.who}>
              <th role="rowheader" scope="row">{t(order.who as TextKey)}</th>
              <td role="cell">{joined && <s>{amount(BEFORE.orders[i]!.deal.cost)}</s>} <b>{amount(order.deal.cost)}</b></td>
            </tr>
          ))}
          {NAMES.map((name, i) => (
            <tr role="row" key={name} data-testid={name}>
              <th role="rowheader" scope="row">{name} · {sizeText(PIECES[i]!)}</th>
              {/* Until the sheet is full, their part of it is not sold either. */}
              <td role="cell">{joined ? <b>{amount(AFTER.seats[i]!.deal.cost)}</b> : <span>{t('waits')}</span>}</td>
            </tr>
          ))}
          <tr role="row" data-testid="emily">
            <th role="rowheader" scope="row">{t('you')} · {sizeText(PIECES[EMILY]!)}</th>
            <td role="cell"><small>{t('aloneYou', { price: amount(EMILY_ALONE) })}</small> <b>{amount(EMILY_DEAL.cost)}</b></td>
          </tr>
        </tbody>
      </table>
      {/* What she does not take home, next to what she pays. */}
      <p className="terms" data-testid="no-leftover">{t('lastSpotNoLeftover', { percent: LESS_THAN_WHOLE.percent })}</p>
      {joined && <p className="terms" data-testid="rule">{t('lastSpotRule')}</p>}
      <small className="notice">{t('cutIncluded')}</small>
      {joined ? (
        <>
          <button className="cta wide" onClick={() => go('purchase')}>{t('seeMyPurchase')}</button>
          {(step === 'picked' || step === 'returned') && <button className="outline wide" onClick={() => { buyAgain(); scrollTo(0, 0) }}>{t('again')}</button>}
        </>
      ) : (
        <>
          <small className="notice">{SHOP.name} · {cutPlace(SHOP)}</small>
          <Trip shop={SHOP} cost={EMILY_DEAL.cost} missing={1} mine />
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
      <div className="actions">
        <button className="small" onClick={() => go('what-if')}>{t('whatIfTitle')}</button>
        <button className="small" onClick={() => go('seller')}>{t('sellerSee')}</button>
        <button className="small" onClick={() => go('agent')}>{t('agentTitle')}</button>
        {network && <button className="small" onClick={() => go('happened/reference')}>{t('storySeeReference')}</button>}
      </div>
      <Share />
      <Uses offer={OFFER} go={go} />
      <small className="notice"><b>{t('example')}</b> · {t('shopsMadeUp')} {t('automatic')}. {t(real ? 'onStellar' : 'notOnStellar')}.</small>
    </article>
  )
}
