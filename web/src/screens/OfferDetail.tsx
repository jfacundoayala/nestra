import type { Go } from '../App'
import { Heart, Line, NoLaser, offerPlace, Page, sizeText, useMaterialName } from '../components/Basics'
import { FitTold } from '../components/FitTold'
import { Uses } from '../components/Uses'
import { Tell, Viewer } from '../components/Viewer'
import { fitFor } from '../data/fit'
import { allOffers, HAND_OVER } from '../data/offers'
import { carried } from '../data/plan'
import { useLanguage } from '../i18n'
import { toggle, useStore } from '../store'

export function OfferDetail({ id, go }: { id: string; go: Go }) {
  const { t, amount } = useLanguage()
  const { posts, held, update } = useStore()
  const name = useMaterialName()
  const offer = allOffers(posts).find((o) => o.id === id)
  if (!offer?.split) return <Page title={t('exploreTitle')} back={() => go('explore')}><p>{t('postGone')}</p></Page>
  const own = posts.some((p) => p.id === id)
  const isHeld = held.includes(id)
  // The pieces somebody brought from Cut: the same answer as on its card in Explore.
  const plan = carried()
  const fit = plan && fitFor(plan, offer)
  return (
    <Page title={name(offer.material)} back={() => go('explore')}>
      <div className="two of-material">
        <Viewer offer={offer} tag={t(offer.tag)} />
        <div className="panel">
          <div className="line"><b>{sizeText(offer.size)}</b><Heart id={id} of={`${name(offer.material)}, ${sizeText(offer.size)}`} /></div>
          <span>{offerPlace(offer, t)}</span>
          {fit && <FitTold state={fit.state} offcut />}
          <div className="big">{amount(offer.split.pays)}</div>
          <small>{t('testMoney')}</small>
          {offer.split === HAND_OVER ? <p>{t('libraryGiven')} {t('libraryFor')}</p> : (
            <>
              <Line label={t('owner')}>{amount(offer.split.owner)}</Line>
              <Line label={t('feeSale')}>{amount(offer.split.pays - offer.split.owner)}</Line>
            </>
          )}
          {own ? (
            <>
              <small>{t('yourPost')}</small>
              <button className="outline" onClick={() => { update({ posts: posts.filter((p) => p.id !== id) }); go('explore') }}>{t('removePost')}</button>
            </>
          ) : (
            <button className={isHeld ? 'outline' : 'cta'} onClick={() => update({ held: toggle(held, id) })}>{t(isHeld ? 'cancelHold' : 'simulateHold')}</button>
          )}
          <small className="notice">{t('example')}</small>
        </div>
        <Tell material={offer.material} />
      </div>
      <NoLaser material={offer.material} />
      <Uses offer={offer} go={go} />
    </Page>
  )
}
