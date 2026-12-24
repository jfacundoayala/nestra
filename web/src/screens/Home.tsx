import type { Go, Screen } from '../App'
import { OfferCard } from '../components/OfferCard'
import { Savings } from '../components/Savings'
import { Gains } from '../components/Gains'
import { StackArt } from '../components/StackArt'
import { allOffers } from '../data/offers'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'

const TILES: [Screen, string, TextKey][] = [['cut', 'Cut', 'cutTile'], ['bulk', 'Bulk', 'bulkTile'], ['explore', 'Explore', 'exploreTile'], ['inspire', 'Inspire', 'inspireTile']]

export function Home({ go }: { go: Go }) {
  const { t } = useLanguage()
  return (
    <>
      <div className="hero">
        <div>
          <h1>{t('title')} <em>{t('titleEnd')}<br />{t('lessWaste')}</em></h1>
          <p>{t('lead')} {t('safe')}</p>
          <div className="actions">
            <button className="cta" onClick={() => go('last-spot')}>{t('enterAsEmily')}</button>
            <button className="outline" onClick={() => go('explore')}>{t('seeOpen')}</button>
          </div>
          <small className="notice">{t('playEmily')}</small>
        </div>
        <StackArt />
      </div>
      <section className="services">
        {TILES.map(([to, name, text]) => (
          <button key={to} className={`tile ${to}`} onClick={() => go(to)}>
            <span className="line"><img src={`/${to}.svg`} width="40" height="40" alt="" /><i aria-hidden="true">→</i></span>
            <b>{name}</b>
            <span>{t(text)}</span>
          </button>
        ))}
      </section>
      <Savings go={go} />
      <Gains />
      <div className="band line">
        <h2>{t('available')}</h2>
        <button className="small" onClick={() => go('explore')}>{t('seeAll')}</button>
      </div>
      <div className="gallery">{allOffers([]).slice(0, 3).map((offer) => <OfferCard key={offer.id} offer={offer} go={go} />)}</div>
      <p className="motto">{t('motto')}</p>
    </>
  )
}
