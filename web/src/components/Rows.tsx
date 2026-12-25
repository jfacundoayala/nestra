import type { Go } from '../App'
import { FIT_TEXT, type Fit } from '../data/fit'
import { allOffers, isStone, pageOf, sampleOf, type Offer } from '../data/offers'
import { costOf, cutsNear, drawnOf, mineOf, missingOf, NEAR, openSpots, peopleOf, pieceIn, placedOf, SHOPS, type Row } from '../data/shops'
import { useLanguage } from '../i18n'
import type { Placed } from '../layout/pack'
import { EMILY, ON_SHEET, PIECES } from '../purchase/demo'
import { network } from '../stellar/network'
import { useStore } from '../store'
import { Heart, NoLaser, sizeText, useMaterialName } from './Basics'
import { COLORS, SheetPlan, usePlanText, type PlanOf } from './SheetPlan'
import { useCutPlace } from './Trip'

/** The shop's sheet with the names of who is on it. `mine` are somebody's own pieces drawn over the open place, each with its letter. */
export function RowPlan({ row, tall, mine }: { row: Row; /** A small one, inside a button that says the same in words. */ tall?: number; mine?: { placed: Placed[]; letter: (piece: number) => string } }) {
  const { t } = useLanguage()
  const people = peopleOf(row, useStore().taken[row.id])
  // On the small ones there is no room for the names: the line of people says them.
  const name = (spot: number) => (people[spot]!.you ? t('you') : tall ? '' : (people[spot]!.who ?? t(row.box ? 'openTile' : 'freeSpot')))
  const seats = row.spots.length
  const words = usePlanText()
  const kind: PlanOf = row.box ? 'box' : isStone(row.material) ? 'slab' : 'sheet'
  const theirs = (mine?.placed ?? []).map((one) => ({ ...one, piece: seats + one.piece }))
  const label = ({ piece }: Placed) => (piece >= seats ? mine!.letter(piece - seats) : mine && !people[piece]!.who && !people[piece]!.you ? '' : name(piece))
  return (
    <SheetPlan
      placed={[...drawnOf(row), ...theirs]} sheet={row.sheet} material={row.material} tall={tall} quiet={!!tall} kind={kind}
      // Drawn as one block for each person, and said tile by tile.
      says={words(kind, row.sheet, [...placedOf(row), ...theirs], label)}
      label={label}
      className={({ piece }) => (piece >= seats ? 'mine' : people[piece]!.you ? 'arrives' : people[piece]!.who ? '' : `open open-${missingOf(row, piece)}`)}
    />
  )
}

/** Somebody on a sheet. With no name, and if it is not you, the place is open and `colour` tells it from the other open ones. */
interface Person { who?: string; you: boolean; colour: number }

/** The people on a sheet, one after another, and the places still open. Each one has the colour of their place in the drawing. */
function People({ people, says }: { people: Person[]; /** Instead of how many are missing. */ says?: string }) {
  const { t } = useLanguage()
  const open = people.filter(({ who, you }) => !who && !you).length
  return (
    <div className="queue" data-testid="queue">
      <span className="people" role="img" aria-label={t('peopleIn', { n: people.length - open, all: people.length })}>
        {people.map(({ who, you, colour }, i) => <i key={i} className={you ? 'you' : who ? `color-${i % COLORS}` : `open open-${colour}`}>{you ? '★' : (who?.[0] ?? '+')}</i>)}
      </span>
      <b>{says ?? (open === 0 ? t('rowFull') : open === 1 ? t('missingOne') : t('missingMany', { n: open }))}</b>
    </div>
  )
}

export function Queue({ row }: { row: Row }) {
  const people = peopleOf(row, useStore().taken[row.id])
  return <People people={people.map((one, i) => ({ ...one, colour: missingOf(row, i) }))} />
}

/** The same line for the sheet of the demo, the one that uses Stellar. */
export function LastQueue({ says }: { says?: string }) {
  const you = useStore().step !== 'none'
  return <People says={says} people={[...ON_SHEET.map((who) => ({ who, you: false, colour: 0 })), { you, colour: 0 }]} />
}

/** That sheet in small, inside a button that says the same in words. */
export function LastPlan({ tall }: { tall: number }) {
  const { step } = useStore()
  return <SheetPlan placed={PIECES} material="mdf" tall={tall} quiet label={() => ''} className={({ piece }) => (piece !== EMILY ? '' : step === 'none' ? 'open' : 'arrives')} />
}

/** One open sheet in a line: its plan, its material and who is on it. */
export function OpenRow({ offer, go }: { offer: Offer; go: Go }) {
  const { t } = useLanguage()
  const { step } = useStore()
  const name = useMaterialName()(offer.material)
  return (
    <button className="open-row" onClick={() => go(pageOf(offer))}>
      {offer.row ? <RowPlan row={offer.row} tall={64} /> : <LastPlan tall={64} />}
      <span><small>{name}</small>{offer.row ? <Queue row={offer.row} /> : <LastQueue says={t(step === 'none' ? 'lastSpot' : 'lastSpotTaken')} />}<NoLaser material={offer.material} short /></span>
    </button>
  )
}

/** What one spot takes home: a piece, or several tiles. */
export function usePiece() {
  const { t } = useLanguage()
  return (row: Row, spot: number) => {
    const { size, count } = pieceIn(row, spot)
    return count > 1 ? t('tilesOf', { n: count, size: sizeText(size) }) : sizeText(size)
  }
}

export function RowCard({ offer, row, go, fit }: { offer: Offer; row: Row; go: Go; fit?: Fit }) {
  const { t, amount } = useLanguage()
  const { taken } = useStore()
  const name = useMaterialName()(row.material)
  const piece = usePiece()
  const mine = mineOf(row, taken[row.id])
  const shop = SHOPS.find(({ id }) => id === row.shop)!
  const cutPlace = useCutPlace()
  return (
    <div className="card" data-testid="row">
      <button onClick={() => go(pageOf(offer))}>
        <div className="picture row"><RowPlan row={row} tall={130} /><span className="tag">{t(openSpots(row, taken[row.id]).length ? offer.tag : 'rowFull')}</span></div>
        <div className="details">
          <b className="name">{name}</b>
          <Queue row={row} />
          <span>{t('pieceForYou')} · {piece(row, mine)}</span>
          {fit && <b className={`fit ${fit}`} data-testid="fits">{t(FIT_TEXT[fit])}</b>}
          <small>{shop.name}</small>
          <small>{cutPlace(shop)}</small>
          <NoLaser material={row.material} short />
          <small className="notice">{t('example')}</small>
        </div>
      </button>
      <div className="details foot">
        <div className="line"><b>{amount(costOf(row, mine))}</b><Heart id={row.id} of={`${name}, ${piece(row, mine)}`} /></div>
      </div>
    </div>
  )
}

/** On the home only a few shops are shown, and Explore has them all. */
const FIRST = 3

/** Every shop, with what is open in it. `short` leaves the first ones, with one sheet of each. */
export function Shops({ go, short }: { go: Go; short?: boolean }) {
  const { t, pick } = useLanguage()
  const cutPlace = useCutPlace()
  // A shop whose cutting is done far away is not shown at all.
  const shops = SHOPS.filter(cutsNear)
  return (
    <div className="shops">
      <div className="band line">
        <h2 data-start={short ? undefined : 'explore/shops'}>{t('shopsTitle')}</h2>
      </div>
      <p>{t('shopsWhole')}{!short && ` ${t('shopsLead')}`}</p>
      <small className="notice">{t('shopsMadeUp')}{network && ` ${t('onlyLastSpot')}`}</small>
      {/* Which shops are listed is said where all of them are. */}
      {!short && <small className="notice">{t('nearOnly', { m: NEAR })}</small>}
      {/* Explore has this button above, where a search does not take it away. */}
      {short && <div className="actions"><button className="small" onClick={() => go('compare')}>{t('compareOpen')}</button></div>}
      <div className="gallery">
        {shops.slice(0, short ? FIRST : undefined).map((shop) => {
          const offers = allOffers([]).filter((offer) => offer.shop === shop.id)
          return (
            <div key={shop.id} className="shop" data-testid="shop">
              {/* What the shop sells, before its name. The words are right below, so the picture says nothing to who cannot see it. */}
              <img className="sample" src={sampleOf(offers[0]!.material)} alt="" width={480} height={320} loading="lazy" />
              <button className="line" onClick={() => go(`shop/${shop.id}`)}><span><b className="name">{shop.name}</b> <small>{t('example')} · {pick(shop.sells)}</small></span><i aria-hidden="true">→</i></button>
              <small>{cutPlace(shop)}</small>
              {offers.slice(0, short ? 1 : undefined).map((offer) => <OpenRow key={offer.id} offer={offer} go={go} />)}
            </div>
          )
        })}
      </div>
      {short && <button className="outline" onClick={() => go('explore/shops')}>{t('seeShops', { n: shops.length })}</button>}
    </div>
  )
}
