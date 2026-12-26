import { useEffect, useRef, useState } from 'react'
import { back } from '../address'
import type { Go } from '../App'
import { Line, Page, sizeText, Steps } from '../components/Basics'
import { useCutPlace } from '../components/Trip'
import { useProgress } from '../components/Progress'
import { Trouble } from '../components/Trouble'
import { TxLink } from '../components/TxLink'
import { SHOPS } from '../data/shops'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { DELIVERY_DAYS, MOST_EACH, OPEN_DAYS, PIECES, STOCK, TIERS } from '../purchase/demo'
import { BUYER_FEE_BPS, SELLER_FEE_BPS, withFee, type Money } from '../purchase/money'
import { EMILY_AT, emilyUndone, heard, sellerSide, simulatedSeen, whole, type Asked, type Moment, type Position } from '../purchase/seller'
import { DISPUTED, PAID, REFUNDED } from '../purchase/states'
import { usePast } from '../past'
import { network } from '../stellar/network'
import type { Chain } from '../stellar/seller'
import { useStore, type Step } from '../store'
import { useVisit } from '../visit'

const STEPS: TextKey[] = ['sellerStepPosted', 'stepGroup', 'stepReady', 'sellerStepPaid']
/** For each moment of the sale: the steps already done and what to say. */
const MOMENTS: Record<Moment, { done: number; text: TextKey }> = {
  open: { done: 1, text: 'sellerSayOpen' }, full: { done: 1, text: 'sellerSayFull' }, closed: { done: 2, text: 'sellerSayClosed' },
  ready: { done: 3, text: 'sellerSayReady' }, reported: { done: 3, text: 'sellerSayReported' }, part: { done: 3, text: 'sellerSayPart' },
  paid: { done: 4, text: 'done' }, undone: { done: 0, text: 'sellerSayUndone' },
}
/** In the simulation no money is on Stellar, so it says what the program would hold. */
const WOULD: Partial<Record<Moment, TextKey>> = { open: 'sellerWouldOpen', full: 'sellerWouldFull', closed: 'sellerWouldClosed', ready: 'sellerWouldReady' }
const PARTS = [['shop', 'shop'], ['workshop', 'workshop'], ['nestra', 'sellerService']] as const
const NAMES = ['Sarah', 'Mike']
const PROOFS: [Step, TextKey][] = [['deposited', 'proofDeposited'], ['closed', 'proofClosed'], ['ready', 'proofReady'], ['reported', 'proofReported'], ['picked', 'proofPicked']]
/** What the shop collects once the last spot is taken. */
const FULL = sellerSide(simulatedSeen('deposited')).shop.due
/** After she picks up, the other four finish on their own a moment later. */
const [LOOK_AGAIN, MOST_LOOKS] = [5000, 6]
const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`

/**
 * What the contract says about this purchase. It is asked when the step changes and when somebody asks.
 * A read that fails takes the last answer with it. A `quiet` one is ours, and is not told while it lasts.
 */
function useChain(step: Step, purchase?: number) {
  const [asked, setAsked] = useState<Asked<Chain> & { purchase?: number }>({ reading: false })
  const [times, setTimes] = useState(0)
  const quiet = useRef(false)
  useEffect(() => {
    if (purchase === undefined) return
    let old = false
    const hear = (answer: Parameters<typeof heard<Chain>>[0]) => { if (!old) setAsked({ ...heard(answer), purchase }) }
    const reading = !quiet.current
    quiet.current = false
    setAsked((was) => ({ chain: was.purchase === purchase ? was.chain : undefined, purchase, reading }))
    void import('../stellar/seller').then(({ readSeller }) => readSeller(purchase)).then((chain) => hear({ chain }), (error: unknown) => { console.error(error); hear({ error }) })
    return () => { old = true }
  }, [step, purchase, times])
  const now: Asked<Chain> = purchase !== undefined && asked.purchase === purchase ? asked : { reading: false }
  return { ...now, again: (silent = false) => { quiet.current = silent; setTimes((n) => n + 1) } }
}

/** The same purchase seen by who sells: what was published, who is in, the money held and who collects it. */
export function Seller({ go }: { go: Go }) {
  const { t, amount, english } = useLanguage()
  const { step, visit } = useStore()
  const cutPlace = useCutPlace()
  const { real, busy, doing, problem, advance } = useVisit()
  const progress = useProgress()
  const purchase = network && visit?.nestra === network.nestra ? visit.id : undefined
  const { chain, reading, trouble, again } = useChain(step, purchase)
  const say = useKeepFocus<HTMLParagraphElement>(busy ? 'busy' : `${step} ${problem}`)
  // On Stellar only the contract knows who was paid. Until it answers, nothing is shown as if it had.
  const known = purchase === undefined ? simulatedSeen(real ? 'none' : step) : chain
  const side = known && sellerSide(step === 'undone' || step === 'returned' ? emilyUndone(known) : known)
  const looks = useRef(0)
  useEffect(() => {
    if (step !== 'picked' || side?.moment !== 'part' || looks.current >= MOST_LOOKS) return
    const timer = setTimeout(() => { looks.current++; again(true) }, LOOK_AGAIN)
    return () => clearTimeout(timer)
  }, [chain])

  // If a date passes with the page open, the contract already says something else.
  const old = usePast(chain?.changes)
  useEffect(() => { if (old) again(true) }, [old])

  const stateOf = (one: Position) =>
    one.state === PAID ? t('sellerPaidUp', { cost: amount(one.deal?.cost ?? 0n) }) : t(side?.moment === 'undone' || one.state === REFUNDED ? 'sellerBack' : one.state === DISPUTED ? 'sellerOnHold' : 'sellerHeld')
  const mine = side?.positions[EMILY_AT]?.deal
  const until = chain?.reviewUntil ? new Date(chain.reviewUntil * 1000).toLocaleDateString(english ? 'en-US' : 'es-AR', { day: 'numeric', month: 'long' }) : undefined
  const link = (path: string) => `${network!.explorer}/${path}`
  const undone = side?.moment === 'undone'
  const toPurchase = () => go(step === 'none' ? 'last-spot' : 'purchase')
  return (
    <Page title={t('sellerTitle')} back={() => back(toPurchase)}>
      <div className="seller">
        <p>{t('sellerLead')}</p>
        <small className="notice">{t('sellerMadeUp')}.{real && ` ${t('onStellar')}.`}</small>
        {side && MOMENTS[side.moment].done > 0 && <Steps steps={STEPS} done={MOMENTS[side.moment].done} />}
        <div className="panel" aria-live="polite">
          {side && <p className="say" ref={say} tabIndex={-1}>{t((!network && WOULD[side.moment]) || MOMENTS[side.moment].text, { n: side.units, held: amount(side.held) })}</p>}
          {(reading || (!side && !trouble)) && <p>{t('sellerReading')}</p>}
          {/* Before the details, so that on a phone it is above the bar of sections. */}
          {step === 'none' && <button className="outline wide" onClick={toPurchase}>{t('seeLastSpot')}</button>}
          {side?.moment === 'open' && <small>{t('sellerIfFull', { now: amount(whole(side.shop)), full: amount(FULL) })}</small>}
          {side && ['full', 'closed', 'ready', 'part'].includes(side.moment) && side.change > 0n && <small>{t('sellerHeldSplit', { sale: amount(side.held - side.change), change: amount(side.change) })}</small>}
          {side?.moment === 'reported' && <small>{t('sellerArbiter')}</small>}
          {real && purchase === undefined && <small>{t('sellerNoPurchase')}</small>}
          {trouble && <p role="alert">{t(trouble)}</p>}
          <Trouble problem={problem} busy={busy} />
          {step === 'refunded' && !undone ? (
            <>
              <button className="cta wide" disabled={busy} onClick={() => advance('ready')}>{busy ? progress(doing) : t('simulateReady')}</button>
              <small>{t('sellerPlays')}</small>
            </>
          ) : step !== 'none' && (
            <>
              {step !== 'picked' && <small>{t('sellerFromPurchase')}</small>}
              <button className="outline wide" onClick={toPurchase}>{t('seeMyPurchase')}</button>
            </>
          )}
          {purchase !== undefined && <div className="actions"><button className="small" aria-disabled={reading} onClick={() => reading || again()}>{t('sellerRefresh')}</button></div>}
        </div>
        {side && (
          <>
            {/* When it came undone nobody collects, and the lines above already say so. */}
            {!undone && (
              <>
                <h2>{t('sellerCollects')}</h2>
                {/* On a phone the rows are not laid out as a table, so each part says what it is. */}
                <table role="table">
                  <caption>{t('sellerCollectsNote')}, {t('testMoney')}</caption>
                  <tbody role="rowgroup">
                    {PARTS.map(([part, name]) => {
                      const told = ([[side[part].paid, part === 'nestra' ? 'sellerSetAside' : 'sellerPaid'], [side[part].due, side.moment === 'open' || side.moment === 'full' ? 'sellerWould' : 'sellerDue'], [side[part].onHold, 'sellerOnHold']] as [Money, TextKey][]).filter(([sum]) => sum > 0n)
                      return (
                        <tr role="row" key={part} data-testid={`collects-${part}`}>
                          <th role="rowheader" scope="row">{t(name)}</th>
                          <td role="cell"><b>{amount(whole(side[part]))}</b>{told.map(([sum, word]) => <small key={word}>{t(word)}{told.length > 1 && ` ${amount(sum)}`}</small>)}{part === 'workshop' && side.moment === 'open' && <small>{t('sellerNoWork')}</small>}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <small className="notice">{t('sellerWhen')}{until && ` ${t('sellerUntil', { date: until })}`}</small>
                <small className="notice">{t('sellerFeeWaits')}</small>
              </>
            )}
            {mine && (
              <div className="box" data-testid="your-part">
                <b>{t('sellerYourPart', { cost: amount(mine.cost) })}</b>
                <Line label={t('shop')}>{amount(mine.shop)}</Line>
                <Line label={t('workshop')}>{amount(mine.workshop)}</Line>
                <Line label={t('sellerService')}>{amount(mine.nestra)}</Line>
              </div>
            )}
            <h2>{t('sellerBuyers')}</h2>
            <table role="table">
              <caption>{t('sellerBuyersNote')}, {t('testMoney')}</caption>
              <tbody role="rowgroup">
                {side.positions.map((one, i) => {
                  const seat = i - (side.positions.length - PIECES.length)
                  return (
                    <tr role="row" key={one.who} data-testid={`buyer-${one.who}`}>
                      <th role="rowheader" scope="row">{seat < 0 ? t(one.who as TextKey) : `${NAMES[seat] ?? t(one.deposit ? 'you' : 'freeSpot')} · ${sizeText(PIECES[seat]!)}`}</th>
                      <td role="cell">{one.deposit ? <><b>{amount(one.deposit)}</b><small>{stateOf(one)}</small></> : <span>{t('sellerMissing')}</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <small className="notice">{t('thisSheet')}</small>
          </>
        )}
        <div className="box">
          <h2>{t('sellerPosted')}</h2>
          <dl className="facts">
            <div><dt>{t('sheets')}</dt><dd>{STOCK}</dd></div>
            {TIERS.map(({ minUnits, price }) => <div key={minUnits}><dt>{t('sellerPriceFrom', { n: minUnits })}</dt><dd>{amount(price)}</dd></div>)}
            <div><dt>{t('sellerMost')}</dt><dd>{t('sellerSheetsOf', { n: MOST_EACH })}</dd></div>
            <div><dt>{t('sellerOpenFor')}</dt><dd>{t('sellerOpenDays', { n: OPEN_DAYS })}</dd></div>
            <div><dt>{t('sellerDelivers')}</dt><dd>{t('sellerWithin', { n: DELIVERY_DAYS })}</dd></div>
            <div><dt>{t('workshop')}</dt><dd>{t('sellerPicks')}</dd></div>
            <div><dt>{t('sellerService')}</dt><dd>{t('sellerFeeSide', { n: Number(SELLER_FEE_BPS) / 100 })}</dd></div>
          </dl>
          <small className="notice">{t('sellerPlusFee', { first: amount(withFee(TIERS[0]!.price)), next: amount(withFee(TIERS[1]!.price)), n: Number(BUYER_FEE_BPS) / 100 })}</small>
          <small className="notice">{SHOPS[0]!.name} · {cutPlace(SHOPS[0]!)}</small>
        </div>
        {network?.explorer && purchase !== undefined && (
          <div className="proofs">
            <b>{t('proof')}</b>
            <TxLink hash={visit!.opened}>{t('proofOpened')}</TxLink>
            {PROOFS.filter(([step]) => visit!.links[step]).map(([step, name]) => <TxLink key={step} hash={visit!.links[step]}>{t(name)}</TxLink>)}
            {chain && [['shop', chain.shop] as const, ['workshop', chain.workshop] as const].map(([name, address]) => <a key={name} href={link(`contract/${address}`)} target="_blank" rel="noreferrer">{t(name)} {short(address)} ↗</a>)}
          </div>
        )}
        <small className="notice">{t('automatic')}. {t('sellerAutomatic')}{real && ` ${t('sellerMoneyBack')}`}</small>
      </div>
    </Page>
  )
}
