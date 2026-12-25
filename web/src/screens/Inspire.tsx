import { useState } from 'react'
import type { Go } from '../App'
import { Choice, Line, NumberField, Page, sizeText, useMaterialName } from '../components/Basics'
import { Families, MaterialSample } from '../components/Families'
import { Ideas } from '../components/Ideas'
import { CARE, SMALL } from '../data/care'
import { cutByShop, examples, list, TOOLS, USES } from '../data/ideas'
import { allOffers, HAND_OVER, pageOf, pieceOf, sampleOf } from '../data/offers'
import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { useStore } from '../store'

type Entry = 'published' | 'need' | 'offcut'
const ENTRIES: [Entry, TextKey][] = [['published', 'fromPublished'], ['need', 'fromNeed'], ['offcut', 'fromOffcut']]

/** First one of our materials, and then what it is like, what to make with it and what to do with what is left. `from` is the post they come from. */
export function Inspire({ from, go }: { from?: string; go: Go }) {
  const { t, amount } = useLanguage()
  const { posts, update } = useStore()
  const published = allOffers(posts)
  const start = published.find((o) => o.id === from)
  const [material, setMaterial] = useState(start?.material)
  const [chosen, setChosen] = useState(from)
  const [entry, setEntry] = useState<Entry>('published')
  const [size, setSize] = useState({ w: 300, h: 200 })
  const place = useKeepFocus<HTMLDivElement>(material)
  const choose = (id?: string) => {
    setMaterial(id)
    setChosen(undefined)
    scrollTo(0, 0)
  }
  // A saved link to a post its owner has taken down.
  if (from && !start) return (
    <Page title={t('inspirePage')} back={() => go('explore')}>
      <p>{t('postGone')}</p>
      <button className="cta" onClick={() => go('explore')}>{t('inspireOther')}</button>
    </Page>
  )
  const back = () => (start ? go(pageOf(start)) : material ? choose() : go('home'))
  if (!material) return (
    <Page title={t('inspirePage')} back={back}>
      <p>{t('inspireLead')}</p>
      <div ref={place} tabIndex={-1} className="picked">
        <Families label={t('pickMaterial')}>{(id) => <button key={id} data-testid="pick" onClick={() => choose(id)}><MaterialSample id={id} /></button>}</Families>
      </div>
    </Page>
  )
  const ofIt = published.filter((o) => o.material === material)
  const offer = ofIt.find((o) => o.id === chosen) ?? ofIt[0]
  const ready = size.w > 0 && size.h > 0
  // What they have left is known only when they typed it.
  const post = () => { update({ draft: { material, ...(entry === 'offcut' && ready && size) } }); go('post') }
  return (
    <Page title={t('inspirePage')} back={back}>
      <div ref={place} tabIndex={-1} className="picked"><About material={material} another={() => choose()} /></div>
      <Choice label={t('inspireFrom')} value={entry} onChange={setEntry} options={ENTRIES.map(([id, label]) => [id, t(label)])} />
      {entry === 'published' ? offer && (
        <>
          {ofIt.length > 1 && <label className="which">{t('whichPost')}
            <select value={offer.id} onChange={(e) => setChosen(e.target.value)}>
              {ofIt.map((o) => <option key={o.id} value={o.id}>{t(o.tag)} · {sizeText(pieceOf(o))}</option>)}
            </select>
          </label>}
          <Ideas key={offer.id} go={go} material={material} size={pieceOf(offer)} open={offer.id === from}
            next={{ text: offer.kind === 'spot' ? 'takeSpot' : 'seeMaterial', go: () => go(pageOf(offer)) }} />
        </>
      ) : (
        <>
          <div className="line which">
            <NumberField label={`${t('width')} (mm)`} value={size.w} onChange={(w) => setSize({ ...size, w })} />
            <NumberField label={`${t('height')} (mm)`} value={size.h} onChange={(h) => setSize({ ...size, h })} />
          </div>
          {ready && (entry === 'need'
            ? <Ideas key="need" go={go} material={material} size={size} title="inspireNeed" next={{ text: 'findMaterial', go: () => go('explore') }} />
            : <Ideas key="offcut" go={go} material={material} size={size} title="inspireOffcut" />)}
        </>
      )}
      <div className="panel library" data-testid="library">
        <h2>{t('libraryAsk')}</h2>
        <p>{t('libraryLead')}</p>
        <Line label={t('libraryFee')}>{amount(HAND_OVER.pays)}</Line>
        <p>{t('libraryFor')} {t('librarySell')}</p>
        <button className="cta" onClick={post}>{t('postOffcut')}</button>
      </div>
    </Page>
  )
}

/** The chosen material: what it is like, how to work with it safely and how to use all of it. */
function About({ material, another }: { material: string; another: () => void }) {
  const { t, pick } = useLanguage()
  const name = useMaterialName()
  const { like, safe, keep } = CARE[material]!
  const small = examples(material, SMALL, 3).map(({ idea }) => pick(idea.title).toLowerCase())
  return (
    <>
      <div className="chosen-one">
        <img src={sampleOf(material)} alt="" width={480} height={320} />
        <div>
          <h2>{name(material)}</h2>
          <button className="small" onClick={another}>{t('pickAnother')}</button>
        </div>
        <p>{pick(like)} {pick(USES[material]!.good)}</p>
      </div>
      <div className="two care">
        <div className="box" data-testid="safe">
          <h2>{t('careSafe')}</h2>
          <span>{pick(TOOLS[material]!)}</span>
          <ul>{safe.map((tip) => <li key={tip[0]}>{pick(tip)}</li>)}</ul>
        </div>
        <div className="box" data-testid="save">
          <h2>{t('careSave')}</h2>
          <ul>
            <li>{t(cutByShop(material) ? 'saveAsk' : 'saveMark')}</li>
            <li>{t('saveShare')}</li>
            <li>{pick(keep)}</li>
            {small.length > 0 && <li>{t('saveSmall', { size: sizeText(SMALL), ideas: list(small, pick(['y', 'and'])) })}</li>}
          </ul>
        </div>
      </div>
    </>
  )
}
