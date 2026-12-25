import { useEffect, useId, useState } from 'react'
import { back } from '../address'
import type { Go } from '../App'
import { Choice, Line, NoLaser, offerPlace, Page, sizeText, useMaterialName } from '../components/Basics'
import { usePiece } from '../components/Rows'
import { Trip, useCutPlace } from '../components/Trip'
import { BUDGET_ASKED, BUDGET_MAX, budgetOf, choices, within } from '../data/budget'
import { options } from '../data/compare'
import { keepAnswers, keptAnswers, QUESTIONS, whyNone, type Answers } from '../data/guide'
import { list } from '../data/ideas'
import { HAND_OVER, pageOf } from '../data/offers'
import { mineOf } from '../data/shops'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { useStore } from '../store'

/**
 * The open sheets side by side: final price, people missing, distance and the person's own trip. It ranks nothing.
 * With a budget, only what the guide admits for the use and costs no more than it, offcuts too, in the same order.
 */
export function Compare({ go }: { go: Go }) {
  const { t, amount, pick } = useLanguage()
  const { posts, taken, step } = useStore()
  const name = useMaterialName()
  const piece = usePiece()
  const cutPlace = useCutPlace()
  const [material, setMaterial] = useState('')
  const [budget, setBudget] = useState('')
  // What was answered in the guide of Explore or Cut is already answered here.
  const [answers, setAnswers] = useState<Partial<Answers>>(keptAnswers)
  const answer = (now: Partial<Answers>) => { setAnswers(now); keepAnswers(now) }
  // Somebody who asked for the budget in Explore finds it unfolded.
  const [asked, setAsked] = useState(() => { try { return !!sessionStorage.getItem(BUDGET_ASKED) } catch { return false } })
  useEffect(() => { try { sessionStorage.removeItem(BUDGET_ASKED) } catch { /* nothing to forget */ } }, [])
  const id = useId()
  const max = budgetOf(budget)
  const use = QUESTIONS.every((one) => answers[one.id]) ? (answers as Answers) : undefined
  const found = typeof max === 'bigint' && use ? within(choices(posts, taken, step), max, use) : undefined
  const all = found?.shown ?? options(posts, taken, step).filter(({ offer }) => !material || offer.material === material)
  const materials = [...new Set(options(posts, taken, step).map(({ offer }) => offer.material))]
  return (
    <Page title={t('compareTitle')} back={() => back(() => go('explore'))}>
      <p>{t('compareLead')}</p>
      <details className="panel other budget" data-testid="budget" open={asked} onToggle={(e) => setAsked(e.currentTarget.open)}>
        <summary>{t('budgetOpen')}</summary>
        <p>{t('budgetLead')} {t('guideNote')}</p>
        <div>
          <label>{t('budgetMax')}
            <input type="number" inputMode="decimal" min={0.01} max={BUDGET_MAX} step="0.01" value={budget} aria-invalid={max === 'bad' || undefined} aria-describedby={`${id}-told`} onChange={(e) => setBudget(e.target.value)} />
          </label>
        </div>
        {QUESTIONS.map(({ id: question, ask, options: replies }) => (
          <Choice key={question} label={t(ask)} value={answers[question] ?? ''} options={(replies as readonly (readonly [string, TextKey])[]).map(([value, text]) => [value, t(text)] as const)}
            onChange={(value) => answer({ ...answers, [question]: value } as Partial<Answers>)} />
        ))}
        <div className="told" aria-live="polite" id={`${id}-told`}>
          {max === 'bad' && <p className="warn">{t('budgetBad', { max: BUDGET_MAX })}</p>}
          {max !== 'bad' && !found && <small>{t('budgetNeeds')}</small>}
          {found && !found.materials.length && <div className="box no">{t(whyNone(use!))}</div>}
          {found && found.materials.length > 0 && (
            <>
              <b>{found.shown.length === 0 ? (found.from === undefined ? t('noMatches') : t('budgetZero', { max: amount(max as bigint), from: amount(found.from) }))
                : found.shown.length === 1 ? t('budgetOne', { max: amount(max as bigint) })
                : t('budgetMany', { n: found.shown.length, max: amount(max as bigint) })}</b>
              <small>{t('budgetFor', { materials: list(found.materials.map(name), pick(['y', 'and'])) })}</small>
              {found.other > 0 && <small>{found.other === 1 ? t('budgetOtherOne') : t('budgetOtherMany', { n: found.other })}</small>}
              <small>{t('budgetThick')}</small>
              <small>{t('budgetApart')}</small>
            </>
          )}
        </div>
        {(budget || Object.keys(answers).length > 0) && <button className="small" onClick={() => { setBudget(''); answer({}) }}>{t('budgetClear')}</button>}
      </details>
      {!found && (
        <label>{t('material')}
          <select value={material} onChange={(e) => setMaterial(e.target.value)}>
            <option value="">{t('allMaterials')}</option>
            {materials.map((one) => <option key={one} value={one}>{name(one)}</option>)}
          </select>
        </label>
      )}
      <div className="gallery compare">
        {all.map(({ offer, cost, missing, shop }) => (!shop || missing === undefined ? (
          // An offcut has no shop, no wait and no trip of ours to add: its final price and where to see it.
          <div key={offer.id} className="box option" data-testid="option" role="group" aria-labelledby={`option-${offer.id}`}>
            <h2 id={`option-${offer.id}`}>{name(offer.material)}</h2>
            <small>{[t(offer.tag), offerPlace(offer, t)].filter(Boolean).join(' · ')}</small>
            <Line label={t('pieceForYou')}>{sizeText(offer.size)}</Line>
            <Line label={t('tripPrice')}>{amount(cost)}</Line>
            <small className="notice">{t('example')}</small>
            <button className="outline wide" onClick={() => go(pageOf(offer))}>{t('seeOption')}</button>
          </div>
        ) : (
          <div key={offer.id} className="box option" data-testid="option" role="group" aria-labelledby={`option-${offer.id}`}>
            <h2 id={`option-${offer.id}`}>{name(offer.material)}</h2>
            <small>{t('example')} · {shop.name} · {cutPlace(shop)}</small>
            <NoLaser material={offer.material} short />
            {offer.kind === 'spot' && <small>{t(missing ? 'lastSpot' : 'lastSpotTaken')}</small>}
            <Line label={t('pieceForYou')}>{offer.row ? piece(offer.row, mineOf(offer.row, taken[offer.row.id])) : sizeText(offer.size)}</Line>
            <Trip bare shop={shop} cost={cost} missing={missing} mine={offer.row ? !taken[offer.row.id]?.length : step === 'none'} />
            <button className="outline wide" onClick={() => go(pageOf(offer))}>{t('seeOption')}</button>
          </div>
        )))}
      </div>
      {/* A piece passed on for a contribution has a fixed difference, not the 4 %, so the sentence is only said when it is true of every price listed. */}
      <small className="notice">{t('compareOrder')}{!all.some(({ offer }) => offer.split === HAND_OVER) && ` ${t('serviceIncluded')}`}</small>
      <small className="notice">{t('shopsMadeUp')} {t('farHidden')}</small>
    </Page>
  )
}
