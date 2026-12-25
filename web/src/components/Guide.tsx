import { useRef, useState } from 'react'
import { keepAnswers, keptAnswers, QUESTIONS, recommend, searchWord, whyNone, type Answers } from '../data/guide'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { Choice, useMaterialName } from './Basics'

/**
 * For somebody who does not know what to buy: four questions answered with buttons, and one or two of our materials.
 * Fixed rules of ours, no AI and no network (data/guide.ts). `onUse` is only for a screen that has a material to set.
 */
export function Guide({ onSearch, onUse }: { onSearch: (word: string) => void; onUse?: (material: string) => void }) {
  const { t, pick, english } = useLanguage()
  const name = useMaterialName()
  const title = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  // What was answered on another screen is already answered here.
  const [answers, setAnswers] = useState<Partial<Answers>>(keptAnswers)
  const [used, setUsed] = useState('')
  const all = QUESTIONS.every(({ id }) => answers[id]) ? (answers as Answers) : undefined
  const picks = all ? recommend(all) : []
  const search = (material: string) => {
    onSearch(searchWord(material, english))
    // What was found is below, so the questions fold away and the focus stays on their title.
    setOpen(false)
    title.current?.focus()
  }
  return (
    <details className="panel other guide" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary ref={title}>{t('guideOpen')}</summary>
      <p>{t('guideNote')}</p>
      {QUESTIONS.map(({ id, ask, options }) => (
        <Choice key={id} label={t(ask)} value={answers[id] ?? ''} options={(options as readonly (readonly [string, TextKey])[]).map(([value, text]) => [value, t(text)] as const)}
          onChange={(value) => { const now = { ...answers, [id]: value } as Partial<Answers>; setAnswers(now); keepAnswers(now); setUsed('') }} />
      ))}
      <div aria-live="polite" data-testid="guide">
        {all && !picks.length && <div className="box no">{t(whyNone(all))}</div>}
        {picks.map(({ material, why }) => (
          <div className="box yes" key={material}>
            <b>{name(material)}</b>
            <span>{pick(why)}</span>
            <div className="actions">
              {onUse && <button className="small" onClick={() => { onUse(material); setUsed(material) }}>{t('guideUse')}</button>}
              <button className="small" onClick={() => search(material)}>{t('findMaterial')}</button>
            </div>
          </div>
        ))}
        {used && <small>{t('guideUsed', { material: name(used) })}</small>}
      </div>
    </details>
  )
}
