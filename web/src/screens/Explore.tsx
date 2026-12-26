import { useEffect, useRef, useState } from 'react'
import type { Go } from '../App'
import { NumberField, offerPlace, Page, sizeText, useMaterialName } from '../components/Basics'
import { Families, MaterialSample } from '../components/Families'
import { Guide } from '../components/Guide'
import { OfferCard } from '../components/OfferCard'
import { Shops } from '../components/Rows'
import { SEARCH } from '../components/StackArt'
import { BUDGET_ASKED } from '../data/budget'
import { FIT_START, fitFor, letterOf } from '../data/fit'
import { allOffers, calledBy, HAND_OVER, hasOpenSpot, openByMaterial, type Kind, type Offer } from '../data/offers'
import { allPieces, carried, dropCarried } from '../data/plan'
import { GROUPS } from '../data/groups'
import { SHOPS } from '../data/shops'
import { plain } from '../data/wish'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { useStore } from '../store'

/** Without looking for anything only these group orders are listed. All of them are in Bulk and under their filter. */
const FIRST = GROUPS.slice(0, 3).map(({ id }) => id)

type Filter = 'all' | Kind | 'favourites'
const FILTERS: [Filter, TextKey][] = [['all', 'all'], ['spot', 'sheets'], ['group', 'groups'], ['offcut', 'offcuts'], ['favourites', 'favourites']]

export function Explore({ go }: { go: Go }) {
  const { t, pick, amount } = useLanguage()
  const { posts, favourites, taken, step } = useStore()
  const name = useMaterialName()
  const [filter, setFilter] = useState<Filter>('all')
  // One material, chosen by tapping its open orders. Then only those orders are listed, so the list is what the number said.
  const [material, setMaterial] = useState<string>()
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
  const open = openByMaterial(taken, step === 'none')
  // A material stays chosen only while it has something open, so its button is always there to let it go.
  const chosen = open.some((one) => one.material === material) ? material : undefined
  const ordersOf = (orders: number) => t(orders === 1 ? 'openOrder' : 'openOrders', { n: orders })
  // The orders are further down than the buttons, so choosing a material leads to them and "See all" leads back.
  const [list, materials, results] = [useRef<HTMLHeadingElement>(null), useRef<HTMLHeadingElement>(null), useRef<HTMLDivElement>(null)]
  const lead = (to: HTMLElement | null) => { to?.focus({ preventScroll: true }); to?.scrollIntoView() }
  useEffect(() => { if (chosen) lead(list.current) }, [chosen])
  // The number on the button is the whole list, so nothing else may be narrowing it.
  const choose = (id: string) => {
    setMaterial(chosen === id ? undefined : id)
    if (chosen === id) return
    setQuery('')
    setFilter('all')
    setMin({ w: 0, h: 0 })
    setOnlyFits(false)
  }

  const bigEnough = ({ size }: Offer) => {
    return (min.w <= size.w && min.h <= size.h) || (turn && min.w <= size.h && min.h <= size.w)
  }
  // With pieces to place, the open sheets are listed: they are where the pieces would go.
  const looking = filter !== 'all' || !!chosen || !!query.trim() || !!min.w || !!min.h || !!mine
  const wanted = plain(query).split(/\s+/)
  const found = allOffers(posts).filter((offer) => {
    const inFilter = filter === 'all' || (filter === 'favourites' ? favourites.includes(offer.id) : (offer.kind === 'row' ? 'spot' : offer.kind) === filter)
    const words = plain([name(offer.material), calledBy(offer.material), sizeText(offer.size), t(offer.tag), offerPlace(offer, t), offer.group ? `${pick(offer.group.title)} ${pick(offer.group.who)}` : '', SHOPS.find((one) => one.id === (offer.group ?? offer).shop)?.name ?? ''].join(' '))
    // Without looking for anything, the open sheets are in their shops.
    const state = fitOf(offer)
    return inFilter && (!chosen || (offer.material === chosen && hasOpenSpot(offer, taken, step === 'none'))) && (looking || (!offer.row && (!offer.group || FIRST.includes(offer.id)))) && bigEnough(offer) && wanted.every((word) => words.includes(word)) && (!mine || !onlyFits || state === 'fits' || state === 'turned')
  })
  return (
    <Page title={t('exploreTitle')} back={() => go('home')}>
      <input type="search" aria-label={t('search')} placeholder={t('search')} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && query.trim()) lead(results.current) }} />
      {/* The results are further down than the materials, so what was found is said here too. */}
      {query.trim() && <button className="small see-found" onClick={() => lead(results.current)}>{t('seeFound', { n: found.length })}</button>}
      <button className="outline publish" onClick={() => go('post')}>{t('publish')}</button>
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
      <section className="open-by" aria-labelledby="open-by-title">
        <h2 id="open-by-title" className="band" ref={materials} tabIndex={-1}>{t('openByTitle')}</h2>
        <small>{t('openByLead')} {t('openByMadeUp')}</small>
        <Families label={t('openByTitle')} only={open.map((one) => one.material)} under>
          {(id) => {
            const { orders, taken: full, spots } = open.find((one) => one.material === id)!
            return (
              <button key={id} className={chosen === id ? 'chosen' : undefined} aria-pressed={chosen === id} data-testid="open-of" onClick={() => choose(id)}>
                <MaterialSample id={id} />{' '}
                <span>{ordersOf(orders)}</span>{' '}
                <progress aria-hidden="true" max={spots} value={full} />
                <small>{t('spotsTaken', { n: full, all: spots })}</small>
              </button>
            )
          }}
        </Families>
      </section>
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
      {filter === 'offcut' && <><h2 className="band">{t('library')}</h2><p>{t('libraryMeans', { price: amount(HAND_OVER.pays) })}</p></>}
      {chosen && (
        <div className="band line">
          <h2 ref={list} tabIndex={-1}>{name(chosen)} · {ordersOf(open.find((one) => one.material === chosen)!.orders)}</h2>
          <button className="small" onClick={() => { setMaterial(undefined); lead(materials.current) }}>{t('openByAll')}</button>
        </div>
      )}
      <div className="gallery" ref={results} tabIndex={-1}>{found.map((offer) => <OfferCard key={offer.id} offer={offer} go={go} fit={fitOf(offer)} />)}</div>
      <div role="status">{found.length ? <span className="unseen">{t('foundCount', { n: found.length })}</span> : <p>{t(filter === 'favourites' && !favourites.length ? 'noFavourites' : 'noMatches')}</p>}</div>
    </Page>
  )
}
