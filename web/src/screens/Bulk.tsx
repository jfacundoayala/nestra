import { useState } from 'react'
import type { Go } from '../App'
import { Line, NoLaser, Page, sizeText, useMaterialName } from '../components/Basics'
import { ByHand } from '../components/ByHand'
import { GroupCount, OfferCard, unitsOf, useMissing } from '../components/OfferCard'
import { OpenRow } from '../components/Rows'
import { Uses } from '../components/Uses'
import { Tell, Viewer } from '../components/Viewer'
import { ENOUGH, type Group } from '../data/groups'
import { allOffers, topOf, type Offer } from '../data/offers'
import { SHOPS } from '../data/shops'
import { useLanguage } from '../i18n'
import { money, show, withFee } from '../purchase/money'
import { orderDeal, unitPrice } from '../purchase/prices'
import { useStore } from '../store'

const MAX_MINE = 5
const OFFERS = allOffers([]).filter((offer) => offer.kind === 'group')
/** Three open sheets to start with, each of another material. All of them are in Explore. */
const SHARED = allOffers([]).filter(({ id }) => ['last-spot', 'wood-four', 'marble-four'].includes(id))

/** The two ways of buying with others, and the group orders. `which` is the one somebody opened. */
export function Bulk({ which, go }: { which?: string; go: Go }) {
  const { t } = useLanguage()
  const offer = OFFERS.find(({ id }) => id === which)
  if (offer?.group) return <Order key={offer.id} offer={offer} group={offer.group} go={go} />
  return (
    <Page title={t('bulkTitle')} back={() => go('home')}>
      {which && <p className="box lost" role="status">{t('groupGone')}</p>}
      {/* Each way has its heading and what it leads to. */}
      <h2 className="mode">{t('bulkShare')}</h2>
      <p>{t('bulkShareLead')}</p>
      <div className="gallery shared">{SHARED.map((one) => <OpenRow key={one.id} offer={one} go={go} />)}</div>
      <button className="outline" onClick={() => go('explore')}>{t('bulkShareAll')}</button>
      <h2 className="mode">{t('bulkUnits')}</h2>
      <p>{t('bulkUnitsLead', { n: ENOUGH })}</p>
      <small className="notice">{t('groupsMadeUp')}</small>
      <div className="gallery groups">{OFFERS.map((one) => <OfferCard key={one.id} offer={one} go={go} />)}</div>
      <ByHand />
    </Page>
  )
}

/** One group order: who is in it, and what it costs with the units of this person. */
function Order({ offer, group, go }: { offer: Offer; group: Group; go: Go }) {
  const { t, pick, amount } = useLanguage()
  const { list, update } = useStore()
  const name = useMaterialName()(group.material)
  const missing = useMissing()
  const alone = (units: number) => group.alone * BigInt(units)
  /** They start with what the same units cost on their own, so what comes back is what the group saves. */
  const limitFor = (units: number) => String(Number(show(alone(units), '.')))
  const [mine, setMine] = useState(1)
  const [limit, setLimit] = useState(() => limitFor(1))
  const [note, setNote] = useState('')

  const total = group.joined + mine
  const last = group.tiers.at(-1)!
  const { cost } = orderDeal(unitPrice(group.tiers, Math.max(total, last.minUnits))!, mine)
  const deposit = /^\d+(\.\d+)?$/.test(limit) ? money(limit) : 0n
  const enough = deposit >= cost
  const units = t(unitsOf(group)[0])
  const shop = SHOPS.find(({ id }) => id === group.shop)!
  const choose = (n: number) => { setMine(n); setLimit(limitFor(n)); setNote('') }
  const save = () => {
    update({ list: [`${t('depositSaved')} · ${name} × ${mine} · ${amount(deposit)}`, ...list] })
    setNote(t('saved'))
  }
  return (
    <Page title={pick(group.title)} back={() => go('bulk')}>
      <p>{pick(group.who)}</p>
      <div className="two of-material">
        <div className="order">
          <Viewer offer={offer} tag={t(offer.tag)} />
          <b className="name">{name}</b>
          <span>{group.tiles ? t('tilesOf', { n: group.tiles, size: sizeText(group.size) }) : sizeText(group.size)} · {shop.name}</span>
          <Units group={group} mine={mine} />
          <small className="notice">{t('example')}</small>
        </div>
        <div className="panel">
          <label>{t('myUnits', { units, n: mine })}
            <input type="range" min={1} max={MAX_MINE} value={mine} onChange={(e) => choose(+e.target.value)} />
          </label>
          <GroupCount group={group} joined={total} />
          <small>{total < last.minUnits ? `${missing(last.minUnits - total)} ${t('groupElse', { n: last.minUnits })}` : t('groupReached', { n: last.minUnits, price: amount(withFee(last.price)), one: t(unitsOf(group)[1]) })}</small>
          <label>{t('myLimit')} ({t('testMoney')})
            <input type="number" inputMode="decimal" min={0} step="0.01" value={limit} onChange={(e) => { setLimit(e.target.value); setNote('') }} />
          </label>
          <Line label={t('groupWithout')}>{amount(alone(mine))}</Line>
          <Line label={t('groupYouPay')}>{amount(cost)}</Line>
          <Line label={t('youGetBack')}>{amount(enough ? deposit - cost : deposit)}</Line>
          {!enough && <p className="warn">{t('limitTooLow')}</p>}
          <small>{t('serviceIncluded')}</small>
          <button className="cta" disabled={!enough} onClick={save}>{t('simulateDeposit')}</button>
          <small role="status">{note}</small>
        </div>
        <Tell material={group.material} />
      </div>
      <NoLaser material={group.material} />
      <Uses offer={offer} go={go} />
      <div className="actions"><button className="outline" onClick={() => go('bulk')}>{t('groupsAll')}</button></div>
    </Page>
  )
}

/** Every sheet or box of the order seen from above: the ones ordered, mine and the ones still missing. */
function Units({ group, mine }: { group: Group; mine: number }) {
  const { t } = useLanguage()
  const total = group.joined + mine
  const left = Math.max(ENOUGH - total, 0)
  const told = [t('unitsTheirs', { n: group.joined }), t('unitsMine', { n: mine }), left ? t('unitsLeft', { n: left }) : ''].filter(Boolean)
  return (
    <div className="units">
      <div aria-hidden="true">
        {Array.from({ length: total + left }, (_, i) => (
          <i key={i} className={i < group.joined ? undefined : i < total ? 'mine' : 'open'} style={{ aspectRatio: group.size.w / group.size.h, backgroundImage: i < total ? topOf(group.material) : undefined }}>{i >= group.joined && i < total && <b>★</b>}</i>
        ))}
      </div>
      <small>{told.join(' · ')}</small>
    </div>
  )
}
