import type { Go } from '../App'
import { examples, goodFor, pictureFile } from '../data/ideas'
import { pageOf, pieceOf, REAMS, type Offer } from '../data/offers'
import { useLanguage } from '../i18n'
import { EMILY_DEAL } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { useStore } from '../store'
import { Heart, offerPlace, Picture, sizeText, useMaterialName } from './Basics'

export function OfferCard({ offer, go }: { offer: Offer; go: Go }) {
  const { t, amount, pick } = useLanguage()
  const { step, held } = useStore()
  const name = useMaterialName()
  const shown = examples(offer.material, pieceOf(offer), 3)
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
          <span className="makes">
            {shown.map(({ idea }) => <img key={idea.slug} src={pictureFile(idea, offer.material)} alt="" width="840" height="630" loading="lazy" />)}
            <small>{pick(goodFor(offer.material, shown))}</small>
          </span>
          <small className="notice">{t(offer.kind === 'offcut' ? 'simulated' : 'example')}</small>
        </div>
      </button>
      <div className="details foot">
        <div className="line"><b>{held.includes(offer.id) ? t('held') : price}</b><Heart id={offer.id} of={[name(offer.material), offer.size && sizeText(offer.size)].filter(Boolean).join(', ')} /></div>
      </div>
    </div>
  )
}
