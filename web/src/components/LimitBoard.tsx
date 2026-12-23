import { useLanguage } from '../i18n'
import { EMILY_DEPOSIT as SPOT } from '../purchase/demo'
import { cutsOf } from '../purchase/limit'

const part = (of: bigint, whole: bigint) => `${Number((of * 10_000n) / whole) / 100}%`

/**
 * The agent's limit drawn as a sheet: each purchase cuts a piece out of it, and
 * one that does not fit sticks out. Before the permission it shows what would fit.
 */
export function LimitBoard({ limit, left = limit, orders, refused = false }: { limit: bigint; left?: bigint; orders?: { limit: bigint }[]; refused?: boolean }) {
  const { t, amount } = useLanguage()
  const spent = limit - left
  const whole = refused ? spent + SPOT : limit // the piece that was refused has to be seen whole
  const cuts = orders ? cutsOf(spent, orders) : Array.from({ length: Number(limit / SPOT) }, (_, i) => ({ start: BigInt(i) * SPOT, size: SPOT, color: undefined }))
  return (
    <div className="limit-board">
      <div>
        <b className="big" data-testid="left">{amount(left)}</b>
        <span>{orders ? t('limitOf', { limit: amount(limit) }) : t('limitFits', { spot: amount(SPOT), n: `${limit / SPOT}` })}</span>
      </div>
      <div className="strip" aria-hidden="true">
        <div className="sheet" style={{ width: part(limit, whole) }} />
        {cuts.map(({ start, size, color }) => (
          <i key={`${!orders}${start}`} className={orders ? `slice color-${color}` : 'slice could'} style={{ left: part(start, whole), width: part(size, whole) }} />
        ))}
        {refused && <i className="slice refused" style={{ left: part(spent, whole), width: part(SPOT, whole) }}>✕</i>}
      </div>
    </div>
  )
}
