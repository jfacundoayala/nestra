import { useId, useState, type ReactNode } from 'react'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { toxicOf, type Toxic } from '../data/laser'
import { isSoft, MATERIALS, sampleOf, unitOf, type Offer } from '../data/offers'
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

/** One of a few options, all of them in sight. */
export function Choice<T extends string | number | boolean>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label}>
      <small aria-hidden="true">{label}</small>
      <div className={`choice ${options.length > 3 ? 'many' : ''}`}>{options.map(([id, text]) => <button key={`${id}`} aria-pressed={id === value} onClick={() => onChange(id)}>{text}</button>)}</div>
    </div>
  )
}

/** The person's agent. */
export const Bot = () => (
  <svg className="bot" viewBox="0 0 46 46" aria-hidden="true">
    <circle cx="15.5" cy="20" r="3" /><circle cx="30.5" cy="20" r="3" /><path d="M16 29q7 6 14 0" />
  </svg>
)

/** Where a purchase is: the steps already done, and the ones to come. */
export function Steps({ steps, done }: { steps: TextKey[]; done: number }) {
  const { t } = useLanguage()
  return (
    <ol className="steps">
      {steps.map((label, i) => (
        <li key={label} className={i < done ? 'done' : ''} aria-current={i === done - 1 ? 'step' : undefined}>
          <span aria-hidden="true">{i < done ? '✓' : i + 1}</span>{t(label)}
        </li>
      ))}
    </ol>
  )
}

/** What the person tells their own agent, ready to paste. */
export function CopyRequest({ text }: { text: string }) {
  const { t } = useLanguage()
  const [copied, setCopied] = useState(false)
  return (
    <>
      <p className="box request">{text}</p>
      <button className="cta wide" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true), () => prompt(t('agentCopy'), text))}>{t(copied ? 'agentCopied' : 'agentCopy')}</button>
    </>
  )
}

/** What is for sale: a real sample of its material. Its name is always next to it, so the picture says nothing to who cannot see it. */
export const Sample = ({ material, tag }: { material: string; tag: string }) => (
  <div className="picture sample-of"><img src={sampleOf(material)} alt="" width={480} height={320} loading="lazy" /><span className="tag">{tag}</span></div>
)

export function useMaterialName() {
  const { english } = useLanguage()
  return (id: string) =>
    // The thickness stays with its unit, so no line ends in the middle of a size.
    MATERIALS.find((m) => m.id === id)?.name[english ? 1 : 0].replace(/ mm$/, '\u00a0mm') ?? id
}

const SOFT = {
  partShare: 'partShareSoft', partShareGo: 'partShareGoSoft', sheetSize: 'sheetSizeSoft', sheetDemo: 'sheetDemoSoft', sheetFromDemo: 'sheetFromDemoSoft', sheetWidth: 'sheetWidthSoft', sheetHeight: 'sheetHeightSoft',
  sheetBad: 'sheetBadSoft', sheetFix: 'sheetFixSoft', onSheet: 'onSheetSoft', costShare: 'costShareSoft', passesLine: 'passesLineSoft', passesOne: 'passesOneSoft',
  fitFind: 'fitFindSoft', ownTitle: 'ownTitleSoft', ownPrices: 'ownPricesSoft', ownSpots: 'ownSpotsSoft', ownOpen: 'ownOpenSoft', ownOpenSim: 'ownOpenSimSoft',
} as const satisfies Partial<Record<TextKey, TextKey>>
/** What Cut says of the thing that is cut: a sheet, or a length of fabric or the useful rectangle of a hide. */
export function useSheetText(material: string) {
  const { t } = useLanguage()
  if (!isSoft(material)) return t
  const one = t(unitOf(material) === 'hide' ? 'oneHide' : 'oneLength')
  return (key: TextKey, values: Record<string, string | number> = {}) => t((SOFT as Partial<Record<TextKey, TextKey>>)[key] ?? key, { one, ...values })
}

export const sizeText = ({ w, h }: { w: number; h: number }) => `${w} × ${h} mm`

export function Heart({ id, of }: { id: string; of: string }) {
  const { t } = useLanguage()
  const { favourites, update } = useStore()
  const on = favourites.includes(id)
  return (
    <button className="heart" aria-label={`${t('favourite')}: ${of}`} aria-pressed={on} onClick={() => update({ favourites: toggle(favourites, id) })}>
      {on ? '♥' : '♡'}
    </button>
  )
}

export function NumberField({ label, value, onChange, min = 1, max = 5000, cents, describedBy, invalid }: {
  label: string; value: number | ''; onChange: (value: number) => void; min?: number; max?: number; cents?: boolean
  /** The ids of the texts that explain it, and whether one of them says it is wrong. */
  describedBy?: string; invalid?: boolean
}) {
  const { t } = useLanguage()
  const id = useId()
  /** What the person wrote was more than the most, or they left the field without a number it takes. */
  const [over, setOver] = useState(false)
  const [left, setLeft] = useState(false)
  const amount = value || 0
  const bad = invalid === undefined && left && (amount < min || (!cents && amount % 1 !== 0))
  const told = over ? t('numberMost', { max }) : bad ? t('numberFrom', { min, max }) : ''
  return (
    <label>{label}
      <input
        type="number" aria-label={label} inputMode={cents ? 'decimal' : 'numeric'} step={cents ? 0.01 : 1} required={min > 0} min={min} max={max} value={value || ''}
        aria-describedby={[describedBy, told && id].filter(Boolean).join(' ') || undefined} aria-invalid={invalid || bad || undefined}
        onChange={(e) => { const typed = +e.target.value; setOver(typed > max); onChange(Math.min(max, typed)) }}
        onBlur={() => setLeft(true)} onInvalid={() => setLeft(true)}
      />
      {told && <small className="warn" id={id} role="status">{told}</small>}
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

const NO_LASER = { pvc: ['noLaserTitle', 'noLaser'], coated: ['noLaserCoatedTitle', 'noLaserCoated'], leather: ['noLaserLeatherTitle', 'noLaserLeather'] } as const satisfies Record<Toxic, [TextKey, TextKey]>
/**
 * PVC, faux leather, tarpaulin and leather can give off toxic gases under a laser, so it is said wherever the page speaks of cutting them (rule I9).
 * `short` is for a card or a list. Nothing for any other material.
 */
export function NoLaser({ material, short }: { material: string; short?: boolean }) {
  const { t } = useLanguage()
  const toxic = toxicOf(material)
  if (!toxic) return null
  if (short) return <small className="warn" data-testid="no-laser">{t('noLaserShort')}</small>
  return <p className="box no-laser" data-testid="no-laser"><b>{t(NO_LASER[toxic][0])}</b> {t(NO_LASER[toxic][1])}</p>
}

export const offerPlace = (offer: Offer, t: ReturnType<typeof useLanguage>['t']) =>
  offer.ownPlace ?? (offer.place ? t(offer.place) : '')
