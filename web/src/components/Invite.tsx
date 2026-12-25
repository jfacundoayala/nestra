import { useState } from 'react'
import { renderSVG } from 'uqr'
import { useLanguage } from '../i18n'

/** A link that brings somebody else: by WhatsApp, copied, with the phone's own menu or as a QR (rule W4). */
export function Invite({ link, text }: { link: string; text: string }) {
  const { t } = useLanguage()
  const [copied, setCopied] = useState<string>()
  return (
    <>
      <div className="actions">
        <a className="small" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>
        <button className="small" onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(link), () => prompt(t('copyLink'), link))}>{t(copied === link ? 'linkCopied' : 'copyLink')}</button>
        {'share' in navigator && <button className="small" onClick={() => void navigator.share({ title: 'NESTRA', text, url: link }).catch(() => {})}>{t('shareMore')}</button>}
      </div>
      <img className="qr" alt={t('qrAlt')} src={`data:image/svg+xml,${encodeURIComponent(renderSVG(link, { border: 4 }))}`} />
    </>
  )
}
