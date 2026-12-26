import { useEffect, useState } from 'react'
import type { Go } from '../App'
import { Line, NoLaser, Page, sizeText, useMaterialName } from '../components/Basics'
import { OwnTold } from '../components/OwnTold'
import { SharedPlan } from '../components/SharedPlan'
import { Trouble } from '../components/Trouble'
import { labelsOf, readPlan } from '../data/plan'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import { foundIn, joinProblem, readJoin, writeJoin, type Offered } from '../purchase/join'
import { withFee } from '../purchase/money'
import { costFor, DELIVERY_SECS, depositFor, groupsOf, holds, MINE, momentOf, OWN_TIERS, THEIRS } from '../purchase/own'
import { network } from '../stellar/network'
import { useStore } from '../store'
import { useOwn } from '../useOwn'

/** Where the link of a sheet opened from Cut leads: the second person sees the spot that is left and takes it. */
export function Join({ from, go }: { from: string; go: Go }) {
  const { t, amount, clock } = useLanguage()
  const { visit } = useStore()
  const material = useMaterialName()
  const mine = useOwn()
  const { own, busy, problem, forgettable, begin } = mine
  const [link] = useState(() => readJoin(from))
  /** What the contract keeps, nothing while it is asked, or why there is nothing. */
  const [offer, setOffer] = useState<Offered | 'none' | 'silent'>()
  const place = useKeepFocus<HTMLParagraphElement>(typeof offer === 'object' ? 'offer' : offer)
  const here = !!own && own.id === link?.id && !own.unsent

  function look() {
    if (!network || !link) return
    setOffer(undefined)
    void import('../stellar/own').then(({ readOffer }) => readOffer(link.id, visit)).then((found) => setOffer(found ?? 'none'), (error) => { console.error(error); setOffer('silent') })
  }
  // Again when a try ends: somebody may have been faster.
  useEffect(() => { if (!busy && !here) look() }, [busy, here])

  const page = (children: React.ReactNode) => <Page title={t('joinTitle')} back={() => go('home')}>{children}</Page>
  const cut = <button className="cta" onClick={() => go('cut')}>{t('joinOwnSheet')}</button>
  if (!network) return page(<><p>{t('joinNeedsNetwork')}</p>{cut}</>)
  if (!link) return page(<><p>{t('joinBad')}</p>{cut}</>)

  const labels = labelsOf(link.placed, readPlan(link.plan)!)
  const pieces = link.placed.map(({ w, h }, index) => ({ label: labels[index]!, w, h }))
  const theirs = groupsOf(pieces, link.mine)[THEIRS]
  const drawing = (<>
    <SharedPlan
      placed={link.placed} first={link.mine} word={t('joinTakenSpot')} labels={labels} looks={['', here && own.joined ? 'arrives' : 'open']}
      sheet={link.sheet} material={link.material} tall={link.sheet.h > link.sheet.w ? 450 : undefined}
    />
    <NoLaser material={link.material} />
  </>)
  if (here) return page(<>{own.seat === MINE && holds(own) && momentOf(own, mine.closed) === 'waiting' && <p>{t('joinYours')}</p>}{drawing}<small className="notice">{t('contractIs')}</small><div className="box own" data-testid="own"><OwnTold mine={mine} left={() => go('cut')} /></div></>)
  if (own && !forgettable) return page(<><p>{t('joinAnother')}</p><button className="cta" onClick={() => go(own.joined && own.id !== undefined && own.mine ? writeJoin(own.id, own.mine, own.plan) : 'cut')}>{t('joinSeeAnother')}</button></>)
  if (offer === undefined && !busy) return page(<>{drawing}<p role="status" ref={place} tabIndex={-1}>{t('joinAsking')}</p></>)
  if (offer === 'silent') return page(<>{drawing}<p role="alert" ref={place} tabIndex={-1}>{t('joinSilent')}</p><button className="cta" onClick={look}>{t('retry')}</button></>)
  // They finished with it here, or they deposited from another device or before this browser lost its memory.
  const found = typeof offer === 'object' && foundIn(link, pieces, offer)
  if (found) return page(<>{drawing}<p role="status" ref={place} tabIndex={-1}>{t('joinAlready')}</p><Trouble problem={problem} busy={busy} /><button className="cta" disabled={busy} onClick={() => void mine.follow(found)}>{t('joinFollow')}</button></>)
  const wrong = offer === 'none' ? 'joinNone' : offer && joinProblem(link, offer, Date.now())
  if (wrong || !offer || offer === 'none') return page(<><p role={wrong && 'alert'} ref={place} tabIndex={-1}>{t(wrong || 'joinAsking')}</p>{wrong && cut}</>)

  const { seats, deadline } = offer
  const deposit = depositFor(seats, THEIRS)
  const whole = amount(withFee(OWN_TIERS[0]!.price))
  const join = () => begin(
    { id: link.id, deadline, plan: link.plan, pieces, mine: link.mine, seat: THEIRS, joined: true, deposit: String(deposit) },
    async (visit, tell, say, note) => (await import('../stellar/own')).joinOwn(visit, link.id, deposit, tell, say, note),
  )
  return page(
    <>
      <p ref={place} tabIndex={-1}>{t('joinLead', { material: material(link.material), whole })}</p>
      {drawing}
      <div className="box own" data-testid="join">
        <b>{t('joinSpot')} · {theirs.map((piece) => `${piece.label} · ${sizeText(piece)}`).join(' + ')}</b>
        <Line label={t('ownCost')}>{amount(costFor(seats, THEIRS))}</Line>
        {seats[THEIRS]!.work > 0n && <Line label={t('joinCut')}>{amount(withFee(seats[THEIRS]!.work))}</Line>}
        {seats[THEIRS]!.work === 0n && <small>{t('joinNoCut')}</small>}
        <Line label={t('ownDeposit')}>{amount(deposit)}</Line>
        <small>{t('joinPrice', { first: whole, next: amount(withFee(OWN_TIERS[1]!.price)) })}</small>
        <small>{t('ownExample')}</small>
        <small>{t('joinChecked', { id: link.id, time: clock(deadline) })}</small>
        {/* Said before the deposit: the latest moment at which a silent shop gives the money back. */}
        <small>{t('joinBack', { time: clock(deadline + DELIVERY_SECS) })}</small>
        <small className="warn">{t('joinShop')}</small>
        <Trouble problem={problem} busy={busy} patience={60_000} />
        <button className="cta" disabled={busy} onClick={join}>{t('joinTake', { deposit: amount(deposit) })}</button>
        {visit?.account && <small>{t('approveHelp')}</small>}
      </div>
    </>,
  )
}
