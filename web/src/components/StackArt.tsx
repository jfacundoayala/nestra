import { useState } from 'react'
import { useLanguage } from '../i18n'

const layers = [
  ['acrylicBlue', 'M35 254L52 239 538 154 551 161 551 170 392 378 35 275Z'],
  ['eucalyptusWood', 'M40 210L242 44 539 129 539 154 390 333 40 237Z'],
  ['peachBoard', 'M44 205L225 50 380 88 236 262 44 210Z'],
  ['mintBoard', 'M238 262L322 171 465 207 465 213 388 305Z'],
  ['pistachioBoard', 'M335 129L406 61 529 91 529 102 465 173 335 141Z'],
] as const

export function StackArt() {
  const { t } = useLanguage()
  const [label, show] = useState('')
  return (
    <div className="materials" onPointerLeave={e => { if (e.pointerType === 'mouse') show('') }}
      onKeyDown={e => { if (e.key === 'Escape') show('') }}>
      <svg viewBox="0 0 600 400" onPointerMove={e => {
        // Touch browsers capture the initial target even when the finger crosses layers.
        show(document.elementFromPoint(e.clientX, e.clientY)?.getAttribute('data-material') ?? '')
      }} onPointerDown={() => show('')}>
        <image href="/materials.webp" width="600" height="400" />
        {layers.map(([key, d]) => (
          <path key={key} d={d} tabIndex={0} role="button" aria-label={t(key)} data-material={t(key)}
            onFocus={() => show(t(key))} onBlur={() => show('')} onClick={() => show(t(key))}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(t(key)) }
            }} />
        ))}
      </svg>
      {label && <output>{label}</output>}
    </div>
  )
}
