import { useState } from 'react'
import type { Go, Screen } from '../App'
import { Shops } from '../components/Rows'
import { Savings } from '../components/Savings'
import { Gains } from '../components/Gains'
import { Problem } from '../components/Problem'
import { RealCase } from '../components/RealCase'
import { SEARCH, StackArt } from '../components/StackArt'
import { LESS_THAN_WHOLE } from '../data/gain'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { useStore } from '../store'
import { useVisit } from '../visit'

const TILES: [Screen, TextKey, TextKey][] = [['cut', 'cutName', 'cutTile'], ['bulk', 'bulkName', 'bulkTile'], ['explore', 'exploreName', 'exploreTile'], ['inspire', 'inspireName', 'inspireTile']]

/** What they are looking for. Explore opens with it already searched. */
function Seek({ go }: { go: Go }) {
  const { t } = useLanguage()
  const [words, write] = useState('')
  return (
    <div className="seek">
      <h2 id="seek">{t('seekTitle')}</h2>
      <form role="search" onSubmit={(event) => {
        event.preventDefault()
        try { sessionStorage.setItem(SEARCH, words.trim()) } catch { /* then Explore opens without the search */ }
        go('explore')
      }}>
        <input type="search" aria-labelledby="seek" placeholder={t('seekHint')} value={words} onChange={(event) => write(event.target.value)} />
        <button aria-label={t('seekGo')}>→</button>
      </form>
    </div>
  )
}

/** That no wallet is needed. The last spot offers it only before a purchase is ready, and My project always does. */
function Touch() {
  const { t } = useLanguage()
  const { real, account, fingerprint } = useVisit()
  const { visit } = useStore()
  if (!real || account || !fingerprint) return null
  return <p className="touch"><a href={visit?.id === undefined ? '#/last-spot' : '#/project'}>{t('homeTouch')}</a></p>
}

export function Home({ go }: { go: Go }) {
  const { t } = useLanguage()
  return (
    <>
      <div className="hero">
        <div>
          <h1><span>{t('title')} </span><span>{t('titleEnd')} </span><em>{t('lessWaste')}</em></h1>
          <p>{t('lead')}</p>
          <p className="saves-line">{t('leadSaves', { percent: LESS_THAN_WHOLE.percent })}</p>
          <div className="actions">
            <button className="cta" onClick={() => go('last-spot')}>{t('enterAsEmily')}</button>
            <button className="outline" onClick={() => go('explore')}>{t('seeOpen')}</button>
          </div>
          <small className="notice">{t('playEmily')}</small>
          <Touch />
        </div>
        <StackArt go={go} />
        <Seek go={go} />
        {/* The example comes before anything else. On a phone it goes right under the buttons, above the picture. */}
        <Problem />
      </div>
      {/* The real purchase comes second, so the reason for the six gains is a person and not a list. */}
      <RealCase />
      <Gains go={go} />
      <section className="services">
        {TILES.map(([to, name, text]) => (
          <button key={to} className={`tile ${to}`} onClick={() => go(to)}>
            <span className="line"><img src={`/${to}.svg`} width="72" height="72" alt="" /><i aria-hidden="true">→</i></span>
            <b>{t(name)}</b>
            <span>{t(text)}</span>
          </button>
        ))}
      </section>
      <Savings go={go} />
      <Shops go={go} short />
      <p className="motto">{t('motto')}</p>
    </>
  )
}
