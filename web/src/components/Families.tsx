import type { CSSProperties, ReactNode } from 'react'
import { FAMILIES } from '../data/care'
import { sampleOf } from '../data/offers'
import { useLanguage } from '../i18n'
import { useMaterialName } from './Basics'

/**
 * Our materials by family, with a button for each one. A family is as wide as the materials it has, so the short ones
 * share a row. `only` leaves out the others, and `under` says that the names of the families go under another title.
 */
export function Families({ label, only, under, children }: { label: string; only?: string[]; under?: boolean; children: (material: string) => ReactNode }) {
  const { pick } = useLanguage()
  const Title = under ? 'h3' : 'h2'
  const shown = FAMILIES.map((family) => ({ ...family, of: family.of.filter((id) => !only || only.includes(id)) })).filter(({ of }) => of.length > 0)
  return (
    <div className="families" role="group" aria-label={label}>
      {shown.map(({ name, of }) => (
        <div key={name[0]} style={{ '--n': of.length } as CSSProperties}>
          <Title>{pick(name)}</Title>
          <div className="open-materials">{of.map(children)}</div>
        </div>
      ))}
    </div>
  )
}

/** What each button starts with: a sample, the material and its thickness on its own line, so a long name does not break in three. */
export function MaterialSample({ id }: { id: string }) {
  const [what, thick] = useMaterialName()(id).split(' · ')
  return (
    <>
      {/* The name is right below, so the picture says nothing to who cannot see it. */}
      <img className="sample" src={sampleOf(id)} alt="" width={480} height={320} loading="lazy" />
      <b>{what}</b> <small>{thick}</small>
    </>
  )
}
