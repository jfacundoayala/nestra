import { useState } from 'react'
import { renderSVG } from 'uqr'
import { useLanguage } from '../i18n'
import { EMILY_ALONE, EMILY_DEAL, snapshot } from '../purchase/demo'
import { withFee } from '../purchase/money'

/** Whoever has a spot left brings the next person: a link, WhatsApp or a QR (rule W4). */
export function Share() {
  const { t, amount } = useLanguage()
  const [copied, setCopied] = useState(false)
  const link = `${location.origin}/#/last-spot`
  const text = t('shareText', {
    cost: amount(EMILY_DEAL.cost), alone: amount(EMILY_ALONE),
    now: amount(withFee(snapshot(false).price)), next: amount(withFee(snapshot(true).price)),
  })
  return (
    <details className="box share">
      <summary>{t('shareSheet')}</summary>
      <div className="actions">
        <a className="small" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>
        <button className="small" onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true), () => prompt(t('copyLink'), link))}>{t(copied ? 'linkCopied' : 'copyLink')}</button>
        {'share' in navigator && <button className="small" onClick={() => void navigator.share({ title: 'NESTRA', text, url: link }).catch(() => {})}>{t('shareMore')}</button>}
      </div>
      <img className="qr" alt={t('qrAlt')} src={`data:image/svg+xml,${encodeURIComponent(renderSVG(link, { border: 4 }))}`} />
      <small>{t('shareNote')}</small>
    </details>
  )
}
