import { useState } from 'react'
import { TRIP_MAX, tripOf } from '../data/compare'
import { useLanguage } from '../i18n'
import { PASS_EXAMPLE, PASS_MAX, passCost, passPrice } from '../layout/cuts'
import { coverage, type Piece, type Placed, type Size } from '../layout/pack'
import { money, type Money } from '../purchase/money'
import { Line, useSheetText } from './Basics'

/** What a workshop charges for cutting, as the person typed it. */
export function useCuttingCost() {
  /** For one pass of the saw. */
  const [price, setPrice] = useState(PASS_EXAMPLE)
  /** Once for the job. Empty until somebody has one. */
  const [fixed, setFixed] = useState('')
  const rate = passPrice(price)
  // Any sum, read like the other optional one of the page.
  const once = tripOf(fixed)
  /** What this many passes cost before the service, or 0 when the page cannot tell. */
  const of = (count: number | null | undefined): Money => (rate !== undefined && once !== 'bad' && typeof count === 'number' ? rate * BigInt(count) + (once ?? 0n) : 0n)
  return { price, setPrice, fixed, setFixed, rate, once, of }
}

/** The passes of the saw of a plan and of the one next to it. No number when no order of straight cuts makes the plan. */
interface Cuts { mine: number | null; without: number | null; tried: boolean; other?: { passes: number; pieces: Piece[]; placed: Placed[] } }

/** How many passes of the saw a plan needs and what cutting it would cost. */
export function Passes({ material, cuts, used, usedWithout, sheet, cost, onUse }: {
  material: string
  cuts: Cuts
  /** How much of the sheet the plan covers, and without its spare piece. */
  used: number; usedWithout?: number
  sheet: Size
  cost: ReturnType<typeof useCuttingCost>
  onUse: (pieces: Piece[]) => void
}) {
  const { t, percent, amount } = useLanguage()
  const say = useSheetText(material)
  const { price, setPrice, fixed, setFixed, rate, once } = cost
  /** One plan and what cutting it would cost. Without a number of passes there is no amount. */
  const way = (label: string, n: number | null, used: number) => (
    <div className="pass-plan">
      <b>{label}</b>
      {n === null ? <span>{t('passesNone')}</span>
        : rate === undefined || once === 'bad' ? <span>{say(n === 1 ? 'passesOne' : 'passesLine', { n, used: percent(used) })}</span>
        : <Line label={say(n === 1 ? 'passesOne' : 'passesLine', { n, used: percent(used) })}>{amount(passCost(rate, n, once))}</Line>}
    </div>
  )
  return (
    <div className="box passes" data-testid="passes">
      <b>{t('passesTitle')}</b>
      <small>{t('passWhat')}</small>
      <label>{t('passPrice')}
        <input
          type="number" inputMode="decimal" min={0} max={PASS_MAX} step="0.01" value={price}
          aria-invalid={rate === undefined || undefined} aria-describedby="pass-told pass-example"
          onChange={(e) => setPrice(e.target.value)}
        />
      </label>
      <small id="pass-example">{t('passExample', { price: amount(money(PASS_EXAMPLE)) })}</small>
      <label>{t('passFixed')}
        <input
          type="number" inputMode="decimal" min={0} max={TRIP_MAX} step="0.01" value={fixed}
          aria-invalid={once === 'bad' || undefined} aria-describedby="pass-told pass-fixed"
          onChange={(e) => setFixed(e.target.value)}
        />
      </label>
      <small id="pass-fixed">{t('passFixedNote')}</small>
      <div className="told" aria-live="polite" id="pass-told">
        {rate === undefined && <p className="warn">{t('passBad', { max: PASS_MAX })}</p>}
        {once === 'bad' && <p className="warn">{t('tripBad', { max: TRIP_MAX })}</p>}
        {way(t('planNow'), cuts.mine, used)}
        {usedWithout !== undefined && way(t('planNoSpare'), cuts.without, usedWithout)}
        {cuts.other && way(t('planOther'), cuts.other.passes, coverage(cuts.other.placed, sheet))}
        {cuts.tried && !cuts.other && cuts.mine !== null && <small>{t('passesSame')}</small>}
      </div>
      {cuts.other && <button className="small" onClick={() => onUse(cuts.other!.pieces)}>{t('useOrder')}</button>}
      <small>{t('passesNote')}</small>
    </div>
  )
}
