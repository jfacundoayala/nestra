import { Fragment, useState } from 'react'
import type { Go } from '../App'
import { list, pictureFile, PURPOSES, TOOLS, type Proposal, type Purpose } from '../data/ideas'
import { askIdeas, pictureOf } from '../data/inspire'
import { PAPER } from '../data/offers'
import { answer as written, LONGEST, type Answer, type Note } from '../data/wish'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import type { Size } from '../layout/pack'
import { useStore } from '../store'
import { sizeText, useMaterialName } from './Basics'
import { SheetPlan } from './SheetPlan'

const FOR: Record<Purpose, TextKey> = { study: 'forStudy', gift: 'forGift', home: 'forHome', sell: 'forSell', play: 'forPlay' }
const WHY: Record<Note['why'], TextKey> = {
  small: 'wishSmall', material: 'wishMaterial', cuts: 'wishCuts', weight: 'wishWeight', food: 'wishFood', heat: 'wishHeat', baby: 'wishBaby', price: 'wishPrice', unknown: 'wishUnknown',
}

/** One question and its answer. `about` is the piece it was asked for: after changing it, the old ideas may not fit. */
interface Turn { about: string; said?: string; answer: Answer }

/** NESTRA Inspire, as a chat: what to make with one material, how it looks finished, and the step that follows. */
export function Ideas({ material: id, size, title = 'inspireTitle', open, next, go }: {
  /** `open` shows the ideas we wrote without asking for them. */
  material: string; size: Size; title?: TextKey; open?: boolean; next?: { text: TextKey; go: () => void }; go: Go
}) {
  const { t, pick } = useLanguage()
  const name = useMaterialName()
  const [asking, setAsking] = useState<string>()
  const [question, setQuestion] = useState('')
  const [all, setAll] = useState(false)
  const about = `${id} ${sizeText(size)}`
  const [chat, setChat] = useState<Turn[]>(open ? [{ about, answer: written(id, size, false) }] : [])
  const turns = chat.filter((turn) => turn.about === about)
  const busy = asking !== undefined
  async function ask(noCuts: boolean, purpose?: Purpose) {
    const said = [question.trim(), purpose && t(FOR[purpose]), noCuts && t('noCuts')].filter(Boolean).join(' · ') || t('inspireAsk')
    setAsking(said)
    setAll(false)
    setQuestion('')
    try {
      const answer = await askIdeas(id, size, noCuts, { purpose, question })
      setChat((before) => [...before, { about, said, answer }])
    } finally {
      setAsking(undefined)
    }
  }
  const last = turns.at(-1)
  const firstOf = ({ answer }: Turn) => answer.proposals.slice(0, Math.min(3, answer.best || 3))
  const shown = last ? (all ? last.answer.proposals : firstOf(last)) : []
  const result = useKeepFocus<HTMLDivElement>(busy ? 'busy' : all ? 'all' : last)
  const why = (note: Note) => t(WHY[note.why], {
    idea: 'idea' in note ? pick(note.idea.title) : '',
    size: 'size' in note ? sizeText(note.size) : '',
    materials: 'materials' in note ? note.materials.map(name).join(', ') : '',
  })
  return (
    <div className="panel inspire">
      <div className="who"><span className="spark" aria-hidden="true">✦</span><h2>{t(title)}</h2></div>
      <div className="says">
        <SheetPlan placed={[]} sheet={size} material={id} tall={84} label={() => ''} />
        <span>{t('inspireHello', { material: name(id), size: sizeText(size) })} <small>{t('inspireNote')}</small></span>
      </div>
      {turns.slice(0, -1).map((turn, i) => (
        <Fragment key={i}>
          {turn.said && <p className="says mine">{turn.said}</p>}
          <p className="says">{turn.answer.note && <>{why(turn.answer.note)} </>}{firstOf(turn).length > 0 && t('inspireShowed', { ideas: list(firstOf(turn).map(({ idea }) => pick(idea.title).toLowerCase()), pick(['y', 'and'])) })}</p>
        </Fragment>
      ))}
      {last?.said && <p className="says mine">{last.said}</p>}
      <div aria-live="polite" ref={result} tabIndex={-1} className="told">
        {last && shown.length > 0 && !last.answer.note && (
          <div key={turns.length} className="says">{t('inspireFits')} {!shown.some(({ idea }) => idea.ai) && <small>{t('inspireOwn')}</small>}<span className="unseen">{t('ideasCount', { n: shown.length })}</span></div>
        )}
        {last?.answer.note && (
          <div key={turns.length} className="says note" data-testid="note">
            <span>{why(last.answer.note)}{shown.length > 0 && <> <b>{t('inspireCanDo')}</b></>}</span>
            {(last.answer.note.why === 'small' || last.answer.note.why === 'material') && <button className="small" onClick={() => go('explore')}>{t('inspireOther')}</button>}
          </div>
        )}
      </div>
      {last && shown.length > 0 && (
        <>
          <div className="ideas">{shown.map((proposal, i) => <IdeaCard key={proposal.idea.title[0]} {...proposal} material={id} size={size} delay={(i % 3) * 90} />)}</div>
          <div className="actions">
            {next && <button className="cta" onClick={next.go}>{t(next.text)}</button>}
            {last.answer.proposals.length > shown.length && <button className="outline" onClick={() => setAll(true)}>{t('inspireMore')}</button>}
          </div>
        </>
      )}
      {busy && <><p className="says mine">{asking}</p><p className="says typing" role="status">{t('thinking')}</p></>}
      <form onSubmit={(event) => { event.preventDefault(); void ask(false) }}>
        <div className="actions" role="group" aria-label={t('inspireFor')}>
          {PURPOSES.map((one) => <button key={one} type="button" className="small" disabled={busy} onClick={() => void ask(false, one)}>{t(FOR[one])}</button>)}
          <button type="button" className="small" disabled={busy} onClick={() => void ask(true)}>{t('noCuts')}</button>
        </div>
        <label>{t('inspireWish')}
          <input value={question} maxLength={LONGEST} placeholder={t('inspireWishHint')} enterKeyHint="send" onChange={(event) => setQuestion(event.target.value)} />
        </label>
        <div className="line"><small>{t('inspirePrivate')}</small><button className="cta" disabled={busy}>{t('seeIdeas')}</button></div>
      </form>
    </div>
  )
}

const area = (piece: Size) => piece.w * piece.h

/** One idea: finished, then the cut it needs and how to make it. */
export function IdeaCard({ idea, pieces, placed, material, size, delay = 0 }: Proposal & { material: string; size: Size; delay?: number }) {
  const { t, pick } = useLanguage()
  const { list: saved, update } = useStore()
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
        <button className="small" disabled={saved.includes(entry)} onClick={() => update({ list: [entry, ...saved] })}>{saved.includes(entry) ? '✓' : t('save')}</button>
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
