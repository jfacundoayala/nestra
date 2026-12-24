import type { Go } from '../App'
import { Page } from '../components/Basics'
import { OfferCard } from '../components/OfferCard'
import { OpenKnown } from '../components/OpenKnown'
import { allOffers } from '../data/offers'
import { useLanguage } from '../i18n'
import { useStore } from '../store'

export function Project({ go }: { go: Go }) {
  const { t } = useLanguage()
  const { step, list, favourites, posts, update } = useStore()
  return (
    <Page title={t('myProject')} back={() => go('home')}>
      <p>{t('projectLead')}</p>
      <div className="panel">
        {step !== 'none' && <button className="outline" onClick={() => go('purchase')}>{t('myPurchase')} · MDF 3 mm</button>}
        {list.map((entry, i) => (
          <div className="box line" key={i}>
            <span>{entry}</span>
            <button aria-label={`${t('remove')}: ${entry}`} onClick={() => update({ list: list.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        {!list.length && step === 'none' && <span>{t('emptyList')}</span>}
        <div className="actions">
          <button className="cta" onClick={() => go('explore')}>{t('addMaterial')}</button>
          <button className="outline" onClick={() => go('post')}>{t('offerOffcut')}</button>
          <button className="outline" onClick={() => go('agent')}>{t('agentTitle')}</button>
        </div>
        <OpenKnown alone />
      </div>
      <div className="gallery">{allOffers(posts).filter((o) => favourites.includes(o.id)).map((o) => <OfferCard key={o.id} offer={o} go={go} />)}</div>
    </Page>
  )
}
