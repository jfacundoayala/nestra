import { useState } from 'react'
import type { Go } from '../App'
import { examples, goodFor, pictureFile, USES, WRITTEN } from '../data/ideas'
import type { Offer } from '../data/offers'
import { pieceOf } from '../data/offers'
import { useLanguage } from '../i18n'
import { IdeaCard } from './Ideas'

/** Small, next to a material: what it is good for and a few things to make with it (rule I8). The whole tool is Inspire. */
export function Uses({ offer, go }: { offer: Offer; go: Go }) {
  const { t, pick } = useLanguage()
  const [open, setOpen] = useState<string>()
  const { material } = offer
  const size = pieceOf(offer)
  const all = examples(material, size, WRITTEN.length)
  const shown = all.slice(0, 3)
  const chosen = shown.find(({ idea }) => idea.slug === open)
  return (
    <aside className="uses" data-testid="uses">
      <h2>{t('usesTitle')}</h2>
      <span>{pick(goodFor(material, shown))} {pick(USES[material]!.care)}</span>
      {shown.length > 0 && <div className="minis">
        {shown.map(({ idea }) => (
          <button key={idea.slug} aria-expanded={idea === chosen?.idea} onClick={() => setOpen(idea === chosen?.idea ? undefined : idea.slug)}>
            <img src={pictureFile(idea, material)} alt="" width="1200" height="900" loading="lazy" /><span>{pick(idea.title)}</span>
          </button>
        ))}
      </div>}
      {shown.length > 0 && <small>{t('usesNote')}</small>}
      {chosen && <IdeaCard key={open} {...chosen} material={material} size={size} />}
      <button className="small" onClick={() => go(`inspire/${offer.id}`)}>{all.length > shown.length ? t('usesAll', { n: all.length }) : t('usesMore')}</button>
    </aside>
  )
}
