import { useEffect, useRef, useState } from 'react'
import { onMove } from './address'
import { useLanguage } from './i18n'
import { Agent } from './screens/Agent'
import { Bulk } from './screens/Bulk'
import { Cut } from './screens/Cut'
import { Explore } from './screens/Explore'
import { Glossary } from './screens/Glossary'
import { Home } from './screens/Home'
import { Inspire } from './screens/Inspire'
import { LastSpot } from './screens/LastSpot'
import { MyPurchase } from './screens/MyPurchase'
import { OfferDetail } from './screens/OfferDetail'
import { Post } from './screens/Post'
import { Project } from './screens/Project'
import { SheetDetail } from './screens/SheetDetail'
import { ShopDetail } from './screens/ShopDetail'
import { WhatIf } from './screens/WhatIf'
import { network, simulated } from './stellar/network'
import { useStore } from './store'
import { useVisit } from './visit'

export type Screen = 'home' | 'cut' | 'bulk' | 'explore' | 'inspire' | 'last-spot' | 'purchase' | 'project' | 'post' | 'what-if' | 'agent' | 'glossary' | `cut/${string}` | `inspire/${string}` | `offer/${string}` | `shop/${string}` | `sheet/${string}` | `order/${string}`
export type Go = (screen: Screen) => void

const CODE = 'https://github.com/jfacundoayala/nestra'
const read = () => (location.hash.slice(2) || 'home') as Screen

/** The screen lives in the address, so the back button and shared links work. */
function useScreen(): [Screen, Go] {
  const [screen, setScreen] = useState(read)
  useEffect(() => onMove(() => { setScreen(read()); scrollTo(0, 0) }), [])
  return [screen, (next) => { location.hash = `/${next}` }]
}

function Current({ screen, go }: { screen: Screen; go: Go }) {
  if (screen.startsWith('offer/')) return <OfferDetail id={screen.slice(6)} go={go} />
  if (screen.startsWith('shop/')) return <ShopDetail id={screen.slice(5)} go={go} />
  if (screen.startsWith('sheet/')) return <SheetDetail id={screen.slice(6)} go={go} />
  if (screen.startsWith('cut/')) return <Cut from={screen.slice(4)} go={go} />
  if (screen.startsWith('inspire/')) return <Inspire from={screen.slice(8)} go={go} />
  if (screen.startsWith('order/')) return <Agent order={screen.slice(6)} go={go} />
  switch (screen) {
    case 'cut': return <Cut go={go} />
    case 'bulk': return <Bulk go={go} />
    case 'explore': return <Explore go={go} />
    case 'inspire': return <Inspire go={go} />
    case 'last-spot': return <LastSpot go={go} />
    case 'purchase': return <MyPurchase go={go} />
    case 'project': return <Project go={go} />
    case 'post': return <Post go={go} />
    case 'what-if': return <WhatIf go={go} />
    case 'agent': return <Agent go={go} />
    case 'glossary': return <Glossary go={go} />
    default: return <Home go={go} />
  }
}

export function App() {
  const { t, english, switchLanguage } = useLanguage()
  const { restart } = useStore()
  const { real, busy } = useVisit()
  const [screen, go] = useScreen()
  const shown = useRef(screen)
  useEffect(() => {
    const heading = document.querySelector<HTMLElement>('main h1')
    document.title = screen === 'home' || !heading ? t('siteTitle') : `${heading.textContent} · NESTRA`
    if (shown.current === screen || !heading) return
    // Whoever uses a keyboard or a screen reader starts at the new screen, not where the old one was.
    shown.current = screen
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }, [screen, english])
  const menu: [Screen, string, string][] = [['home', t('home'), 'icon'], ['cut', 'Cut', 'cut'], ['bulk', 'Bulk', 'bulk'], ['explore', 'Explore', 'explore'], ['inspire', 'Inspire', 'inspire']]
  return (
    <>
      <header>
        <button className="brand" onClick={() => go('home')}><span className="mark" />NESTRA</button>
        <nav>
          {menu.map(([to, label, icon]) => (
            <button key={to} className={screen.split('/')[0] === to ? 'active' : ''} aria-current={screen.split('/')[0] === to ? 'page' : undefined} onClick={() => go(to)}><img src={`/${icon}.svg`} width="22" height="22" alt="" />{label}</button>
          ))}
        </nav>
        <div className="actions">
          <button className="small" lang={english ? 'es' : 'en'} aria-label={t('otherLanguageLabel')} onClick={switchLanguage}>{t('otherLanguage')}</button>
          <button className="small" aria-current={screen === 'project' ? 'page' : undefined} onClick={() => go('project')}>{t('myProject')}</button>
        </div>
      </header>
      <main key={screen}><Current screen={screen} go={go} /></main>
      <footer>
        <span>{t(real ? 'testnetDemo' : 'localDemo')}{simulated && <> · <a href={`/${location.hash}`}>{t('backToNetwork')}</a></>}</span>
        <span className="actions">
          <a href="#/glossary">{t('glossary')}</a>
          <a href={`/video/nestra-demo-${english ? 'en' : 'es'}.mp4`} target="_blank" rel="noreferrer">{t('video')} ↗</a>
          <a href={CODE} target="_blank" rel="noreferrer">{t('code')} ↗</a>
          {network?.explorer && <a href={`${network.explorer}/contract/${network.nestra}`} target="_blank" rel="noreferrer">{t('seeRules')} ↗</a>}
          <button disabled={busy} onClick={() => { if (confirm(t('restartAsk'))) { restart(); go('home') } }}>{t('restart')}</button>
        </span>
      </footer>
    </>
  )
}
