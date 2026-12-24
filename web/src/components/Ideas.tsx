import { useState } from 'react'
import type { Go } from '../App'
import { pictureFile, PURPOSES, TOOLS, type Proposal, type Purpose } from '../data/ideas'
import { askIdeas, pictureOf } from '../data/inspire'
import { PAPER } from '../data/offers'
import { answer as written, LONGEST, type Answer, type Note } from '../data/wish'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import type { Size } from '../layout/pack'
import { useStore } from '../store'
import { Choice, sizeText, useMaterialName } from './Basics'
import { SheetPlan } from './SheetPlan'

const FOR: Record<Purpose, TextKey> = { study: 'forStudy', gift: 'forGift', home: 'forHome', sell: 'forSell', play: 'forPlay' }
const WHY: Record<Note['why'], TextKey> = {
  small: 'wishSmall', material: 'wishMaterial', cuts: 'wishCuts', weight: 'wishWeight', food: 'wishFood', heat: 'wishHeat', baby: 'wishBaby', price: 'wishPrice', unknown: 'wishUnknown',
}

/** NESTRA Inspire: what to make with one material, how it looks finished, and the step that follows. */
export function Ideas({ material: id, size, title = 'inspireTitle', open, next, go }: {
  /** `open` shows the ideas we wrote without asking for them. */
  material: string; size: Size; title?: TextKey; open?: boolean; next?: { text: TextKey; go: () => void }; go: Go
}) {
  const { t, pick } = useLanguage()
  const name = useMaterialName()
  const [busy, setBusy] = useState(false)
  const [purpose, setPurpose] = useState<Purpose | ''>('')
  const [question, setQuestion] = useState('')
  const [all, setAll] = useState(false)
  // With the size they are for: after changing it, the old ones may not fit.
  const [given, setGiven] = useState<{ size: Size; id: string; answer: Answer } | undefined>(open ? { size, id, answer: written(id, size, false) } : undefined)
  const answer = given && given.id === id && given.size.w === size.w && given.size.h === size.h ? given.answer : undefined
  async function ask(noCuts: boolean) {
    setBusy(true)
    setAll(false)
    setGiven({ size, id, answer: await askIdeas(id, size, noCuts, { purpose: purpose || undefined, question }) })
    setBusy(false)
  }
  const shown = answer?.proposals.slice(0, all ? undefined : Math.min(3, answer.best || 3)) ?? []
  const note = answer?.note
  const result = useKeepFocus<HTMLDivElement>(busy ? 'busy' : all ? 'all' : given)
  return (
    <div className="panel inspire">
      <div className="who"><span className="spark" aria-hidden="true">✦</span><h2>{t(title)}</h2></div>
      {(busy || !answer) && (
        <div className={`material ${busy ? 'thinking' : ''}`}>
          <SheetPlan placed={[]} sheet={size} material={id} tall={160} label={() => ''} />
        </div>
      )}
      <small>{name(id)} · {sizeText(size)}. {t('inspireNote')}</small>
      <form onSubmit={(event) => { event.preventDefault(); void ask(false) }}>
        <Choice label={t('inspireFor')} value={purpose} onChange={setPurpose} options={[['', t('forAny')], ...PURPOSES.map((one) => [one, t(FOR[one])] as const)]} />
        <label>{t('inspireWish')}
          <input value={question} maxLength={LONGEST} placeholder={t('inspireWishHint')} enterKeyHint="search" onChange={(event) => setQuestion(event.target.value)} />
          <small>{t('inspirePrivate')}</small>
        </label>
        <div className="actions">
          <button className="cta" disabled={busy}>{t(busy ? 'thinking' : 'seeIdeas')}</button>
          <button type="button" className="outline" disabled={busy} onClick={() => void ask(true)}>{t('noCuts')}</button>
        </div>
      </form>
      <div aria-live="polite" ref={result} tabIndex={-1}>
        {!busy && !open && shown.length > 0 && <span className="unseen">{t('ideasCount', { n: shown.length })}</span>}
        {!busy && note && (
          <div className="box note" data-testid="note">
            <span>{t(WHY[note.why], {
              idea: 'idea' in note ? pick(note.idea.title) : '',
              size: 'size' in note ? sizeText(note.size) : '',
              materials: 'materials' in note ? note.materials.map(name).join(', ') : '',
            })}{shown.length > 0 && <> <b>{t('inspireCanDo')}</b></>}</span>
            {(note.why === 'small' || note.why === 'material') && <button className="small" onClick={() => go('explore')}>{t('inspireOther')}</button>}
          </div>
        )}
      </div>
      {!busy && shown.length > 0 && (
        <>
          {!open && !shown.some(({ idea }) => idea.ai) && <small>{t('inspireOwn')}</small>}
          <div className="ideas">{shown.map((proposal, i) => <IdeaCard key={proposal.idea.title[0]} {...proposal} material={id} size={size} delay={(i % 3) * 90} />)}</div>
          <div className="actions">
            {next && <button className="cta" onClick={next.go}>{t(next.text)}</button>}
            {answer!.proposals.length > shown.length && <button className="outline" onClick={() => setAll(true)}>{t('inspireMore')}</button>}
          </div>
        </>
      )}
    </div>
  )
}

const area = (piece: Size) => piece.w * piece.h

/** One idea: finished, then the cut it needs and how to make it. */
export function IdeaCard({ idea, pieces, placed, material, size, delay = 0 }: Proposal & { material: string; size: Size; delay?: number }) {
  const { t, pick } = useLanguage()
  const { list, update } = useStore()
  const name = useMaterialName()(material)
  const title = pick(idea.title)
  const entry = `${title} · ${name} ${sizeText(size)}`
  const used = Math.round((placed.reduce((sum, piece) => sum + area(piece), 0) / area(size)) * 100)
  const file = pictureFile(idea, material)
  return (
    <div className="idea" data-testid="idea" style={{ animationDelay: `${delay}ms` }}>
      {file && (
        <figure>
          <img src={file} alt={`${title} · ${name}`} width="840" height="630" loading="lazy" />
          <figcaption>{t(idea.ai ? 'inspireLike' : 'inspireRender')}</figcaption>
        </figure>
      )}
      <b className="name">{title}</b>
      <span>{pick(idea.how)}</span>
      <div className="cuts">
        <SheetPlan placed={placed} sheet={size} material={material} tall={84} label={() => ''} />
        <small>{pieces.length ? <>{pieces.map((p) => `${p.count} × ${sizeText(p)}`).join(', ')}. {t('inspireUses', { n: `${used}` })}</> : !idea.cuts && t(material === PAPER ? 'noCuts' : 'inspireWhole')}</small>
      </div>
      {idea.steps && (
        <details>
          <summary>{t('inspireHow')}</summary>
          <ol>{pick(idea.steps).map((step) => <li key={step}>{step}</li>)}</ol>
          <small>{pick(TOOLS[material]!)}</small>
        </details>
      )}
      <div className="line">
        {idea.ai && <small className="state">{t('madeByAi')}</small>}
        <button className="small" disabled={list.includes(entry)} onClick={() => update({ list: [entry, ...list] })}>{list.includes(entry) ? '✓' : t('save')}</button>
      </div>
      {idea.seal && <Picture src={pictureOf(material, idea)!} title={title} />}
    </div>
  )
}

/** The AI's own picture costs money, so it is made only when somebody asks (rule I5). */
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
