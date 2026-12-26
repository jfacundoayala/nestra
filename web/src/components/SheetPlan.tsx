import type { PointerEvent, ReactNode } from 'react'
import { useLanguage } from '../i18n'
import { topOf } from '../data/offers'
import type { TextKey } from '../i18n/texts'
import { SHEET, type Placed, type Size } from '../layout/pack'
import { sizeText } from './Basics'

const SAYS = { sheet: 'planSheet', slab: 'planSlab', length: 'planLength', hide: 'planHide', box: 'planBox', piece: 'planPiece' } as const satisfies Record<string, TextKey>
export type PlanOf = keyof typeof SAYS

/** The plan in words, for who cannot see it: the sheet, and each piece with its name and size. Equal ones are counted. */
export function usePlanText() {
  const { t } = useLanguage()
  return (kind: PlanOf, sheet: Size, placed: Placed[], label: (piece: Placed) => ReactNode) => {
    const names = placed.map((piece) => [label(piece), sizeText(piece)].filter(Boolean).join(' '))
    const pieces = [...new Set(names)].map((one) => { const n = names.filter((name) => name === one).length; return n > 1 ? `${one} (×${n})` : one })
    return t(SAYS[kind], { size: sizeText(sheet), pieces: pieces.join(', ') })
  }
}

/** How many colours there are for the pieces, in styles.css. */
export const COLORS = 6

/** The pictures of a surface are this wide for their height. */
const PICTURE = 1.5
/** The part of the material that a piece takes, so the grain goes on from one piece to the next. In percent of the piece. */
const cutOf = (p: Placed, sheet: Size, material: string) => {
  const [w, h] = sheet.w / sheet.h > PICTURE ? [sheet.w, sheet.w / PICTURE] : [sheet.h * PICTURE, sheet.h]
  const at = (from: number, whole: number, piece: number) => (whole === piece ? 0 : (from / (whole - piece)) * 100)
  return { backgroundImage: topOf(material), backgroundSize: `${(w / p.w) * 100}% ${(h / p.h) * 100}%`, backgroundPosition: `${at(p.x, w, p.w)}% ${at(p.y, h, p.h)}%` }
}

/** The sheet seen from above. After six pieces the colours are repeated, so every piece also has its label. */
export function SheetPlan({ placed, label, className, sheet = SHEET, material = '', tall, kind = 'sheet', says, quiet, onMove, textured, onPick }: {
  placed: Placed[]
  sheet?: Size
  /** Its id, to show the sheet in its own material. It is seen on the open places. */
  material?: string
  /** The most it may measure on the screen, for sheets of any shape. */
  tall?: number
  label: (piece: Placed) => ReactNode
  kind?: PlanOf
  /** What it says instead of the list of its pieces. */
  says?: string
  /** The words next to it, or the button it is in, already say what it shows. */
  quiet?: boolean
  className?: (piece: Placed) => string
  /** With it, pieces can be dragged. In millimetres. */
  onMove?: (index: number, x: number, y: number) => void
  /** Each piece is seen in the material, and what is left of the sheet stays empty. */
  textured?: boolean
  /** With it, a tap on a piece chooses it. The screen has a button for each one too, for who does not use a mouse. */
  onPick?: (piece: number) => void
}) {
  const words = usePlanText()
  // With no piece on it there is nothing to tell.
  const told = quiet || !placed.length ? { 'aria-hidden': true } : { role: onMove ? 'group' : 'img', 'aria-label': says ?? words(kind, sheet, placed, label) }
  function drag(index: number, event: PointerEvent<HTMLDivElement>) {
    const [piece, board] = [event.currentTarget, event.currentTarget.parentElement!.getBoundingClientRect()]
    const [startX, startY, { x, y, w, h }] = [event.clientX, event.clientY, placed[index]!]
    const inside = (value: number, most: number) => Math.round(Math.min(Math.max(value, 0), most))
    piece.setPointerCapture(event.pointerId)
    piece.onpointermove = (e) => onMove!(index,
      inside(x + ((e.clientX - startX) / board.width) * sheet.w, sheet.w - w),
      inside(y + ((e.clientY - startY) / board.height) * sheet.h, sheet.h - h))
    piece.onpointerup = piece.onpointercancel = () => { piece.onpointermove = null }
  }
  return (
    <div {...told} className={`plan ${material} ${textured ? 'textured' : ''}`} style={{ aspectRatio: sheet.w / sheet.h, maxWidth: tall && (tall * sheet.w) / sheet.h, ...(!textured && { backgroundImage: topOf(material), backgroundSize: 'cover' }) }}>
      {placed.map((p, i) => (
        <div
          key={i}
          className={`piece color-${p.piece % COLORS} ${className?.(p) ?? ''} ${onMove ? 'moves' : ''}`}
          onPointerDown={onMove && ((event) => drag(i, event))}
          onClick={onPick && (() => onPick(p.piece))}
          style={{
            left: `${(p.x / sheet.w) * 100}%`, top: `${(p.y / sheet.h) * 100}%`,
            width: `${(p.w / sheet.w) * 100}%`, height: `${(p.h / sheet.h) * 100}%`,
            ...(textured && cutOf(p, sheet, material)),
          }}
        ><span>{label(p)}</span></div>
      ))}
    </div>
  )
}
