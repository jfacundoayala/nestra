import type { ReactNode } from 'react'
import { useLanguage } from '../i18n'
import { MATERIALS, type Look, type Offer } from '../data/offers'
import { toggle, useStore } from '../store'

export const Line = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <div className="line"><span>{label}</span><b>{children}</b></div>
)

export function Page({ title, back, children }: { title: string; back: () => void; children: ReactNode }) {
  const { t } = useLanguage()
  return (
    <article>
      <button onClick={back}>← {t('back')}</button>
      <h1>{title}</h1>
      {children}
    </article>
  )
}

export const Picture = ({ look, tag }: { look: Look; tag: string }) => (
  <div className={`picture ${look}`}><i /><span className="tag">{tag}</span></div>
)

export function useMaterialName() {
  const { t, english } = useLanguage()
  return (id: string) =>
    id === 'reams' ? t('reams') : (MATERIALS.find((m) => m.id === id)?.name[english ? 1 : 0] ?? id)
}

export const sizeText = ({ w, h }: { w: number; h: number }) => `${w} × ${h} mm`

export function Heart({ id }: { id: string }) {
  const { t } = useLanguage()
  const { favourites, update } = useStore()
  const on = favourites.includes(id)
  return (
    <button className="heart" aria-label={t('favourite')} aria-pressed={on} onClick={() => update({ favourites: toggle(favourites, id) })}>
      {on ? '♥' : '♡'}
    </button>
  )
}

export function NumberField({ label, value, onChange, min = 1, max = 5000 }: {
  label: string; value: number | ''; onChange: (value: number) => void; min?: number; max?: number
}) {
  return (
    <label>{label}
      <input type="number" inputMode="numeric" min={min} max={max} value={value || ''} onChange={(e) => onChange(+e.target.value)} />
    </label>
  )
}

export function MaterialField({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = useLanguage()
  const name = useMaterialName()
  return (
    <label>{t('material')}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {MATERIALS.map((m) => <option key={m.id} value={m.id}>{name(m.id)}</option>)}
      </select>
    </label>
  )
}

export const offerPlace = (offer: Offer, t: ReturnType<typeof useLanguage>['t']) =>
  offer.ownPlace ?? (offer.place ? t(offer.place) : '')
