import type { Go } from '../App'
import { FIT_TEXT, type Fit } from '../data/fit'
import { ENOUGH, type Group } from '../data/groups'
import { HAND_OVER, isSoft, pageOf, unitOf, type Offer, type Unit } from '../data/offers'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY_DEAL } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { useStore } from '../store'
import { Heart, NoLaser, offerPlace, Sample, sizeText, useMaterialName } from './Basics'
import { LastPlan, LastQueue, RowCard } from './Rows'

/** `fit` says whether the pieces somebody brought from Cut go in its free place. */
export function OfferCard({ offer, go, fit }: { offer: Offer; go: Go; fit?: Fit }) {
  if (offer.row) return <RowCard offer={offer} row={offer.row} go={go} fit={fit} />
  if (offer.group) return <GroupCard offer={offer} group={offer.group} go={go} />
  return <PostCard offer={offer} go={go} fit={fit} />
}

const UNITS = { sheet: ['unitSheets', 'oneSheet'], slab: ['unitSheets', 'oneSheet'], length: ['unitLengths', 'oneLength'], hide: ['unitHides', 'oneHide'] } as const satisfies Record<Unit, [TextKey, TextKey]>
/** What an order is counted in, many and one. */
export const unitsOf = ({ tiles, material }: Pick<Group, 'tiles' | 'material'>) => (tiles ? ['unitBoxes', 'oneBox'] as const : UNITS[unitOf(material)])
/** How many units are still missing, in words. */
export function useMissing() {
  const { t } = useLanguage()
  return (n: number) => (n === 1 ? t('groupMissingOne') : t('groupMissing', { n }))
}

/** How full a group order is, as a bar and in words. */
export function GroupCount({ group, joined = group.joined }: { group: Group; joined?: number }) {
  const { t } = useLanguage()
  return (
    <span className="count">
      <progress aria-hidden="true" max={ENOUGH} value={joined} />
      <b>{t('groupCount', { n: joined, all: ENOUGH, units: t(unitsOf(group)[0]) })}</b>
    </span>
  )
}

/** People who order whole sheets or boxes together: what for, how many are missing, and the price before and after. */
function GroupCard({ offer, group, go }: { offer: Offer; group: Group; go: Go }) {
  const { t, pick, amount } = useLanguage()
  const name = useMaterialName()(group.material)
  const missing = useMissing()
  return (
    <div className="card" data-testid="group">
      <button onClick={() => go(pageOf(offer))}>
        <Sample material={group.material} tag={t(offer.tag)} />
        <div className="details">
          <b className="name">{pick(group.title)}</b>
          <span>{name}</span>
          <GroupCount group={group} />
          <small>{missing(ENOUGH - group.joined)}</small>
          <NoLaser material={group.material} short />
          <small className="notice">{t('example')}</small>
        </div>
      </button>
      <div className="details foot">
        <small>{t(isSoft(group.material) ? 'groupAloneSoft' : 'groupAlone', { price: amount(group.alone) })}</small>
        <div className="line"><b>{t('groupPrice', { price: amount(withFee(group.tiers.at(-1)!.price)) })}</b><Heart id={offer.id} of={pick(group.title)} /></div>
      </div>
    </div>
  )
}

function PostCard({ offer, go, fit }: { offer: Offer; go: Go; fit?: Fit }) {
  const { t, amount } = useLanguage()
  const { step, held } = useStore()
  const name = useMaterialName()
  const last = offer.kind === 'spot'
  const taken = last && step !== 'none'
  const price =
    last ? t(taken ? 'lastSpotYours' : 'lastSpotPrice', { price: amount(EMILY_DEAL.cost) })
    : offer.split === HAND_OVER ? t('libraryPrice', { price: amount(offer.split.pays) })
    : amount(offer.split!.pays)
  return (
    <div className="card">
      <button onClick={() => go(pageOf(offer))}>
        {last ? <div className="picture row"><LastPlan tall={130} /><span className="tag">{t(taken ? 'lastSpotTaken' : 'lastSpot')}</span></div> : <Sample material={offer.material} tag={t(offer.tag)} />}
        <div className="details">
          <b className="name">{name(offer.material)}</b>
          {last && <LastQueue />}
          <span>{last && `${t('pieceForYou')} · `}{sizeText(offer.size)}</span>
          {fit && <b className={`fit ${fit}`} data-testid="fits">{t(FIT_TEXT[fit])}</b>}
          <small>{offerPlace(offer, t)}</small>
          <NoLaser material={offer.material} short />
          <small className="notice">{t('example')}</small>
        </div>
      </button>
      <div className="details foot">
        <div className="line"><b>{held.includes(offer.id) ? t('held') : price}</b><Heart id={offer.id} of={`${name(offer.material)}, ${sizeText(offer.size)}`} /></div>
      </div>
    </div>
  )
}
