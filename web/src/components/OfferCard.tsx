import type { Go } from '../App'
import { pageOf, REAMS, type Offer } from '../data/offers'
import { useLanguage } from '../i18n'
import { EMILY_DEAL } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { useStore } from '../store'
import { Heart, offerPlace, Picture, sizeText, useMaterialName } from './Basics'
import { Makes, RowCard } from './Rows'

export function OfferCard({ offer, go }: { offer: Offer; go: Go }) {
  return offer.row ? <RowCard offer={offer} row={offer.row} go={go} /> : <PostCard offer={offer} go={go} />
}

function PostCard({ offer, go }: { offer: Offer; go: Go }) {
  const { t, amount } = useLanguage()
  const { step, held } = useStore()
  const name = useMaterialName()
  const taken = offer.kind === 'spot' && step !== 'none'
  const price =
    offer.kind === 'spot' ? t('lastSpotPrice', { price: amount(EMILY_DEAL.cost) })
    : offer.kind === 'group' ? REAMS.tiers.map((tier) => amount(withFee(tier.price))).join(' → ')
    : amount(offer.split!.pays)
  return (
    <div className="card">
      <button onClick={() => go(pageOf(offer))}>
        <Picture look={offer.look} tag={taken ? t('lastSpotTaken') : t(offer.tag)} />
        <div className="details">
          <b className="name">{name(offer.material)}</b>
          {offer.size && <span>{sizeText(offer.size)}</span>}
          <small>{offerPlace(offer, t)}</small>
          <Makes offer={offer} />
          <small className="notice">{t(offer.kind === 'offcut' ? 'simulated' : 'example')}</small>
        </div>
      </button>
      <div className="details foot">
        <div className="line"><b>{held.includes(offer.id) ? t('held') : price}</b><Heart id={offer.id} of={[name(offer.material), offer.size && sizeText(offer.size)].filter(Boolean).join(', ')} /></div>
      </div>
    </div>
  )
}
