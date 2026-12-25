import { useId } from 'react'
import { TRIP_MAX, tripOf } from '../data/compare'
import type { Shop } from '../data/shops'
import { useLanguage } from '../i18n'
import type { Money } from '../purchase/money'
import { useStore } from '../store'
import { Line } from './Basics'

/** Where what a shop sells is cut, in words. Example data, and the words say so. */
export function useCutPlace() {
  const { t } = useLanguage()
  return ({ cut }: Pick<Shop, 'cut'>) => (cut.where === 'near' ? t('cutNear', { m: cut.metres }) : t(cut.where === 'same' ? 'cutSame' : 'cutNone'))
}

/**
 * What getting a piece takes besides its price: the people still missing, how far the shop is and the person's own trip.
 * The trip is their figure and is never charged: it is only added up next to the price, which stays as it was.
 */
export function Trip({ shop, cost, missing, mine, bare }: { shop: Shop; cost: Money; missing: number; /** The reader is not in yet, so one of the people missing is them. */ mine?: boolean; /** Inside a box of its own already. */ bare?: boolean }) {
  const { t, amount } = useLanguage()
  const { trips, update } = useStore()
  const id = useId()
  const text = trips[shop.id] ?? ''
  const trip = tripOf(text)
  const bad = trip === 'bad'
  return (
    <div className={bare ? 'trip' : 'box trip'} data-testid="trip">
      <Line label={t('tripPrice')}>{amount(cost)}</Line>
      <Line label={t('tripWait')}>{missing === 0 ? t('rowFull') : missing === 1 ? t('missingOne') : t('missingMany', { n: missing })}</Line>
      {/* When the reader is the only one missing, taking the spot fills it: there is no wait to talk about. */}
      {missing > 0 && <small>{mine ? (missing === 1 ? t('tripWaitYou') : `${t('tripCountsYou')} ${t('tripWaitNote')}`) : t('tripWaitNote')}</small>}
      <Line label={t('tripFar')}>{t('tripKm', { km: shop.km })}</Line>
      <label>{t('tripMine', { shop: shop.name })}
        <input
          type="number" inputMode="decimal" min={0} max={TRIP_MAX} step="0.01" value={text}
          aria-invalid={bad || undefined} aria-describedby={`${id}-told ${id}-apart`}
          onChange={(e) => { const typed = e.target.value; update(({ trips }) => ({ trips: { ...trips, [shop.id]: typed } })) }}
        />
      </label>
      <div className="told" aria-live="polite" id={`${id}-told`}>
        {bad && <p className="warn">{t('tripBad', { max: TRIP_MAX })}</p>}
        {!bad && trip !== undefined && trip > 0n && <Line label={t('tripTotal')}>{amount(cost + trip)}</Line>}
      </div>
      <small id={`${id}-apart`}>{t('tripApart')}</small>
    </div>
  )
}
