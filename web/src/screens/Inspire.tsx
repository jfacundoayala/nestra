import { useState } from 'react'
import type { Go } from '../App'
import { Choice, MaterialField, NumberField, Page, sizeText, useMaterialName } from '../components/Basics'
import { Ideas } from '../components/Ideas'
import { allOffers, hasIdeas, pageOf, pieceOf } from '../data/offers'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { useStore } from '../store'

type Entry = 'published' | 'need' | 'offcut'
const ENTRIES: [Entry, TextKey][] = [['published', 'fromPublished'], ['need', 'fromNeed'], ['offcut', 'fromOffcut']]

/** The three ways in: a published material, one the person needs, or an offcut they have. `from` is the post they come from. */
export function Inspire({ from, go }: { from?: string; go: Go }) {
  const { t } = useLanguage()
  const { posts, update } = useStore()
  const name = useMaterialName()
  const [entry, setEntry] = useState<Entry>('published')
  const published = allOffers(posts).filter(hasIdeas)
  const [chosen, setChosen] = useState(from)
  const [material, setMaterial] = useState('mdf')
  const [size, setSize] = useState({ w: 300, h: 200 })
  const offer = published.find((o) => o.id === chosen) ?? published[0]!
  const typed = { material, size }
  const ready = size.w > 0 && size.h > 0
  // A saved link to a post its owner has taken down.
  if (from && !published.some((o) => o.id === from)) return (
    <Page title={t('inspirePage')} back={() => go('explore')}>
      <p>{t('postGone')}</p>
      <button className="cta" onClick={() => go('explore')}>{t('inspireOther')}</button>
    </Page>
  )
  return (
    <Page title={t('inspirePage')} back={() => go(from ? pageOf(offer) : 'home')}>
      <p>{t('inspireLead')}</p>
      <Choice label={t('inspireFrom')} value={entry} onChange={setEntry} options={ENTRIES.map(([id, label]) => [id, t(label)])} />
      {entry === 'published' ? (
        <>
          <label>{t('material')}
            <select value={offer.id} onChange={(e) => setChosen(e.target.value)}>
              {published.map((o) => <option key={o.id} value={o.id}>{t(o.tag)} · {name(o.material)} · {sizeText(pieceOf(o))}</option>)}
            </select>
          </label>
          <Ideas key={offer.id} go={go} material={offer.material} size={pieceOf(offer)} open={!!from}
            next={{ text: offer.kind === 'spot' ? 'takeSpot' : 'seeMaterial', go: () => go(pageOf(offer)) }} />
        </>
      ) : (
        <>
          <MaterialField value={material} onChange={setMaterial} />
          <div className="line">
            <NumberField label={`${t('width')} (mm)`} value={size.w} onChange={(w) => setSize({ ...size, w })} />
            <NumberField label={`${t('height')} (mm)`} value={size.h} onChange={(h) => setSize({ ...size, h })} />
          </div>
          {ready && (entry === 'need'
            ? <Ideas key="need" go={go} {...typed} title="inspireNeed" next={{ text: 'findMaterial', go: () => go('explore') }} />
            : <Ideas key="offcut" go={go} {...typed} title="inspireOffcut" next={{ text: 'postOffcut', go: () => { update({ draft: { material, ...size } }); go('post') } }} />)}
        </>
      )}
    </Page>
  )
}
