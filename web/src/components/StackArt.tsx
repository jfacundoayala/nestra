import { useState } from 'react'
import type { Go } from '../App'
import { useLanguage } from '../i18n'

/** Each layer of the picture, its outline and the word that finds it in Explore. */
const layers = [
  ['stackLeather', 'M378.5 6L375.9 3.7L372.8 3.2L344 4.6L313.9 5.3L43.2 5.6L40.4 6.7L38.5 8.9L37.8 11.1L37.3 237.9L38.5 240.6L40.2 242.2L43.1 243L105.5 238.6L192.5 230.8L201.8 229.6L210.2 227.8L216.4 225.5L221.9 222.4L376.7 82.9L378 79.2L379.4 17.9L379.4 8.4Z', ['cuero', 'leather']],
  ['eucalyptusWood', 'M213.3 226.8L213.3 324L296.1 324L296.1 287.4L428.8 287.4L428.8 324L557.9 324L557.9 79.2L378.1 79.2L377.3 82.1L375.9 84L229 216.5L221.9 222.5Z', ['eucalipto', 'eucalyptus']],
  ['stackMdf', 'M11.9 207.3L11.9 389L85.1 389L85.1 347.8L296.1 347.8L296.1 324L213.3 324L213.3 226.8L205.2 229.1L192.5 230.9L105.5 238.7L43.1 243.1L39.8 242L38.2 240.3L37.2 237.9L37.5 207.3Z', ['MDF', 'MDF']],
  ['stackMelamine', 'M586.3 292L557.9 292L557.9 324L428.8 324L428.8 421.1L388.1 421.1L388.1 528.1L168 528.1L168 584.9L586.3 584.9Z', ['melamina', 'melamine']],
  ['stackClear', 'M85.1 347.8L85.1 528.1L388.1 528.1L388.1 421.1L296.1 421.1L296.1 347.8Z', ['acrílico', 'acrylic']],
  ['stackRed', 'M296.1 287.4L296.1 421.1L428.8 421.1L428.8 287.4Z', ['acrílico', 'acrylic']],
] as const

/** What Explore looks for when it opens from this picture. */
export const SEARCH = 'nestra-search'

/** The materials on the home page. Composition by Lucía Paz, rendered by scripts/home_picture.py. */
export function StackArt({ go }: { go: Go }) {
  const { t, english } = useLanguage()
  const [label, show] = useState('')
  const [picked, pick] = useState<(typeof layers)[number] | null>(null)
  const close = () => { show(''); pick(null) }
  return (
    <div className="materials" onPointerLeave={e => { if (e.pointerType === 'mouse') show('') }}
      onKeyDown={e => { if (e.key === 'Escape') close() }}>
      <svg viewBox="0 0 600 600" onPointerMove={e => {
        // Touch browsers capture the initial target even when the finger crosses layers.
        show(document.elementFromPoint(e.clientX, e.clientY)?.getAttribute('data-material') ?? '')
      }} onPointerDown={close}>
        <image href="/materials.webp" width="600" height="600" />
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
