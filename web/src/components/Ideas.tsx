import { useState } from 'react'
import type { Proposal } from '../data/ideas'
import { askIdeas, pictureOf } from '../data/inspire'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import type { Size } from '../layout/pack'
import { useStore } from '../store'
import { sizeText, useMaterialName } from './Basics'
import { SheetPlan } from './SheetPlan'

/** NESTRA Inspire: what to make with one material, and the step that follows. */
export function Ideas({ material: id, size, title = 'inspireTitle', next }: {
  material: string; size: Size; title?: TextKey; next?: { text: TextKey; go: () => void }
}) {
  const { t, english } = useLanguage()
  const { list, update } = useStore()
  const material = useMaterialName()(id)
  const [busy, setBusy] = useState(false)
  // With the size they are for: after changing it, the old ones may not fit.
  const [answer, setAnswer] = useState<{ size: Size; id: string; proposals: Proposal[] }>()
  const language = english ? 1 : 0
  const proposals = answer && answer.id === id && answer.size.w === size.w && answer.size.h === size.h ? answer.proposals : []
  async function ask(noCuts: boolean) {
    setBusy(true)
    setAnswer({ size, id, proposals: await askIdeas(id, size, noCuts) })
    setBusy(false)
  }
  return (
    <div className="panel inspire">
      <span className="eyebrow">✦ NESTRA INSPIRE</span>
      <h2>{t(title)}</h2>
      <small>{material} · {sizeText(size)}. {t('inspireNote')}</small>
      <div className="actions">
        <button className="cta" disabled={busy} onClick={() => void ask(false)}>{t(busy ? 'thinking' : 'seeIdeas')}</button>
        <button className="outline" disabled={busy} onClick={() => void ask(true)}>{t('noCuts')}</button>
      </div>
      {proposals.map(({ idea, pieces, placed }) => {
        const entry = `${idea.title[language]} · ${material} ${sizeText(size)}`
        return (
          <div className="box" key={idea.title[0]} data-testid="idea">
            <div className="line">
              <b>{idea.title[language]}</b>
              <button className="small" disabled={list.includes(entry)} onClick={() => update({ list: [entry, ...list] })}>{list.includes(entry) ? '✓' : t('save')}</button>
            </div>
            <small>{idea.how[language]} <i>{t(idea.ai ? 'madeByAi' : 'example')}</i></small>
            {pieces.length > 0 && (
              <details>
                <summary>{t('seeCut')}: {pieces.map((p) => `${p.count} × ${sizeText(p)}`).join(', ')}</summary>
                <SheetPlan placed={placed} sheet={size} label={() => ''} />
              </details>
            )}
            {idea.seal && <Picture src={pictureOf(id, idea)!} title={idea.title[language]} />}
          </div>
        )
      })}
      {proposals.length > 0 && next && <button className="cta" onClick={next.go}>{t(next.text)} ↗</button>}
    </div>
  )
}

/** Each picture costs money, so it is made only when somebody asks (rule I5). */
function Picture({ src, title }: { src: string; title: string }) {
  const { t } = useLanguage()
  const [state, setState] = useState<'none' | 'drawing' | 'ready' | 'failed'>('none')
  if (state === 'none') return <button className="small" onClick={() => setState('drawing')}>{t('seePicture')}</button>
  if (state === 'failed') return <small role="alert">{t('noPicture')}</small>
  return (
    <figure className="concept">
      <img src={src} alt={title} hidden={state === 'drawing'} onLoad={() => setState('ready')} onError={() => setState('failed')} />
      <figcaption aria-live="polite">{t(state === 'drawing' ? 'drawing' : 'concept')}</figcaption>
    </figure>
  )
}
