import type { Go } from '../App'
import { Page } from '../components/Basics'
import { OfferCard } from '../components/OfferCard'
import { allOffers } from '../data/offers'
import { useCutPlace } from '../components/Trip'
import { NEAR, SHOPS } from '../data/shops'
import { useLanguage } from '../i18n'

/** One made-up shop and the sheets that people are filling in it. */
export function ShopDetail({ id, go }: { id: string; go: Go }) {
  const { t, pick } = useLanguage()
  const cutPlace = useCutPlace()
  const shop = SHOPS.find((one) => one.id === id)
  if (!shop) return <Page title={t('exploreTitle')} back={() => go('explore')}><p>{t('shopGone')}</p></Page>
  const offers = allOffers([]).filter((offer) => offer.shop === id)
  return (
    <Page title={shop.name} back={() => go('explore')}>
      <p><b>{t('example')}</b> · {pick(shop.sells)}. {t('shopsLead')}</p>
      <small className="notice" data-testid="cut-place">{cutPlace(shop)}</small>
      <small className="notice">{t('nearOnly', { m: NEAR })}</small>
      {/* Only the shop of the demo has a purchase to show from its side. */}
      {offers.some((offer) => offer.kind === 'spot') && <button className="small" onClick={() => go('seller')}>{t('sellerSee')}</button>}
      <div className="gallery">{offers.map((offer) => <OfferCard key={offer.id} offer={offer} go={go} />)}</div>
      <small className="notice">{t('shopsMadeUp')}</small>
    </Page>
  )
}
