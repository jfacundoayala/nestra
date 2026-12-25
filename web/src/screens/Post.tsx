import { useState } from 'react'
import type { Go } from '../App'
import { Line, MaterialField, NumberField, Page } from '../components/Basics'
import { HAND_OVER, sale } from '../data/offers'
import { useLanguage } from '../i18n'
import { money } from '../purchase/money'
import { useStore } from '../store'

export function Post({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const { posts, draft, update } = useStore()
  const [material, setMaterial] = useState(draft?.material ?? 'eucalyptus')
  const [size, setSize] = useState({ w: draft?.w ?? 400, h: draft?.h ?? 250 })
  const [selling, setSelling] = useState(false)
  const [price, setPrice] = useState(10)
  const [place, setPlace] = useState('')
  const [missing, setMissing] = useState(false)
  const noPlace = missing && !place.trim()
  const split = selling ? sale(money(price.toFixed(2))) : HAND_OVER
  const publish = () => {
    const id = `own-${Date.now()}`
    update({ draft: undefined, posts: [...posts, { id, material, ...size, sale: selling, price: price.toFixed(2), place: place.trim() }] })
    go(`offer/${id}`)
  }
  return (
    <Page title={t('offerOffcut')} back={() => go('explore')}>
      <p>{t('libraryPost')}</p>
      <form className="panel" noValidate onSubmit={(e) => {
        e.preventDefault()
        // The fields say what is missing in the language of the page, and the browser would say it in its own.
        if (e.currentTarget.checkValidity()) publish()
        else e.currentTarget.querySelector<HTMLElement>('input:invalid')?.focus()
      }}>
        <MaterialField value={material} onChange={setMaterial} />
        <div className="line">
          <NumberField label={`${t('width')} (mm)`} value={size.w} onChange={(w) => setSize({ ...size, w })} />
          <NumberField label={`${t('height')} (mm)`} value={size.h} onChange={(h) => setSize({ ...size, h })} />
        </div>
        <label>{t('howOffer')}
          <select value={selling ? 'sell' : 'give'} onChange={(e) => setSelling(e.target.value === 'sell')}>
            <option value="give">{t('handOver')}</option>
            <option value="sell">{t('sell')}</option>
          </select>
        </label>
        {selling && <NumberField cents label={t('basePrice')} value={price} min={0.01} onChange={setPrice} />}
        <label>{t('areaAndState')}
          <input maxLength={48} required pattern=".*\S.*" value={place} placeholder={t('unused')} aria-invalid={noPlace || undefined} aria-describedby={noPlace ? 'post-place' : undefined} onInvalid={() => setMissing(true)} onChange={(e) => setPlace(e.target.value)} />
          {noPlace && <small className="warn" id="post-place" role="status">{t('areaMissing')}</small>}
        </label>
        <Line label={t(selling ? 'buyerPays' : 'libraryFee')}>{amount(split.pays)}</Line>
        {selling ? (
          <>
            <Line label={t('youReceive')}>{amount(split.owner)}</Line>
            <Line label={t('feeSale')}>{amount(split.pays - split.owner)}</Line>
          </>
        ) : <p>{t('libraryFor')} {t('librarySell')}</p>}
        <button className="cta">{t('postHere')}</button>
        <small className="notice">{t('simulated')}</small>
      </form>
    </Page>
  )
}
