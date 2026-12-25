import { useState } from 'react'
import type { Go } from '../App'
import { useLanguage } from '../i18n'

/** Each layer of the picture, its outline and the word that finds it in Explore. */
const layers = [
  ['stackAcrylic', 'M35 254L52 239 538 154 551 161 551 170 392 378 35 275Z', ['acrílico', 'acrylic']],
  ['eucalyptusWood', 'M40 210L242 44 539 129 539 154 390 333 40 237Z', ['eucalipto', 'eucalyptus']],
  // One board that three people share: its three parts are the same material, so they are one layer with one name.
  ['stackMdf', 'M44 205L225 50 380 88 236 262 44 210ZM238 262L322 171 465 207 465 213 388 305ZM335 129L406 61 529 91 529 102 465 173 335 141Z', ['MDF', 'MDF']],
] as const

/** What Explore looks for when it opens from this picture. */
export const SEARCH = 'nestra-search'

/** The stack of materials on the home page. Picture and look by Lucía Paz. */
export function StackArt({ go }: { go: Go }) {
  const { t, english } = useLanguage()
  const [label, show] = useState('')
  const [picked, pick] = useState<(typeof layers)[number] | null>(null)
  const close = () => { show(''); pick(null) }
  return (
    <div className="materials" onPointerLeave={e => { if (e.pointerType === 'mouse') show('') }}
      onKeyDown={e => { if (e.key === 'Escape') close() }}>
      <svg viewBox="0 0 600 400" onPointerMove={e => {
        // Touch browsers capture the initial target even when the finger crosses layers.
        show(document.elementFromPoint(e.clientX, e.clientY)?.getAttribute('data-material') ?? '')
      }} onPointerDown={close}>
        <image href="/materials.webp" width="600" height="400" />
        {layers.map((layer) => {
          const [key, d] = layer
          return (
            <path key={key} d={d} tabIndex={0} role="button" aria-label={t(key)} data-material={t(key)}
              onFocus={() => show(t(key))} onBlur={() => show('')} onClick={() => { show(t(key)); pick(layer) }}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(t(key)); pick(layer) }
              }} />
          )
        })}
      </svg>
      {label && !picked && <output>{label}</output>}
      {picked && (
        <p className="pick">
          <b>{t(picked[0])}</b>
          <button className="small" onClick={() => {
            try { sessionStorage.setItem(SEARCH, picked[2][english ? 1 : 0]) } catch { /* then Explore opens without the search */ }
            go('explore')
          }}>{t('seeOpportunities')}</button>
        </p>
      )}
    </div>
  )
}
