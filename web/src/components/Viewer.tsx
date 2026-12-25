import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { closeOf, sampleOf, turnOf, type Offer } from '../data/offers'
import { TELL } from '../data/tell'
import { apart, COLUMNS, frameOf, FRAMES, moved, pinched, placeOf, ROWS, shownOf, STEP, thickOf, WHOLE, zoomed, type Point, type View } from '../data/view'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { Choice, sizeText, useMaterialName } from './Basics'

/** Held still for longer than this, in milliseconds, it does not glide when let go. */
const STILL = 80
/** The frames each key turns. Up and down do the same as right and left, as in any slider. */
const TURNS: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }
/** What each button or key brings it closer, and what a tap does. */
const CLOSER = 1.5
const TAPPED = 2
/** A finger that moves less than this part of the picture is a tap. */
const SHAKE = 0.015
/** How far each arrow moves the picture, in parts of what is seen. */
const PAN = 0.15
const PANS: Record<string, [number, number]> = { ArrowLeft: [PAN, 0], ArrowRight: [-PAN, 0], ArrowUp: [0, PAN], ArrowDown: [0, -PAN] }

/** What somebody already did in this visit. The hint of each thing is there only until then. */
const learned = new Set<TextKey>()
function useHint(key: TextKey) {
  const [shown, show] = useState(() => !learned.has(key))
  return [shown && key, () => { learned.add(key); show(false) }] as const
}

/** The material as somebody would hold it at the shop: the whole piece turns, and its texture can be seen from very near. */
export function Viewer({ offer, tag }: { offer: Offer; /** Written over the picture, where nothing else on the page says it. */ tag?: string }) {
  const { t } = useLanguage()
  const [way, setWay] = useState<'turn' | 'close'>('turn')
  const { material } = offer
  const { size, what } = shownOf(offer)
  const thick = thickOf(material)
  return (
    <figure className="viewer" id="material" tabIndex={-1}>
      <div className="frame">
        <Turn material={material} size={sizeText(size)} away={way !== 'turn'} />
        {way === 'close' && <Close material={material} />}
        {tag && <span className="tag">{tag}</span>}
      </div>
      <Choice label={t('viewWays')} value={way} onChange={setWay} options={[['turn', t('viewTurn')], ['close', t('viewClose')]]} />
      <figcaption>
        <b>{t(what)} · {thick ? t('viewSize', { size: sizeText(size), n: thick }) : sizeText(size)}</b>
        <small className="notice">{t('viewRender')}</small>
      </figcaption>
    </figure>
  )
}

/** Takes somebody to the material when it is further down, after what it costs. */
export function SeeMaterial() {
  const { t } = useLanguage()
  const there = () => { const place = document.getElementById('material')!; place.scrollIntoView(); place.focus({ preventScroll: true }) }
  return <button className="small see" onClick={there}>{t('viewOpen')}</button>
}

/** The whole piece, turned by hand. Until its frames arrive, and also if they never do, it is the photo. */
function Turn({ material, size, away }: { material: string; size: string; away: boolean }) {
  const { t } = useLanguage()
  const name = useMaterialName()(material)
  const [degrees, setDegrees] = useState(0)
  const [frames, setFrames] = useState<'later' | 'coming' | 'here' | 'lost'>('later')
  const [hint, done] = useHint('viewDrag')
  const stage = useRef<HTMLDivElement>(null)
  const glide = useRef(0)
  useEffect(() => () => cancelAnimationFrame(glide.current), [])
  // The frames are heavy, so nobody downloads them without having the picture in sight.
  useEffect(() => {
    const watch = new IntersectionObserver((seen) => {
      if (!seen.some(({ isIntersecting }) => isIntersecting)) return
      watch.disconnect()
      setFrames('coming')
    })
    watch.observe(stage.current!)
    return () => watch.disconnect()
  }, [])
  const here = frames === 'here'
  const frame = frameOf(degrees)
  const { column, row } = placeOf(frame)
  const turn = (to: (now: number) => number) => { cancelAnimationFrame(glide.current); setDegrees(to); done() }

  function drag(event: PointerEvent<HTMLDivElement>) {
    // Only the main button or a finger. The right button opens a menu and its release may never come.
    if (event.button !== 0 || !event.isPrimary) return
    const stage = event.currentTarget
    // From one side to the other is a whole turn, on a phone and on a big screen.
    const each = 360 / stage.clientWidth
    let [x, speed, last] = [event.clientX, 0, event.timeStamp]
    cancelAnimationFrame(glide.current)
    stage.setPointerCapture(event.pointerId)
    const stop = () => { stage.onpointermove = stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = null }
    stage.onpointermove = (e) => {
      // The release was missed: it must not go on turning under a mouse that only passes by.
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) return stop()
      speed = (e.clientX - x) * each; x = e.clientX; last = e.timeStamp
      if (speed) turn((now) => now + speed)
    }
    // The page took the gesture to scroll, or the pointer went elsewhere: it stays where it is.
    stage.onpointercancel = stage.onlostpointercapture = stop
    stage.onpointerup = (e) => {
      stop()
      // It keeps turning a little, unless it was held still or the person asked for less motion.
      if (e.timeStamp - last > STILL || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const next = () => {
        speed *= 0.93
        if (Math.abs(speed) < 0.5) return
        setDegrees((now) => now + speed)
        glide.current = requestAnimationFrame(next)
      }
      next()
    }
  }
  function key(e: KeyboardEvent) {
    // With another key they are of the browser: Alt and left goes back a page.
    if (e.altKey || e.ctrlKey || e.metaKey || (e.key !== 'Home' && !TURNS[e.key])) return
    e.preventDefault()
    turn(e.key === 'Home' ? () => 0 : (now) => now + TURNS[e.key]! * STEP)
  }

  return (
    <div className="way" hidden={away}>
      <div
        className="stage turns" ref={stage}
        {...(here && {
          role: 'slider', tabIndex: 0, 'aria-orientation': 'horizontal', 'aria-label': t('viewTurnLabel', { name, size }),
          'aria-valuemin': 0, 'aria-valuemax': (FRAMES - 1) * STEP, 'aria-valuenow': frame * STEP, 'aria-valuetext': t('viewTurned', { n: frame * STEP }),
          onPointerDown: drag, onKeyDown: key,
        })}
      >
        <img src={sampleOf(material)} alt={here ? '' : name} width={960} height={640} />
        {(frames === 'coming' || here) && (
          <img
            className={`frames ${here ? 'here' : ''}`} src={turnOf(material)} alt=""
            style={{ width: `${COLUMNS * 100}%`, height: `${ROWS * 100}%`, transform: `translate(${(-column * 100) / COLUMNS}%, ${(-row * 100) / ROWS}%)` }}
            // Decoded before it is shown, so the first turn does not stop halfway.
            onLoad={(e) => void e.currentTarget.decode().then(() => setFrames('here'), () => setFrames('lost'))} onError={() => setFrames('lost')}
          />
        )}
      </div>
      {frames === 'coming' && <span className="hint coming">{t('loading')}</span>}
      {frames === 'lost' && <span className="hint" role="status">{t('viewStill')}</span>}
      {here && (
        <>
          {hint && <span className="hint" aria-hidden="true">{t(hint)}</span>}
          <button className="nudge" aria-label={t('turnLeft')} onClick={() => turn((now) => now - STEP)}>←</button>
          <button className="nudge" aria-label={t('turnRight')} onClick={() => turn((now) => now + STEP)}>→</button>
        </>
      )}
    </div>
  )
}

/** Where the pointer is, counted from the centre of the picture. */
function placeIn(box: HTMLElement, { clientX, clientY }: Pick<MouseEvent, 'clientX' | 'clientY'>): Point {
  const { left, top, width, height } = box.getBoundingClientRect()
  return { x: (clientX - left) / width - 0.5, y: (clientY - top) / height - 0.5 }
}

/** The texture and the edge from very near. It can be brought closer, and then moved around. */
function Close({ material }: { material: string }) {
  const { t, pick, english } = useLanguage()
  const name = useMaterialName()(material)
  const [view, setView] = useState(WHOLE)
  // Buttons, keys and a tap ease to their place. A finger is followed at once.
  const [eases, ease] = useState(false)
  const [lost, lose] = useState(false)
  const [tapHint, tapped] = useHint('viewTap')
  const [moveHint, walked] = useHint('viewMove')
  const stage = useRef<HTMLDivElement>(null)
  const latest = useRef(view)
  latest.current = view
  /** Where each finger is, and where the first one landed while it may still be a tap. */
  const fingers = useRef(new Map<number, Point>())
  const landed = useRef<Point>(undefined)
  const near = view.scale > 1
  const hint = near ? moveHint : tapHint
  const { face, edge } = TELL[material] ?? {}
  const eased = (to: (now: View) => View) => { ease(true); setView(to) }
  const by = (times: number) => { eased((now) => zoomed(now, now.scale * times)); if (times > 1) tapped() }

  // React listens to the wheel without being able to stop the page, so this one is added by hand.
  useEffect(() => {
    const box = stage.current!
    const wheel = (e: WheelEvent) => {
      // Whoever only scrolls past goes on. It zooms once the picture has the focus.
      if (document.activeElement !== box) return
      const next = zoomed(latest.current, latest.current.scale * Math.exp(-e.deltaY / 500), placeIn(box, e))
      if (next.scale === latest.current.scale) return
      e.preventDefault()
      latest.current = next
      ease(false)
      setView(next)
    }
    box.addEventListener('wheel', wheel, { passive: false })
    return () => box.removeEventListener('wheel', wheel)
  }, [])

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const at = placeIn(e.currentTarget, e)
    landed.current = fingers.current.size ? undefined : at
    fingers.current.set(e.pointerId, at)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const was = fingers.current.get(e.pointerId)
    if (!was) return
    // The release was missed, as when it happens over a menu.
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) return away(e)
    const now = placeIn(e.currentTarget, e)
    if (landed.current && apart(landed.current, now) < SHAKE) return
    landed.current = undefined
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1]
    fingers.current.set(e.pointerId, now)
    ease(false)
    setView((view) => (other ? pinched(view, was, now, other) : moved(view, now.x - was.x, now.y - was.y)))
    if (other) tapped()
    else if (near) walked()
  }
  function away({ pointerId }: Pick<PointerEvent, 'pointerId'>) { fingers.current.delete(pointerId); landed.current = undefined }
  function up(e: PointerEvent<HTMLDivElement>) {
    const at = landed.current
    away(e)
    if (!at) return
    eased((now) => (now.scale > 1 ? WHOLE : zoomed(now, TAPPED, at)))
    tapped()
  }
  function key(e: KeyboardEvent) {
    // With another key they are of the browser: Ctrl and plus makes the whole page bigger.
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const pan = PANS[e.key]
    if (e.key === '+' || e.key === '=') by(CLOSER)
    else if (e.key === '-') by(1 / CLOSER)
    else if (e.key === 'Home') eased(() => WHOLE)
    else if (pan && near) { eased((now) => moved(now, ...pan)); walked() }
    else return
    e.preventDefault()
  }

  return (
    <div className="way">
      <div
        className={`stage near ${near ? 'moves' : ''}`} ref={stage} role="group" tabIndex={0} aria-label={t('viewCloseLabel', { name })}
        // While the close picture arrives, the photo is under it.
        style={{ backgroundImage: `url(${sampleOf(material)})` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={away} onLostPointerCapture={away} onKeyDown={key}
      >
        <img
          className={eases ? 'eases' : ''} src={lost ? sampleOf(material) : closeOf(material)} width={1440} height={960} onError={() => lose(true)}
          alt={face && edge ? `${name}. ${pick(face)} ${pick(edge)}` : name}
          style={{ transform: `translate(${view.x * 100}%, ${view.y * 100}%) scale(${view.scale})` }}
        />
      </div>
      {hint && <span className="hint" aria-hidden="true">{t(hint)}</span>}
      <button className="nudge" aria-label={t('viewOut')} aria-disabled={!near} onClick={() => by(1 / CLOSER)}>−</button>
      <button className="nudge" aria-label={t('viewIn')} aria-disabled={view.scale === zoomed(view, Infinity).scale} onClick={() => by(CLOSER)}>+</button>
      <span className="unseen" role="status">{near && t('viewTimes', { n: view.scale.toFixed(1).replace('.', english ? '.' : ',') })}</span>
    </div>
  )
}

/** How to know that it is this material and not the one people mix it up with. */
export function Tell({ material }: { material: string }) {
  const { t, pick } = useLanguage()
  const told = TELL[material]
  if (!told) return null
  return (
    <div className="tell" data-testid="tell">
      <h2>{t('tellTitle')}</h2>
      <dl>
        {([['tellFace', told.face], ['tellEdge', told.edge], ['tellOther', told.other]] as const).map(([label, text]) => (
          <div key={label}><dt>{t(label)}</dt><dd>{pick(text)}</dd></div>
        ))}
      </dl>
    </div>
  )
}
