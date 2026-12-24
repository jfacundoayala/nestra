import type { Go } from '../App'
import { Page } from '../components/Basics'
import { OfferCard } from '../components/OfferCard'
import { allOffers } from '../data/offers'
import { SHOPS } from '../data/shops'
import { useLanguage } from '../i18n'

/** One made-up shop and the sheets that people are filling in it. */
export function ShopDetail({ id, go }: { id: string; go: Go }) {
  const { t, pick } = useLanguage()
  const shop = SHOPS.find((one) => one.id === id)
  if (!shop) return <Page title={t('exploreTitle')} back={() => go('explore')}><p>{t('shopGone')}</p></Page>
  return (
    <Page title={shop.name} back={() => go('explore')}>
      <p>{pick(shop.sells)}. {t('shopsLead')}</p>
      <div className="gallery">{allOffers([]).filter((offer) => offer.shop === id).map((offer) => <OfferCard key={offer.id} offer={offer} go={go} />)}</div>
      <small className="notice">{t('shopsMadeUp')}</small>
    </Page>
  )
}
