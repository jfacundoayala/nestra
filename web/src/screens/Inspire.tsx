import { useState } from 'react'
import type { Go } from '../App'
import { MaterialField, NumberField, Page, sizeText, useMaterialName } from '../components/Basics'
import { Ideas } from '../components/Ideas'
import { allOffers } from '../data/offers'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { useStore } from '../store'

type Entry = 'published' | 'need' | 'offcut'
const ENTRIES: [Entry, TextKey][] = [['published', 'fromPublished'], ['need', 'fromNeed'], ['offcut', 'fromOffcut']]

/** The three ways in: a published material, one the person needs, or an offcut they have. */
export function Inspire({ go }: { go: Go }) {
  const { t } = useLanguage()
  const { posts, update } = useStore()
  const name = useMaterialName()
  const [entry, setEntry] = useState<Entry>('published')
  const published = allOffers(posts).filter((offer) => offer.size)
  const [chosen, setChosen] = useState(published[0]!.id)
  const [material, setMaterial] = useState('mdf')
  const [size, setSize] = useState({ w: 300, h: 200 })
  const offer = published.find((o) => o.id === chosen) ?? published[0]!
  const typed = { material, size }
  const ready = size.w > 0 && size.h > 0
  return (
    <Page title={t('inspirePage')} back={() => go('home')}>
      <p>{t('inspireLead')}</p>
      <div className="actions filters">
        {ENTRIES.map(([id, label]) => (
          <button key={id} className={entry === id ? 'small chosen' : 'small'} aria-pressed={entry === id} onClick={() => setEntry(id)}>{t(label)}</button>
        ))}
      </div>
      {entry === 'published' ? (
        <>
          <label>{t('material')}
            <select value={offer.id} onChange={(e) => setChosen(e.target.value)}>
              {published.map((o) => <option key={o.id} value={o.id}>{t(o.tag)} · {name(o.material)} · {sizeText(o.size!)}</option>)}
            </select>
          </label>
          <Ideas key={offer.id} material={offer.material} size={offer.size!}
            next={{ text: offer.kind === 'spot' ? 'takeSpot' : 'seeMaterial', go: () => go(offer.kind === 'spot' ? 'last-spot' : `offer/${offer.id}`) }} />
        </>
      ) : (
        <>
          <MaterialField value={material} onChange={setMaterial} />
          <div className="line">
            <NumberField label={`${t('width')} (mm)`} value={size.w} onChange={(w) => setSize({ ...size, w })} />
            <NumberField label={`${t('height')} (mm)`} value={size.h} onChange={(h) => setSize({ ...size, h })} />
          </div>
          {ready && (entry === 'need'
            ? <Ideas key="need" {...typed} title="inspireNeed" next={{ text: 'findMaterial', go: () => go('explore') }} />
            : <Ideas key="offcut" {...typed} title="inspireOffcut" next={{ text: 'postOffcut', go: () => { update({ draft: { material, ...size } }); go('post') } }} />)}
        </>
      )}
    </Page>
  )
}
