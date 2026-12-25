import { useState } from 'react'
import type { Go } from '../App'
import { sampleOf } from '../data/offers'
import { SAVINGS } from '../data/savings'
import { useLanguage } from '../i18n'
import { EMILY, PIECES } from '../purchase/demo'
import { buyAgain, useStore } from '../store'
import { SheetPlan } from './SheetPlan'

/** The same piece, bought loose or with others, with real shop prices (rule W1). */
export function Savings({ go }: { go: Go }) {
  const { t, pesos, english } = useLanguage()
  const { step } = useStore()
  const [chosen, setChosen] = useState(SAVINGS[0]!)
  const best = chosen.grouped ?? chosen.nestra
  const wide = (price: number) => ({ width: `${(price / chosen.alone) * 100}%` })
  return (
    <div className="panel savings" data-testid="savings">
      <h2>{t('savingsTitle')}</h2>
      <div className="actions">
        {SAVINGS.map((one) => (
          <button key={one.id} className={one === chosen ? 'small chosen' : 'small'} aria-pressed={one === chosen} onClick={() => setChosen(one)}><img src={sampleOf(one.material)} alt="" width={480} height={320} loading="lazy" />{t(one.name)}</button>
        ))}
      </div>
      <div className="shown">
        <img src={sampleOf(chosen.material)} alt="" width={480} height={320} loading="lazy" />
        <div aria-live="polite">
          <div className="bar"><span>{t('savingsAlone', { piece: english ? chosen.piece.replace(',', '.') : chosen.piece })}</span><b>{pesos(chosen.alone)}</b><i /></div>
          <div className="bar with"><span>{t('savingsWith', { people: chosen.people })}</span><b>{pesos(chosen.nestra)}</b><i style={wide(chosen.nestra)} /></div>
          {chosen.grouped && <div className="bar with"><span>{t('savingsGrouped')}</span><b>{pesos(chosen.grouped)}</b><i style={wide(chosen.grouped)} /></div>}
          <p className="big">{t('savingsLess', { percent: Math.round((1 - best / chosen.alone) * 100) })}</p>
          {chosen.id === 'acrylic' && <small className="notice" data-testid="savings-example">{t('savingsExample')}</small>}
        </div>
      </div>
      <small>{t('savingsSource')}</small>
      <details>
        <summary>{t('problemNoteHow')}</summary>
        <small>{t('savingsSourceMore')}</small>
      </details>
      {/* Once the spot is theirs the home no longer offers it: it leads to the order. */}
      {step === 'none' ? (
        <div className="box line">
          <SheetPlan placed={PIECES} material="mdf" tall={64} quiet label={() => ''} className={({ piece }) => (piece === EMILY ? 'open' : '')} />
          <span>{t('oneSpotLeft')}</span>
          <button className="cta" onClick={() => go('last-spot')}>{t('takeSpot')}</button>
        </div>
      ) : (
        <div className="box line" data-testid="took">
          <span>{t('tookLastSpot')}</span>
          <button className="cta" onClick={() => go('purchase')}>{t('seeMyPurchase')}</button>
          {/* The same reset as in My order, and only when that order is finished. */}
          {(step === 'picked' || step === 'returned') && <button className="outline" onClick={() => { buyAgain(); go('last-spot') }}>{t('again')}</button>}
        </div>
      )}
    </div>
  )
}
