import type { Go } from '../App'
import { Heart, Line, offerPlace, Page, Picture, sizeText, useMaterialName } from '../components/Basics'
import { Uses } from '../components/Uses'
import { Slab } from '../components/Slab'
import { allOffers } from '../data/offers'
import { slabOf } from '../data/slab'
import { useLanguage } from '../i18n'
import { toggle, useStore } from '../store'

export function OfferDetail({ id, go }: { id: string; go: Go }) {
  const { t, amount } = useLanguage()
  const { posts, held, update } = useStore()
  const name = useMaterialName()
  const offer = allOffers(posts).find((o) => o.id === id)
  if (!offer?.split || !offer.size) return <Page title={t('exploreTitle')} back={() => go('explore')}><p>{t('postGone')}</p></Page>
  const own = posts.some((p) => p.id === id)
  const slab = slabOf(offer)
  const isHeld = held.includes(id)
  return (
    <Page title={name(offer.material)} back={() => go('explore')}>
      <div className="two">
        <Picture look={offer.look} tag={t(offer.tag)} />
        <div className="panel">
          <div className="line"><b>{sizeText(offer.size)}</b><Heart id={id} of={`${name(offer.material)}, ${sizeText(offer.size)}`} /></div>
          <span>{offerPlace(offer, t)}</span>
          <div className="big">{amount(offer.split.pays)}</div>
          <small>{t('testMoney')}</small>
          <Line label={t('owner')}>{amount(offer.split.owner)}</Line>
          <Line label="NESTRA">{amount(offer.split.pays - offer.split.owner)}</Line>
          {own ? (
            <>
              <small>{t('yourPost')}</small>
              <button className="outline" onClick={() => { update({ posts: posts.filter((p) => p.id !== id) }); go('explore') }}>{t('removePost')}</button>
            </>
          ) : (
            <button className={isHeld ? 'outline' : 'cta'} onClick={() => update({ held: toggle(held, id) })}>{t(isHeld ? 'cancelHold' : 'simulateHold')}</button>
          )}
          <small className="notice">{t('simulated')}</small>
        </div>
      </div>
      {slab && <Slab slab={slab} />}
      <Uses offer={offer} go={go} />
    </Page>
  )
}
