import type { Go } from '../App'
import { FIT_TEXT, type Fit } from '../data/fit'
import { pageOf, REAMS, type Offer } from '../data/offers'
import { useLanguage } from '../i18n'
import { EMILY_DEAL } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { useStore } from '../store'
import { Heart, offerPlace, Picture, sizeText, useMaterialName } from './Basics'
import { Makes, RowCard } from './Rows'

/** `fit` says whether the pieces somebody brought from Cut go in its free place. */
export function OfferCard({ offer, go, fit }: { offer: Offer; go: Go; fit?: Fit }) {
  return offer.row ? <RowCard offer={offer} row={offer.row} go={go} fit={fit} /> : <PostCard offer={offer} go={go} fit={fit} />
}

function PostCard({ offer, go, fit }: { offer: Offer; go: Go; fit?: Fit }) {
  const { t, amount } = useLanguage()
  const { step, held } = useStore()
  const name = useMaterialName()
  const taken = offer.kind === 'spot' && step !== 'none'
  const price =
    offer.kind === 'spot' ? t(taken ? 'lastSpotYours' : 'lastSpotPrice', { price: amount(EMILY_DEAL.cost) })
    : offer.kind === 'group' ? REAMS.tiers.map((tier) => amount(withFee(tier.price))).join(' → ')
    : amount(offer.split!.pays)
  return (
    <div className="card">
      <button onClick={() => go(pageOf(offer))}>
        <Picture look={offer.look} tag={taken ? t('lastSpotTaken') : t(offer.tag)} />
        <div className="details">
          <b className="name">{name(offer.material)}</b>
          {offer.size && <span>{sizeText(offer.size)}</span>}
          {fit && <b className={`fit ${fit}`} data-testid="fits">{t(FIT_TEXT[fit])}</b>}
          <small>{offerPlace(offer, t)}</small>
          <Makes offer={offer} />
          <small className="notice">{t('example')}{offer.kind === 'offcut' && <> · {t('simulated')}</>}</small>
        </div>
      </button>
      <div className="details foot">
        <div className="line"><b>{held.includes(offer.id) ? t('held') : price}</b><Heart id={offer.id} of={[name(offer.material), offer.size && sizeText(offer.size)].filter(Boolean).join(', ')} /></div>
      </div>
    </div>
  )
}
