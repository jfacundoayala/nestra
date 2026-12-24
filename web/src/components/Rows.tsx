import type { Go } from '../App'
import { examples, goodFor, pictureFile } from '../data/ideas'
import { allOffers, pageOf, pieceOf, type Offer } from '../data/offers'
import { costOf, mineOf, openSpots, peopleOf, pieceIn, placedOf, SHOPS, type Row } from '../data/shops'
import { useLanguage } from '../i18n'
import { EMILY, PIECES } from '../purchase/demo'
import { network } from '../stellar/network'
import { useStore } from '../store'
import { Heart, sizeText, useMaterialName } from './Basics'
import { SheetPlan } from './SheetPlan'

/** The shop's sheet with the names of who is on it. */
export function RowPlan({ row, tall }: { row: Row; tall?: number }) {
  const { t } = useLanguage()
  const people = peopleOf(row, useStore().taken[row.id])
  // On the small ones there is no room for the names: the line of people says them.
  const name = (spot: number) => (people[spot]!.you ? t('you') : tall ? '' : (people[spot]!.who ?? t(row.box ? 'openTile' : 'freeSpot')))
  return (
    <SheetPlan
      placed={placedOf(row)} sheet={row.sheet} material={row.material} tall={tall}
      label={({ piece }) => name(piece)}
      className={({ piece }) => (people[piece]!.you ? 'arrives' : people[piece]!.who ? '' : 'open')}
    />
  )
}

/** The people waiting on a sheet, one after another, and the places still open. */
export function Queue({ row }: { row: Row }) {
  const { t } = useLanguage()
  const arrived = useStore().taken[row.id]
  const people = peopleOf(row, arrived)
  const open = openSpots(row, arrived).length
  return (
    <div className="queue" data-testid="queue">
      <span className="people" role="img" aria-label={t('peopleIn', { n: people.length - open, all: people.length })}>
        {people.map(({ who, you }, i) => <i key={i} className={you ? 'you' : who ? `color-${i % 3}` : 'open'}>{you ? '★' : (who?.[0] ?? '+')}</i>)}
      </span>
      <b>{open === 0 ? t(row.litres ? 'bucketFull' : 'rowFull') : open === 1 ? t('missingOne') : t('missingMany', { n: open })}</b>
    </div>
  )
}

/** What one spot takes home: a piece, or several tiles. */
export function usePiece() {
  const { t } = useLanguage()
  return (row: Row, spot: number) => {
    const { size, count } = pieceIn(row, spot)
    if (row.litres) return t('litresOf', { n: row.litres })
    return count > 1 ? t('tilesOf', { n: count, size: sizeText(size) }) : sizeText(size)
  }
}

export function RowCard({ offer, row, go }: { offer: Offer; row: Row; go: Go }) {
  const { t, amount } = useLanguage()
  const { taken } = useStore()
  const name = useMaterialName()(row.material)
  const piece = usePiece()
  const mine = mineOf(row, taken[row.id])
  return (
    <div className="card" data-testid="row">
      <button onClick={() => go(pageOf(offer))}>
        <div className="picture row"><RowPlan row={row} tall={130} /><span className="tag">{t(openSpots(row, taken[row.id]).length ? offer.tag : row.litres ? 'bucketFull' : 'rowFull')}</span></div>
        <div className="details">
          <b className="name">{name}</b>
          <Queue row={row} />
          <span>{t(row.litres ? 'potForYou' : 'pieceForYou')} · {piece(row, mine)}</span>
          <small>{SHOPS.find(({ id }) => id === row.shop)!.name}</small>
          <Makes offer={offer} />
          <small className="notice">{t('simulated')}</small>
        </div>
      </button>
      <div className="details foot">
        <div className="line"><b>{amount(costOf(row, mine))}</b><Heart id={row.id} of={`${name}, ${piece(row, mine)}`} /></div>
      </div>
    </div>
  )
}

/** What a material is good for, very small. */
export function Makes({ offer }: { offer: Offer }) {
  const { pick } = useLanguage()
  const shown = examples(offer.material, pieceOf(offer), 3)
  return (
    <span className="makes">
      {shown.map(({ idea }) => <img key={idea.slug} src={pictureFile(idea, offer.material)} alt="" width="840" height="630" loading="lazy" />)}
      <small>{pick(goodFor(offer.material, shown))}</small>
    </span>
  )
}

/** Every shop, with what is open in it. `short` leaves one sheet of each. */
export function Shops({ go, short }: { go: Go; short?: boolean }) {
  const { t, pick } = useLanguage()
  const name = useMaterialName()
  const { step } = useStore()
  return (
    <div className="shops">
      <div className="band line">
        <h2>{t('shopsTitle')}</h2>
        {short && <button className="small" onClick={() => go('explore')}>{t('seeAll')}</button>}
      </div>
      <p>{t('shopsLead')} <small>{t('shopsMadeUp')}{network && <> {t('onlyLastSpot')}</>}</small></p>
      <div className="gallery">
        {SHOPS.map((shop) => {
          const offers = allOffers([]).filter((offer) => offer.shop === shop.id)
          return (
            <div key={shop.id} className="shop" data-testid="shop">
              <button className="line" onClick={() => go(`shop/${shop.id}`)}><span><b className="name">{shop.name}</b> <small>{pick(shop.sells)}</small></span><i aria-hidden="true">→</i></button>
              {offers.slice(0, short ? 1 : undefined).map((offer) => (
                <button key={offer.id} className="open-row" onClick={() => go(pageOf(offer))}>
                  {offer.row ? <RowPlan row={offer.row} tall={64} /> : <SheetPlan placed={PIECES} tall={64} label={() => ''} className={({ piece }) => (piece !== EMILY ? '' : step === 'none' ? 'open' : 'arrives')} />}
                  <span><small>{name(offer.material)}</small>{offer.row ? <Queue row={offer.row} /> : <span className="queue"><b>{t(step === 'none' ? 'lastSpot' : 'lastSpotTaken')}</b></span>}</span>
                </button>
              ))}
              <Makes offer={offers[0]!} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
