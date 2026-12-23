import type { PointerEvent, ReactNode } from 'react'
import { SHEET, type Placed, type Size } from '../layout/pack'

/** The sheet seen from above. Colours are repeated, so every piece also has its label. */
export function SheetPlan({ placed, label, className, sheet = SHEET, material = '', tall, onMove }: {
  placed: Placed[]
  sheet?: Size
  /** Its id, to give the sheet its colour. */
  material?: string
  /** The most it may measure on the screen, for sheets of any shape. */
  tall?: number
  label: (piece: Placed) => ReactNode
  className?: (piece: Placed) => string
  /** With it, pieces can be dragged. In millimetres. */
  onMove?: (index: number, x: number, y: number) => void
}) {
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
    <div className={`plan ${material}`} style={{ aspectRatio: sheet.w / sheet.h, maxWidth: tall && (tall * sheet.w) / sheet.h }}>
      {placed.map((p, i) => (
        <div
          key={i}
          className={`piece color-${p.piece % 3} ${className?.(p) ?? ''} ${onMove ? 'moves' : ''}`}
          onPointerDown={onMove && ((event) => drag(i, event))}
          style={{
            left: `${(p.x / sheet.w) * 100}%`, top: `${(p.y / sheet.h) * 100}%`,
            width: `${(p.w / sheet.w) * 100}%`, height: `${(p.h / sheet.h) * 100}%`,
          }}
        >{label(p)}</div>
      ))}
    </div>
  )
}
