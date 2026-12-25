import { Suspense, useEffect, useRef, useState, type RefObject } from 'react'
import { move, onMove } from './address'
import { here, useLanguage } from './i18n'
import { late, warm } from './late'
import { Home } from './screens/Home'
import { network, simulated } from './stellar/network'
import { useStore } from './store'
import { useVisit } from './visit'

// Only the home comes with the page. The rest of the screens weigh more than it does.
const Agent = late(() => import('./screens/Agent').then((file) => file.Agent))
const Bulk = late(() => import('./screens/Bulk').then((file) => file.Bulk))
const Compare = late(() => import('./screens/Compare').then((file) => file.Compare))
const Cut = late(() => import('./screens/Cut').then((file) => file.Cut))
const Explore = late(() => import('./screens/Explore').then((file) => file.Explore))
const Happened = late(() => import('./screens/Happened').then((file) => file.Happened))
const Glossary = late(() => import('./screens/Glossary').then((file) => file.Glossary))
const Inspire = late(() => import('./screens/Inspire').then((file) => file.Inspire))
const LastSpot = late(() => import('./screens/LastSpot').then((file) => file.LastSpot))
const MyPurchase = late(() => import('./screens/MyPurchase').then((file) => file.MyPurchase))
const OfferDetail = late(() => import('./screens/OfferDetail').then((file) => file.OfferDetail))
const Post = late(() => import('./screens/Post').then((file) => file.Post))
const Project = late(() => import('./screens/Project').then((file) => file.Project))
const Seller = late(() => import('./screens/Seller').then((file) => file.Seller))
const SheetDetail = late(() => import('./screens/SheetDetail').then((file) => file.SheetDetail))
const ShopDetail = late(() => import('./screens/ShopDetail').then((file) => file.ShopDetail))
const WhatIf = late(() => import('./screens/WhatIf').then((file) => file.WhatIf))

export type Screen = 'home' | 'cut' | 'bulk' | 'explore' | 'inspire' | 'last-spot' | 'purchase' | 'seller' | 'project' | 'post' | 'what-if' | 'agent' | 'glossary' | 'compare' | `cut/${string}` | `inspire/${string}` | `offer/${string}` | `shop/${string}` | `sheet/${string}` | `order/${string}` | 'happened' | `happened/${string}`
export type Go = (screen: Screen) => void

const CODE = 'https://github.com/jfacundoayala/nestra'
const read = () => (location.hash.slice(2) || 'home') as Screen

/** The screen lives in the address, so the back button and shared links work. */
function useScreen(): [Screen, Go] {
  const [screen, setScreen] = useState(read)
  useEffect(() => onMove(() => { setScreen(read()); scrollTo(0, 0) }), [])
  return [screen, move]
}

function Current({ screen, go }: { screen: Screen; go: Go }) {
  if (screen.startsWith('offer/')) return <OfferDetail id={screen.slice(6)} go={go} />
  if (screen.startsWith('shop/')) return <ShopDetail id={screen.slice(5)} go={go} />
  if (screen.startsWith('sheet/')) return <SheetDetail id={screen.slice(6)} go={go} />
  if (screen.startsWith('cut/')) return <Cut from={screen.slice(4)} go={go} />
  if (screen.startsWith('inspire/')) return <Inspire from={screen.slice(8)} go={go} />
  if (screen.startsWith('order/')) return <Agent order={screen.slice(6)} go={go} />
  if (screen.startsWith('happened/')) return <Happened which={screen.slice(9)} go={go} />
  switch (screen) {
    case 'cut': return <Cut go={go} />
    case 'bulk': return <Bulk go={go} />
    case 'explore': return <Explore go={go} />
    case 'inspire': return <Inspire go={go} />
    case 'last-spot': return <LastSpot go={go} />
    case 'purchase': return <MyPurchase go={go} />
    case 'seller': return <Seller go={go} />
    case 'project': return <Project go={go} />
    case 'post': return <Post go={go} />
    case 'what-if': return <WhatIf go={go} />
    case 'agent': return <Agent go={go} />
    case 'glossary': return <Glossary go={go} />
    case 'compare': return <Compare go={go} />
    case 'happened': return <Happened go={go} />
    default: return <Home go={go} />
  }
}

/** It is drawn with the screen, so it acts when the screen is there. One that arrives late is there later. */
function Arrived({ screen, shown }: { screen: Screen; shown: RefObject<Screen> }) {
  const { t, english } = useLanguage()
  useEffect(() => {
    const heading = document.querySelector<HTMLElement>('main h1')
    document.title = screen === 'home' || !heading ? t('siteTitle') : `${heading.textContent} · NESTRA`
    if (shown.current === screen || !heading) return
    // Whoever uses a keyboard or a screen reader starts at the new screen, not where the old one was.
    shown.current = screen
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }, [screen, english])
  return null
}

export function App() {
  const { t, english, switchLanguage } = useLanguage()
  const { restart } = useStore()
  const { real, busy } = useVisit()
  const [screen, go] = useScreen()
  const shown = useRef(screen)
  useEffect(() => { 'requestIdleCallback' in globalThis ? requestIdleCallback(warm) : setTimeout(warm, 1500) }, [])
  // The four sections keep their names in both languages. In Spanish each one also says what it is, without changing its name.
  const menu: [Screen, string, string, string?][] = [['home', t('home'), 'icon'], ['cut', 'Cut', 'cut', t('cutMeans')], ['bulk', 'Bulk', 'bulk', t('bulkMeans')], ['explore', 'Explore', 'explore', t('exploreMeans')], ['inspire', 'Inspire', 'inspire', t('inspireMeans')]]
  return (
    <>
      <header>
        <button className="brand" onClick={() => go('home')}><span className="mark" />NESTRA</button>
        <nav>
          {menu.map(([to, label, icon, means]) => (
            <button key={to} className={screen.split('/')[0] === to ? 'active' : ''} aria-current={screen.split('/')[0] === to ? 'page' : undefined} title={english ? undefined : means} onClick={() => go(to)}><img src={`/${icon}.svg`} width="22" height="22" alt="" />{label}</button>
          ))}
        </nav>
        <div className="actions">
          <button className="small" lang={english ? 'es' : 'en'} aria-label={t('otherLanguageLabel')} onClick={switchLanguage}>{t('otherLanguage')}</button>
          <button className="small" aria-current={screen === 'project' ? 'page' : undefined} onClick={() => go('project')}>{t('myProject')}</button>
        </div>
      </header>
      <main key={screen}>
        <Suspense fallback={<p className="wait" role="status">{t('loading')}</p>}><Current screen={screen} go={go} /><Arrived screen={screen} shown={shown} /></Suspense>
      </main>
      <footer>
        <span>{t(real ? 'testnetDemo' : 'localDemo')}{simulated && <> · <a href={here(location.hash)}>{t('backToNetwork')}</a></>}</span>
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
