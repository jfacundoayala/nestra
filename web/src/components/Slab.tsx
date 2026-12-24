import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { drawn, home, START, STEP, turned, type Slab as Piece } from '../data/slab'
import { useLanguage } from '../i18n'
import { sizeText, useMaterialName } from './Basics'

/** Degrees for each pixel dragged. */
const PER_PIXEL = 0.8
/** Held still for longer than this, in milliseconds, it does not glide when let go. */
const STILL = 80
/** What each key turns. Up and down do the same as right and left, as in any slider. */
const KEYS: Record<string, number> = { ArrowLeft: -STEP, ArrowDown: -STEP, ArrowRight: STEP, ArrowUp: STEP }

/** A drawing of the sheet that the person can turn. Only CSS: six faces of a box. */
export function Slab({ slab }: { slab: Piece }) {
  const { t } = useLanguage()
  const name = useMaterialName()(slab.material)
  const [turn, setTurn] = useState(START)
  // Buttons and keys ease to their place. A finger is followed at once.
  const [eases, ease] = useState(false)
  const glide = useRef(0)
  useEffect(() => () => cancelAnimationFrame(glide.current), [])
  const { w, h, d, bigger } = drawn(slab)
  const size = slab.mm === undefined ? sizeText(slab) : t('slabSize', { size: sizeText(slab), n: slab.mm })
  const eased = (to: (now: number) => number) => { cancelAnimationFrame(glide.current); ease(true); setTurn(to) }
  const by = (degrees: number) => eased((now) => now + degrees)

  function drag(event: PointerEvent<HTMLDivElement>) {
    // Only the main button or a finger. The right button opens a menu and its release may never come.
    if (event.button !== 0) return
    const stage = event.currentTarget
    let [x, speed, moved] = [event.clientX, 0, event.timeStamp]
    cancelAnimationFrame(glide.current)
    ease(false)
    stage.setPointerCapture(event.pointerId)
    const stop = () => { stage.onpointermove = stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = null }
    stage.onpointermove = (e) => {
      // The release was missed: it must not go on turning under a mouse that only passes by.
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) return stop()
      speed = (e.clientX - x) * PER_PIXEL; x = e.clientX; moved = e.timeStamp
      setTurn((now) => now + speed)
    }
    // The page took the gesture to scroll, or the pointer went elsewhere: it stays where it is.
    stage.onpointercancel = stage.onlostpointercapture = stop
    stage.onpointerup = (e) => {
      stop()
      // It keeps turning a little, unless it was held still or the person asked for less motion.
      if (e.timeStamp - moved > STILL || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const next = () => {
        speed *= 0.92
        if (Math.abs(speed) < 0.3) return
        setTurn((now) => now + speed)
        glide.current = requestAnimationFrame(next)
      }
      next()
    }
  }

  return (
    <figure className={`slab box ${slab.material}`}>
      <div
        className="stage" role="slider" tabIndex={0} aria-orientation="horizontal"
        aria-label={t('slabLabel', { name, size: sizeText(slab) })} aria-valuemin={0} aria-valuemax={359}
        aria-valuenow={turned(turn)} aria-valuetext={t('slabTurned', { n: turned(turn) })}
        onPointerDown={drag}
        onKeyDown={(e) => {
          if (e.key !== 'Home' && !KEYS[e.key]) return
          e.preventDefault()
          if (e.key === 'Home') eased(home)
          else by(KEYS[e.key]!)
        }}
      >
        <div className={`body ${eases ? 'eases' : ''}`} style={{ '--w': `${w}px`, '--h': `${h}px`, '--d': `${d}px`, transform: `rotateX(-16deg) rotateY(${turn}deg)` } as CSSProperties}>
          <i /><i /><i /><i /><i /><i />
        </div>
      </div>
      <figcaption>
        <div className="line">
          <button className="small" aria-label={t('turnLeft')} onClick={() => by(-STEP)}>←</button>
          <b>{size}</b>
          <button className="small" aria-label={t('turnRight')} onClick={() => by(STEP)}>→</button>
        </div>
        <small className="notice">{t('slabDrawing')} {t('slabHint')}{bigger && ` ${t('slabThick')}`}{slab.mm === undefined && ` ${t('slabNoThick')}`}</small>
      </figcaption>
    </figure>
  )
}
