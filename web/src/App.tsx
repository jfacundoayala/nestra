import { Suspense, useEffect, useRef, useState, type RefObject } from 'react'
import { move, onMove } from './address'
import { useLanguage } from './i18n'
import { late, warm } from './late'
import { Home } from './screens/Home'
import { network, realToo } from './stellar/network'
import { remembers, useStore } from './store'
import { useVisit } from './visit'

// Only the home comes with the page. The rest of the screens weigh more than it does.
// They arrive one by one in this order, so the one the main button of the home opens comes first.
const LastSpot = late(() => import('./screens/LastSpot').then((file) => file.LastSpot))
const Agent = late(() => import('./screens/Agent').then((file) => file.Agent))
const Bulk = late(() => import('./screens/Bulk').then((file) => file.Bulk))
const Compare = late(() => import('./screens/Compare').then((file) => file.Compare))
const Cut = late(() => import('./screens/Cut').then((file) => file.Cut))
const Explore = late(() => import('./screens/Explore').then((file) => file.Explore))
const Happened = late(() => import('./screens/Happened').then((file) => file.Happened))
const Glossary = late(() => import('./screens/Glossary').then((file) => file.Glossary))
const Inspire = late(() => import('./screens/Inspire').then((file) => file.Inspire))
const Join = late(() => import('./screens/Join').then((file) => file.Join))
const Judge = late(() => import('./screens/Judge').then((file) => file.Judge))
const MyPurchase = late(() => import('./screens/MyPurchase').then((file) => file.MyPurchase))
const OfferDetail = late(() => import('./screens/OfferDetail').then((file) => file.OfferDetail))
const Post = late(() => import('./screens/Post').then((file) => file.Post))
const Project = late(() => import('./screens/Project').then((file) => file.Project))
const Seller = late(() => import('./screens/Seller').then((file) => file.Seller))
const SheetDetail = late(() => import('./screens/SheetDetail').then((file) => file.SheetDetail))
const ShopDetail = late(() => import('./screens/ShopDetail').then((file) => file.ShopDetail))
const WhatIf = late(() => import('./screens/WhatIf').then((file) => file.WhatIf))

export type Screen = 'home' | 'cut' | 'bulk' | 'explore' | 'inspire' | 'last-spot' | 'purchase' | 'seller' | 'project' | 'post' | 'what-if' | 'judge' | 'agent' | 'glossary' | 'compare' | `bulk/${string}` | `cut/${string}` | `inspire/${string}` | 'explore/shops' | `offer/${string}` | `shop/${string}` | `sheet/${string}` | `order/${string}` | `join/${string}` | 'happened' | `happened/${string}`
export type Go = (screen: Screen) => void

const CODE = 'https://github.com/jfacundoayala/nestra'
const read = () => (location.hash.slice(2) || 'home') as Screen

/** Where a screen starts when it is not at its top: the button of the home that names the shops leads to them. */
const startOf = () => {
  const start = document.querySelector<HTMLElement>('main [data-start]')
  return start?.dataset.start === read() ? start : undefined
}

/** The screen lives in the address, so the back button and shared links work. */
function useScreen(): [Screen, Go] {
  const [screen, setScreen] = useState(read)
  useEffect(() => {
    const stop = onMove(() => { setScreen(read()); scrollTo(0, 0); startOf()?.scrollIntoView() })
    setScreen(read()) // the address may have changed before anybody was listening
    return stop
  }, [])
  return [screen, move]
}

function Current({ screen, go }: { screen: Screen; go: Go }) {
  const { t } = useLanguage()
  if (screen.startsWith('offer/')) return <OfferDetail id={screen.slice(6)} go={go} />
  if (screen.startsWith('shop/')) return <ShopDetail id={screen.slice(5)} go={go} />
  if (screen.startsWith('sheet/')) return <SheetDetail id={screen.slice(6)} go={go} />
  if (screen.startsWith('bulk/')) return <Bulk which={screen.slice(5)} go={go} />
  if (screen.startsWith('cut/')) return <Cut from={screen.slice(4)} go={go} />
  if (screen.startsWith('join/')) return <Join from={screen.slice(5)} go={go} />
  if (screen.startsWith('inspire/')) return <Inspire key={screen} from={screen.slice(8)} go={go} />
  if (screen.startsWith('order/')) return <Agent order={screen.slice(6)} go={go} />
  if (screen.startsWith('happened/')) return <Happened which={screen.slice(9)} go={go} />
  switch (screen) {
    case 'cut': return <Cut go={go} />
    case 'bulk': return <Bulk go={go} />
    case 'explore':
    case 'explore/shops': return <Explore go={go} />
    case 'inspire': return <Inspire go={go} />
    case 'last-spot': return <LastSpot go={go} />
    case 'purchase': return <MyPurchase go={go} />
    case 'seller': return <Seller go={go} />
    case 'project': return <Project go={go} />
    case 'post': return <Post go={go} />
    case 'what-if': return <WhatIf go={go} />
    case 'judge': return <Judge go={go} />
    case 'agent': return <Agent go={go} />
    case 'glossary': return <Glossary go={go} />
    case 'compare': return <Compare go={go} />
    case 'happened': return <Happened go={go} />
    case 'home': return <Home go={go} />
    default: return <><p className="box lost" role="status">{t('noSuchPage')}</p><Home go={go} /></>
  }
}

/** It is drawn with the screen, so it acts when the screen is there. One that arrives late is there later. */
function Arrived({ screen, shown }: { screen: Screen; shown: RefObject<Screen> }) {
  const { t } = useLanguage()
  // Each time, because the title of a screen changes with the purchase. An address nobody knows shows the home.
  useEffect(() => {
    const heading = document.querySelector('main article h1')
    document.title = heading ? `${heading.textContent} · NESTRA` : t('siteTitle')
  })
  useEffect(() => {
    const heading = document.querySelector<HTMLElement>('main h1')
    if (shown.current === screen || !heading) return
    // Whoever uses a keyboard or a screen reader starts at the new screen, not where the old one was.
    shown.current = screen
    const start = startOf()
    const first = start ?? heading
    first.tabIndex = -1
    first.focus({ preventScroll: true })
    start?.scrollIntoView()
  }, [screen])
  return null
}

const TOLD = 'nestra-demo-told'
/** A browser that keeps nothing says it once per visit. */
const wasTold = () => { try { return localStorage.getItem(TOLD) === '1' } catch { return false } }
const rememberTold = () => { try { localStorage.setItem(TOLD, '1') } catch { /* nothing to keep it in */ } }

export function App() {
  const { t, english, link, switchLanguage } = useLanguage()
  const { restart } = useStore()
  const { real, busy, account } = useVisit()
  const [screen, go] = useScreen()
  const [rpcSlow, setRpcSlow] = useState(false)
  const [pending, setPending] = useState<{ hash: string }>()
  const [copied, setCopied] = useState(false)
  const kept = remembers()
  const shown = useRef(screen)
  // Said once, on the first screen of the first visit. After that the foot of every page says it.
  const first = useRef(screen)
  const [told, setTold] = useState(wasTold)
  useEffect(() => { if (!network && screen !== first.current) { setTold(true); rememberTold() } }, [screen])
  useEffect(() => { 'requestIdleCallback' in globalThis ? requestIdleCallback(warm) : setTimeout(warm, 1500) }, [])
  useEffect(() => {
    if (!network) return
    let live = true
    const slow = setTimeout(() => { if (live) setRpcSlow(true) }, 10_000)
    void fetch(network.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getHealth' }), signal: AbortSignal.timeout(15_000) })
      .then((answer) => { if (!answer.ok) throw new Error('rpc') })
      .then(() => { if (live) { clearTimeout(slow); setRpcSlow(false) } }, () => { if (live) setRpcSlow(true) })
    const look = () => void import('./stellar/pending').then(({ keptPending }) => { if (live) setPending(keptPending()) })
    look()
    const again = setInterval(look, 2000)
    return () => { live = false; clearTimeout(slow); clearInterval(again) }
  }, [])
  // The four sections keep their names in both languages. In Spanish each one also says what it is, without changing its name.
  const menu: [Screen, string, string, string?][] = [['home', t('home'), 'icon'], ['cut', 'Cut', 'cut', t('cutMeans')], ['bulk', 'Bulk', 'bulk', t('bulkMeans')], ['explore', 'Explore', 'explore', t('exploreMeans')], ['inspire', 'Inspire', 'inspire', t('inspireMeans')]]
  return (
    <>
      <header>
        {/* The address says which screen this is, so the link moves the focus and leaves the address alone. */}
        <a className="skip" href={location.hash || '#/'} onClick={(event) => { event.preventDefault(); document.querySelector('main')?.focus() }}>{t('skip')}</a>
        <button className="brand" onClick={() => go('home')}><span className="mark" />NESTRA</button>
        <nav>
          {menu.map(([to, label, icon, means]) => (
            <button key={to} className={screen.split('/')[0] === to ? 'active' : ''} aria-current={screen.split('/')[0] === to ? 'page' : undefined} title={english ? undefined : means} onClick={() => go(to)}><img src={`/${icon}.svg`} width="32" height="32" alt="" />{label}</button>
          ))}
        </nav>
        <div className="actions">
          {account && network?.explorer && (
            <a className="small account" data-testid="account-badge" href={`${network.explorer}/contract/${account}`} target="_blank" rel="noreferrer">
              {t('stellarAccount', { short: `${account.slice(0, 1)}…${account.slice(-4)}` })}
            </a>
          )}
          <button className="small" lang={english ? 'es' : 'en'} aria-label={t('otherLanguageLabel')} onClick={switchLanguage}>{t('otherLanguage')}</button>
          <button className="small" aria-current={screen === 'project' ? 'page' : undefined} onClick={() => go('project')}>{t('myProject')}</button>
        </div>
      </header>
      <main key={screen} tabIndex={-1}>
        {!network && !told && screen === first.current && (
          <p className="pretend" role="note" data-testid="pretend">
            <span>{t('demoOnce')}</span>
            {realToo && <a href={link(location.hash, false)}>{t('backToNetwork')}</a>}
          </p>
        )}
        {/* On the network it is one quiet line at the top of the first page, the last spot and the judge run. */}
        {network && (screen === 'home' || screen === 'last-spot' || screen === 'judge') && <p className="pretend" role="note" data-testid="on-testnet"><span>{t('testnetDemo')}</span></p>}
        {!kept && <p className="pretend" role="status" data-testid="no-store"><span>{t('noStore')}</span></p>}
        {rpcSlow && network && (
          <p className="pretend" role="status" data-testid="rpc-slow">
            <span>{t('rpcSlow')}</span>
            {!realToo && <a href={link(location.hash, true)}>{t('rpcSlowSee')}</a>}
          </p>
        )}
        {pending && network && (
          <p className="pretend" role="status" data-testid="pending-tx">
            <span>{t('pendingUnsure')}</span>
            <button className="small" onClick={() => { void navigator.clipboard.writeText(pending.hash).then(() => setCopied(true)) }}>{t(copied ? 'copiedHash' : 'copyHash')}</button>
            {network.explorer && <a href={`${network.explorer}/tx/${pending.hash}`} target="_blank" rel="noreferrer">{t('storySeeTx')} ↗</a>}
          </p>
        )}
        <Suspense fallback={<p className="wait" role="status">{t('loading')}</p>}><Current screen={screen} go={go} /><Arrived screen={screen} shown={shown} /></Suspense>
      </main>
      <footer>
        <span>{t(real ? 'testnetDemo' : 'localDemo')}</span>
        <span className="actions">
          <a href="#/glossary">{t('glossary')}</a>
          <a href="#/judge">{t('judgeLink')}</a>
          <a href={`/video/nestra-demo-${english ? 'en' : 'es'}.mp4`} target="_blank" rel="noreferrer">{t('video')} ↗</a>
          <a href={CODE} target="_blank" rel="noreferrer">{t('code')} ↗</a>
          {/* Always here, because the note above is told only once. */}
          {!network && realToo && <a href={link(location.hash, false)}>{t('backToNetwork')}</a>}
          {network?.explorer && <a href={`${network.explorer}/contract/${network.nestra}`} target="_blank" rel="noreferrer">{t('seeRules')} ↗</a>}
          <button disabled={busy} title={t('restartHelp')} onClick={() => { if (confirm(t('restartAsk'))) { restart(); go('home') } }}>{t('restart')}</button>
        </span>
      </footer>
    </>
  )
}
