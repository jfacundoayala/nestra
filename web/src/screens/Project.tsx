import { useState } from 'react'
import type { Go } from '../App'
import { Line, Page, useMaterialName } from '../components/Basics'
import { OfferCard } from '../components/OfferCard'
import { OpenKnown } from '../components/OpenKnown'
import { allOffers } from '../data/offers'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { OUTCOMES, type Outcome } from '../purchase/history'
import { network } from '../stellar/network'
import { forget, useStore } from '../store'

const STATE: Record<Outcome, TextKey> = { open: 'stateOpen', done: 'stateDone', back: 'stateBack' }
const FILTER: Record<Outcome, TextKey> = { open: 'filterOpen', done: 'filterDone', back: 'filterBack' }

/** What happened in this browser, the newest first. Nothing here is an example. */
function Purchases({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const { step, history, visit } = useStore()
  const name = useMaterialName()
  const [only, setOnly] = useState<Outcome>()
  const [asking, setAsking] = useState(false)
  const [cleared, setCleared] = useState(false)
  const ask = useKeepFocus<HTMLDivElement>(`${asking} ${history.length > 0}`)
  const shown = history.filter((one) => !only || one.state === only)
  return (
    <div className="panel">
      {step !== 'none' && <button className="outline" onClick={() => go('purchase')}>{t('myPurchase')} · MDF 3 mm</button>}
      {history.length > 1 && (
        <div role="group" aria-label={t('historyFilter')}>
          <small aria-hidden="true">{t('historyFilter')}</small>
          <div className="choice">{OUTCOMES.map((state) => <button key={state} aria-pressed={only === state} onClick={() => setOnly(only === state ? undefined : state)}>{t(FILTER[state])}</button>)}</div>
        </div>
      )}
      {history.length > 0 && (
        <ul className="history" data-testid="history">
          {shown.map((one) => (
            <li className={`box ${one.state}`} key={one.n}>
              <div className="line"><b>{name(one.material)}</b><span className="state">{t(STATE[one.state])}</span></div>
              <Line label={t('historyAmount')}>{amount(BigInt(one.amount))}</Line>
              <small>{t(one.purchase === undefined ? 'historySimulated' : 'onStellar')}{one.purchase !== undefined && '.'}</small>
              {one.hash && network?.explorer && <a href={`${network.explorer}/tx/${one.hash}`} target="_blank" rel="noreferrer">{t('historyTx')} ↗</a>}
              {/* The purchase of the demo that is still the one in this browser. Its steps can be read again. */}
              {!one.sheet && one.state === 'done' && step === 'picked' && one.purchase === visit?.id && <button className="outline" onClick={() => go('happened')}>{t('happenedTitle')}</button>}
              {one.sheet && <button className="small" aria-label={`${t('historyOpen')}: ${name(one.material)}`} onClick={() => go(`sheet/${one.sheet!}`)}>{t('historyOpen')}</button>}
            </li>
          ))}
        </ul>
      )}
      {history.length > 0 && !shown.length && <span>{t('historyNone')}</span>}
      {/* With a purchase under way, saying there are none would contradict the button above. */}
      {!history.length && step === 'none' && <>
        <span>{t('historyEmpty')}</span>
        <div className="actions"><button className="cta" onClick={() => go('last-spot')}>{t('enterAsEmily')}</button></div>
      </>}
      {/* The question is asked in the page, and the keyboard is taken to it. */}
      <div className="told" aria-live="polite" ref={ask} tabIndex={-1}>
        {/* The focus lands here after clearing, so it must say what happened. */}
        {cleared && !history.length && <span>{t('historyCleared')}</span>}
        {history.length > 0 && (asking ? (
          <div className="box back">
            <p>{t('historyClearAsk')}{step !== 'none' && ` ${t('historyClearKeeps')}`}</p>
            <div className="actions">
              <button className="cta" onClick={() => { forget(); setAsking(false); setOnly(undefined); setCleared(true) }}>{t('historyClearYes')}</button>
              <button className="outline" onClick={() => setAsking(false)}>{t('historyClearNo')}</button>
            </div>
          </div>
        ) : <button className="small" onClick={() => setAsking(true)}>{t('historyClear')}</button>)}
      </div>
      <OpenKnown alone />
    </div>
  )
}

export function Project({ go }: { go: Go }) {
  const { t } = useLanguage()
  const { list, favourites, posts, update } = useStore()
  const offers = allOffers(posts)
  const liked = offers.filter((o) => favourites.includes(o.id))
  const mine = offers.filter((o) => posts.some((post) => post.id === o.id))
  return (
    <Page title={t('myProject')} back={() => go('home')}>
      <p>{t('projectLead')}</p>
      <div className="profile">
        <h2>{t('profilePurchases')}</h2>
        <Purchases go={go} />
        <h2>{t('profileSaved')}</h2>
        <div className="panel">
          {list.map((entry, i) => (
            <div className="box line" key={i}>
              <span>{entry}</span>
              <button aria-label={`${t('remove')}: ${entry}`} onClick={() => update({ list: list.filter((_, j) => j !== i) })}>×</button>
            </div>
          ))}
          {!list.length && <span>{t('emptyList')}</span>}
          <div className="actions">
            <button className="cta" onClick={() => go('explore')}>{t('addMaterial')}</button>
            <button className="outline" onClick={() => go('agent')}>{t('agentTitle')}</button>
          </div>
        </div>
        <h2>{t('profileFavourites')}</h2>
        {liked.length ? <div className="gallery">{liked.map((o) => <OfferCard key={o.id} offer={o} go={go} />)}</div> : <p>{t('noFavourites')}</p>}
        <h2>{t('profilePosts')}</h2>
        {mine.length ? <div className="gallery">{mine.map((o) => <OfferCard key={o.id} offer={o} go={go} />)}</div> : <p>{t('noPosts')}</p>}
        <div className="actions"><button className="outline" onClick={() => go('post')}>{t('offerOffcut')}</button></div>
      </div>
    </Page>
  )
}
