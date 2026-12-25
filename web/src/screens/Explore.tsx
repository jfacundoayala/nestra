import { useEffect, useState } from 'react'
import type { Go } from '../App'
import { NumberField, offerPlace, Page, sizeText, useMaterialName } from '../components/Basics'
import { Guide } from '../components/Guide'
import { OfferCard } from '../components/OfferCard'
import { Shops } from '../components/Rows'
import { SEARCH } from '../components/StackArt'
import { BUDGET_ASKED } from '../data/budget'
import { FIT_START, fitFor, letterOf } from '../data/fit'
import { allOffers, type Kind, type Offer } from '../data/offers'
import { allPieces, carried, dropCarried } from '../data/plan'
import { SHOPS } from '../data/shops'
import { plain } from '../data/wish'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { useStore } from '../store'

type Filter = 'all' | Kind | 'favourites'
const FILTERS: [Filter, TextKey][] = [['all', 'all'], ['spot', 'sheets'], ['group', 'groups'], ['offcut', 'offcuts'], ['favourites', 'favourites']]

export function Explore({ go }: { go: Go }) {
  const { t } = useLanguage()
  const { posts, favourites, taken, step } = useStore()
  const name = useMaterialName()
  const [filter, setFilter] = useState<Filter>('all')
  // A material chosen on the home picture arrives already searched.
  const [query, setQuery] = useState(() => { try { return sessionStorage.getItem(SEARCH) ?? '' } catch { return '' } })
  useEffect(() => { try { sessionStorage.removeItem(SEARCH) } catch { /* nothing to forget */ } }, [])
  const [min, setMin] = useState({ w: 0, h: 0 })
  const [turn, setTurn] = useState(true)
  // The pieces somebody brought from Cut, to see where they go in.
  const [mine, setMine] = useState(carried)
  const [onlyFits, setOnlyFits] = useState(false)
  const fitPlace = useKeepFocus<HTMLDivElement>(!!mine)
  const fitOf = (offer: Offer) => mine && fitFor(mine, offer, taken[offer.id], step)?.state

  const bigEnough = ({ size }: Offer) => {
    if (!min.w && !min.h) return true
    if (!size) return false
    return (min.w <= size.w && min.h <= size.h) || (turn && min.w <= size.h && min.h <= size.w)
  }
  // With pieces to place, the open sheets are listed: they are where the pieces would go.
  const looking = filter !== 'all' || !!query.trim() || !!min.w || !!min.h || !!mine
  const wanted = plain(query).split(/\s+/)
  const found = allOffers(posts).filter((offer) => {
    const inFilter = filter === 'all' || (filter === 'favourites' ? favourites.includes(offer.id) : (offer.kind === 'row' ? 'spot' : offer.kind) === filter)
    const words = plain([name(offer.material), offer.size ? sizeText(offer.size) : '', t(offer.tag), offerPlace(offer, t), SHOPS.find((one) => one.id === offer.shop)?.name ?? ''].join(' '))
    // Without looking for anything, the open sheets are in their shops.
    const state = fitOf(offer)
    return inFilter && (looking || !offer.row) && bigEnough(offer) && wanted.every((word) => words.includes(word)) && (!mine || !onlyFits || state === 'fits' || state === 'turned')
  })
  return (
    <Page title={t('exploreTitle')} back={() => go('home')}>
      <button className="cta" onClick={() => go('post')}>{t('publish')}</button>
      <input type="search" aria-label={t('search')} placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} />
      <Guide onSearch={setQuery} />
      <div ref={fitPlace} tabIndex={-1} className="fit-place">
        {mine ? (
          <div className="box fit-mine" data-testid="fit" role="group" aria-labelledby="fit-title">
            <h2 id="fit-title">{t('fitTitle')}</h2>
            <span>{t('fitMine', { pieces: `${name(mine.material)} · ${allPieces(mine).map((piece, i) => `${letterOf(mine, i)} ${sizeText(piece)}${piece.count > 1 ? ` (×${piece.count})` : ''}`).join(', ')}` })}</span>
            <small>{t('fitHow')}</small>
            <small>{t('fitWholeSpot')} {t('fitWorkshop')}</small>
            <label><input type="checkbox" checked={onlyFits} onChange={(e) => setOnlyFits(e.target.checked)} /> {t('fitOnly')}</label>
            <button className="small" onClick={() => { dropCarried(); setMine(undefined); setOnlyFits(false) }}>{t('fitDrop')}</button>
          </div>
        ) : <button className="small" onClick={() => go(`cut/${FIT_START}`)}>{t('fitStart')}</button>}
      </div>
      {/* Always here, whatever is searched: the two ways into the comparison. */}
      <div className="actions">
        <button className="small" onClick={() => { try { sessionStorage.setItem(BUDGET_ASKED, '1') } catch { /* then the budget opens folded */ } go('compare') }}>{t('budgetOpen')}</button>
        <button className="small" onClick={() => go('compare')}>{t('compareOpen')}</button>
      </div>
      <div className="actions filters">
        {FILTERS.map(([id, label]) => (
          <button key={id} className={filter === id ? 'small chosen' : 'small'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{t(label)}</button>
        ))}
      </div>
      <details className="box">
        <summary>{t('bySize')}</summary>
        <div className="line">
          <NumberField label={t('minWidth')} value={min.w} min={0} onChange={(w) => setMin({ ...min, w })} />
          <NumberField label={t('minHeight')} value={min.h} min={0} onChange={(h) => setMin({ ...min, h })} />
        </div>
        <label><input type="checkbox" checked={turn} onChange={(e) => setTurn(e.target.checked)} /> {t('allowTurn')}</label>
      </details>
      {!looking && <><Shops go={go} /><h2 className="band">{t('posted')}</h2></>}
      <div className="gallery">{found.map((offer) => <OfferCard key={offer.id} offer={offer} go={go} fit={fitOf(offer)} />)}</div>
      <div role="status">{found.length ? <span className="unseen">{t('foundCount', { n: found.length })}</span> : <p>{t(filter === 'favourites' && !favourites.length ? 'noFavourites' : 'noMatches')}</p>}</div>
    </Page>
  )
}
