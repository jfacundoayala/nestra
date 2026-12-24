import type { Go } from '../App'
import { Line, Page, useMaterialName } from '../components/Basics'
import { Queue, RowPlan, usePiece } from '../components/Rows'
import { Uses } from '../components/Uses'
import { allOffers } from '../data/offers'
import { aloneOf, costOf, lessOf, mineOf, openSpots, SHOPS, usedOf } from '../data/shops'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import { useStore } from '../store'

/** A sheet that people are filling. Taking a spot in it is a simulation: it never touches Stellar. */
export function SheetDetail({ id, go }: { id: string; go: Go }) {
  const { t, amount } = useLanguage()
  const { taken, update } = useStore()
  const name = useMaterialName()
  const piece = usePiece()
  const offer = allOffers([]).find((one) => one.id === id)
  const arrived = taken[id] ?? []
  const news = useKeepFocus<HTMLDivElement>(arrived.length)
  if (!offer?.row) return <Page title={t('exploreTitle')} back={() => go('explore')}><p>{t('postGone')}</p></Page>
  const { row } = offer
  const shop = SHOPS.find((one) => one.id === row.shop)!
  const open = openSpots(row, arrived)
  const mine = mineOf(row, arrived)
  const joined = arrived.length > 0
  const write = (spots: number[]) => update(({ taken }) => ({ taken: { ...taken, [id]: spots } }))
  return (
    <Page title={name(row.material)} back={() => go(`shop/${shop.id}`)}>
      <div className="two">
        <div>
          <RowPlan row={row} />
          <small className="notice about">{shop.name} · {row.box ? t('boxUsed') : t('sheetUsed', { n: usedOf(row) })}</small>
        </div>
        <div className="panel">
          <Queue row={row} />
          <div aria-live="polite" ref={news} tabIndex={-1} className="told">
            {!joined && <span>{t('spotOpen')}</span>}
            {joined && open.length > 0 && <span>{t('youAreIn')}</span>}
            {!open.length && <><b className="big">{t(row.box ? 'boxReady' : 'sheetReady')}</b><p>{t(row.box ? 'shopPacks' : 'shopCuts', { shop: shop.name })}</p></>}
          </div>
          <Line label={t('pieceForYou')}>{piece(row, mine)}</Line>
          <Line label={t(row.box ? 'allBoxForYou' : 'allForYou')}>{amount(aloneOf(row))}</Line>
          <Line label={t('yourPart')}><span className="big">{amount(costOf(row, mine))}</span></Line>
          <b className="less">{t('lessPay', { n: lessOf(row, mine) })}</b>
          <small>{t(row.box ? 'boxFeeIncluded' : 'sheetCutIncluded')}</small>
          <small className="notice">{t('notOnStellar')}.</small>
          {!joined ? <button className="cta" onClick={() => write([mine])}>{t('takeSpot')}</button>
            : open.length > 0 ? <button className="cta" onClick={() => write([...arrived, open[0]!])}>{t('someoneElse')}</button>
            : null}
          {joined && <button className="outline" onClick={() => write([])}>{t(open.length ? 'leaveSpot' : 'sheetAgain')}</button>}
        </div>
      </div>
      <Uses offer={offer} go={go} />
    </Page>
  )
}
