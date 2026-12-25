import { useState } from 'react'
import type { Go } from '../App'
import { Line, Page, Picture } from '../components/Basics'
import { Uses } from '../components/Uses'
import { allOffers, REAMS } from '../data/offers'
import { useLanguage } from '../i18n'
import { money, withFee } from '../purchase/money'
import { orderDeal, unitPrice } from '../purchase/prices'
import { useStore } from '../store'

const TARGET = REAMS.tiers.at(-1)!
const MAX_MINE = 10
const OFFER = allOffers([]).find((offer) => offer.kind === 'group')!

export function Bulk({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const { list, step, update } = useStore()
  const [mine, setMine] = useState(1)
  const [limit, setLimit] = useState('12')
  const [note, setNote] = useState('')

  const group = REAMS.joined + mine
  const { cost } = orderDeal(unitPrice(REAMS.tiers, group)!, mine)
  const deposit = /^\d+(\.\d+)?$/.test(limit) ? money(limit) : 0n
  const enough = deposit >= cost
  const choose = (units: number) => { setMine(units); setLimit(String(12 * units)); setNote('') }
  const save = () => {
    update({ list: [`${t('depositSaved')} · ${t('reams')} × ${mine} · ${amount(deposit)}`, ...list] })
    setNote(t('saved'))
  }
  return (
    <Page title={t('bulkTitle')} back={() => go('home')}>
      {/* Two ways of buying with others. Each has its heading and what it leads to. */}
      <h2 className="mode">{t('bulkShare')}</h2>
      <p>{t('bulkShareLead')}</p>
      <div className="actions">
        <button className="small" onClick={() => go('last-spot')}>{t(step === 'none' ? 'lastSpot' : 'lastSpotTaken')} · MDF 3 mm</button>
      </div>
      <h2 className="mode">{t('bulkUnits')}</h2>
      <p>{t('bulkUnitsLead')}</p>
      <div className="actions">
        <span className="small chosen">{t('reams')}</span>
      </div>
      <div className="two">
        <div>
          <Picture look="paper" tag={t('openGroup')} />
          <p>{t('reamsLead', { joined: REAMS.joined, target: TARGET.minUnits, low: amount(withFee(TARGET.price)) })}</p>
          <small className="notice">{t('example')}</small>
        </div>
        <div className="panel">
          <label>{t('myReams', { n: mine })}
            <input type="range" min={1} max={MAX_MINE} value={mine} onChange={(e) => choose(+e.target.value)} />
          </label>
          <progress aria-label={t('inGroup')} max={TARGET.minUnits} value={group} />
          {group < TARGET.minUnits && <small>{t('missing', { n: TARGET.minUnits - group })}</small>}
          <label>{t('myLimit')} ({t('testMoney')})
            <input type="number" inputMode="decimal" min={0} step="0.01" value={limit} onChange={(e) => { setLimit(e.target.value); setNote('') }} />
          </label>
          <Line label={t('inGroup')}>{group}</Line>
          <Line label={t('finalIfClosed')}>{amount(cost)}</Line>
          <Line label={t('youGetBack')}>{amount(enough ? deposit - cost : deposit)}</Line>
          {!enough && <p className="warn">{t('limitTooLow')}</p>}
          <small>{t('serviceIncluded')}</small>
          <button className="cta" disabled={!enough} onClick={save}>{t('simulateDeposit')}</button>
          <small role="status">{note}</small>
        </div>
      </div>
      <Uses offer={OFFER} go={go} />
    </Page>
  )
}
