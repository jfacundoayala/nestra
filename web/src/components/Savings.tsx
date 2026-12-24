import { useState } from 'react'
import type { Go } from '../App'
import { SAVINGS } from '../data/savings'
import { useLanguage } from '../i18n'
import { EMILY_ALONE, EMILY_DEAL } from '../purchase/demo'

/** The same piece, bought loose or with others, with real shop prices (rule W1). */
export function Savings({ go }: { go: Go }) {
  const { t, amount, english } = useLanguage()
  const [chosen, setChosen] = useState(SAVINGS[0]!)
  const pesos = (value: number) => (english ? `ARS ${value.toLocaleString('en-US')}` : `$ ${value.toLocaleString('es-AR')}`)
  const best = chosen.grouped ?? chosen.nestra
  const wide = (price: number) => ({ width: `${(price / chosen.alone) * 100}%` })
  return (
    <div className="panel savings" data-testid="savings">
      <h2>{t('savingsTitle')}</h2>
      <div className="actions">
        {SAVINGS.map((one) => (
          <button key={one.id} className={one === chosen ? 'small chosen' : 'small'} aria-pressed={one === chosen} onClick={() => setChosen(one)}>{t(one.name)}</button>
        ))}
      </div>
      <div aria-live="polite">
        <div className="bar"><span>{t('savingsAlone', { piece: english ? chosen.piece.replace(',', '.') : chosen.piece })}</span><b>{pesos(chosen.alone)}</b><i /></div>
        <div className="bar with"><span>{t('savingsWith', { people: chosen.people })}</span><b>{pesos(chosen.nestra)}</b><i style={wide(chosen.nestra)} /></div>
        {chosen.grouped && <div className="bar with"><span>{t('savingsGrouped')}</span><b>{pesos(chosen.grouped)}</b><i style={wide(chosen.grouped)} /></div>}
        <p className="big">{t('savingsLess', { percent: Math.round((1 - best / chosen.alone) * 100) })}</p>
      </div>
      <small>{t('savingsSource')}</small>
      <div className="box line">
        <span>{t('oneSpotLeft', { alone: amount(EMILY_ALONE), cost: amount(EMILY_DEAL.cost) })}</span>
        <button className="cta" onClick={() => go('last-spot')}>{t('takeSpot')}</button>
      </div>
    </div>
  )
}
