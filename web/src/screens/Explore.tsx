import { useEffect, useState } from 'react'
import type { Go } from '../App'
import { NumberField, offerPlace, Page, sizeText, useMaterialName } from '../components/Basics'
import { OfferCard } from '../components/OfferCard'
import { Shops } from '../components/Rows'
import { SEARCH } from '../components/StackArt'
import { allOffers, type Kind, type Offer } from '../data/offers'
import { SHOPS } from '../data/shops'
import { plain } from '../data/wish'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { useStore } from '../store'

type Filter = 'all' | Kind | 'favourites'
const FILTERS: [Filter, TextKey][] = [['all', 'all'], ['spot', 'sheets'], ['group', 'groups'], ['offcut', 'offcuts'], ['favourites', 'favourites']]

export function Explore({ go }: { go: Go }) {
  const { t } = useLanguage()
  const { posts, favourites } = useStore()
  const name = useMaterialName()
  const [filter, setFilter] = useState<Filter>('all')
  // A material chosen on the home picture arrives already searched.
  const [query, setQuery] = useState(() => { try { return sessionStorage.getItem(SEARCH) ?? '' } catch { return '' } })
  useEffect(() => { try { sessionStorage.removeItem(SEARCH) } catch { /* nothing to forget */ } }, [])
  const [min, setMin] = useState({ w: 0, h: 0 })
  const [turn, setTurn] = useState(true)

  const bigEnough = ({ size }: Offer) => {
    if (!min.w && !min.h) return true
    if (!size) return false
    return (min.w <= size.w && min.h <= size.h) || (turn && min.w <= size.h && min.h <= size.w)
  }
  const looking = filter !== 'all' || !!query.trim() || !!min.w || !!min.h
  const wanted = plain(query).split(/\s+/)
  const found = allOffers(posts).filter((offer) => {
    const inFilter = filter === 'all' || (filter === 'favourites' ? favourites.includes(offer.id) : (offer.kind === 'row' ? 'spot' : offer.kind) === filter)
    const words = plain([name(offer.material), offer.size ? sizeText(offer.size) : '', t(offer.tag), offerPlace(offer, t), SHOPS.find((one) => one.id === offer.shop)?.name ?? ''].join(' '))
    // Without looking for anything, the open sheets are in their shops.
    return inFilter && (looking || !offer.row) && bigEnough(offer) && wanted.every((word) => words.includes(word))
  })
  return (
    <Page title={t('exploreTitle')} back={() => go('home')}>
      <button className="cta" onClick={() => go('post')}>{t('publish')}</button>
      <input type="search" aria-label={t('search')} placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="actions filters">
        {FILTERS.map(([id, label]) => (
          <button key={id} className={filter === id ? 'small chosen' : 'small'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{t(label)}</button>
        ))}
      </div>
      <details className="box">
        <summary>{t('bySize')}</summary>
        <div className="line">
          <NumberField label={t('minWidth')} value={min.w} min={0} onChange={(w) => setMin({ ...min, w })} />
          <NumberField label={t('minLength')} value={min.h} min={0} onChange={(h) => setMin({ ...min, h })} />
        </div>
        <label><input type="checkbox" checked={turn} onChange={(e) => setTurn(e.target.checked)} /> {t('allowTurn')}</label>
      </details>
      {!looking && <><Shops go={go} /><h2 className="band">{t('posted')}</h2></>}
      <div className="gallery">{found.map((offer) => <OfferCard key={offer.id} offer={offer} go={go} />)}</div>
      <div role="status">{found.length ? <span className="unseen">{t('foundCount', { n: found.length })}</span> : <p>{t(filter === 'favourites' && !favourites.length ? 'noFavourites' : 'noMatches')}</p>}</div>
    </Page>
  )
}
