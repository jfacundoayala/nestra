import { useState, type CSSProperties } from 'react'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { GAP, type Placed, type Size } from '../layout/pack'
import { sizeText, useMaterialName } from './Basics'
import { SheetPlan } from './SheetPlan'

/** A measure with its line, as on a drawing for a workshop. From and to are in percent of the side it goes along. */
const Measure = ({ side, from = 0, to = 100, mm }: { side: 'top' | 'left' | 'bottom' | 'right'; from?: number; to?: number; mm: number }) => (
  <span className={`measure ${side}`} style={{ '--from': `${from}%`, '--long': `${to - from}%` } as CSSProperties}><i>{mm}</i></span>
)

/**
 * The plan of Cut as a workshop would draw it: the sheet with its measures, the pieces in their own material
 * and the one the person chose with a line around it. Screen by Lucía Paz.
 */
export function CutView({ placed, sheet, material, label, chosen, onChoose }: {
  placed: Placed[]; sheet: Size; material: string
  label: (piece: number) => string
  /** The piece of the list that is being looked at. Its copies are the same piece. */
  chosen: number
  onChoose: (piece: number) => void
}) {
  const { t } = useLanguage()
  const name = useMaterialName()
  const [looks, setLooks] = useState<'planMaterial' | 'planLines'>('planMaterial')
  const [near, setNear] = useState(false)
  const mine = placed.find(({ piece }) => piece === chosen)
  const copies = placed.filter(({ piece }) => piece === chosen).length
  /** Up close, the piece is the whole drawing. */
  const close = near && mine
  const [area, drawn] = close ? [{ w: mine.w, h: mine.h }, [{ ...mine, x: 0, y: 0 }]] : [sheet, placed]
  return (
    <>
      <div className="line view-head">
        <h2>{name(material)}</h2>
        <div role="group" aria-label={t('planAs')} className="choice">
          {(['planMaterial', 'planLines'] satisfies TextKey[]).map((look) => <button key={look} aria-pressed={look === looks} onClick={() => setLooks(look)}>{t(look)}</button>)}
        </div>
      </div>
      <div className={`canvas ${looks === 'planLines' ? 'lines' : ''}`}>
        {/* A sheet that stands up is as tall as a lying one. The measures go around it and move with it. */}
        <div className="measured" style={{ aspectRatio: area.w / area.h, maxWidth: `${Math.round((380 * area.w) / area.h)}px` }}>
          <SheetPlan
            placed={drawn} sheet={area} material={material} textured
            label={({ piece }) => label(piece)}
            className={({ piece }) => (piece === chosen ? 'chosen' : '')}
            onPick={close ? undefined : onChoose}
          />
          <span aria-hidden="true">
            <Measure side="top" mm={area.w} />
            <Measure side="left" mm={area.h} />
            {!close && mine && <Measure side="bottom" from={(mine.x / area.w) * 100} to={((mine.x + mine.w) / area.w) * 100} mm={mine.w} />}
            {!close && mine && <Measure side="right" from={(mine.y / area.h) * 100} to={((mine.y + mine.h) / area.h) * 100} mm={mine.h} />}
          </span>
        </div>
      </div>
      <div className="line view-foot">
        <small>{t('planNote', { gap: GAP })}</small>
        {mine && (
          <div className="actions">
            <span><b>{label(chosen)} · {sizeText(mine)}</b>{copies > 1 && <small> × {copies}</small>}</span>
            <button className="outline" aria-pressed={near} onClick={() => setNear(!near)}>{t(near ? 'planAll' : 'planNear')}</button>
          </div>
        )}
      </div>
    </>
  )
}
