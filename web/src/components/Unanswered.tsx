import { useState } from 'react'
import { useLanguage } from '../i18n'
import { usePending } from '../pending'
import { TxLink } from './TxLink'

/** A step was sent and Stellar has not said how it ended. Its number is public, so the person can look for it without us. */
export function Unanswered({ purchase, busy, ask }: { purchase?: number; busy: boolean; ask: () => void }) {
  const { t } = useLanguage()
  const { sent, kept } = usePending(purchase)
  const [copied, setCopied] = useState<string>()
  if (!sent || busy) return null
  const { hash } = sent
  return (
    <div className="box" role="status" data-testid="unanswered">
      <p>{t('sentUnsure')}</p>
      {!kept && <small>{t('sentUnkept')}</small>}
      <small><code>{hash.slice(0, 8)}…{hash.slice(-8)}</code>{' '}<TxLink hash={hash}>{t('proof')}</TxLink></small>
      <div className="actions">
        <button className="small" onClick={ask}>{t('sentAsk')}</button>
        <button className="small" onClick={() => void navigator.clipboard.writeText(hash).then(() => setCopied(hash), () => prompt(t('sentCopy'), hash))}>{t(copied === hash ? 'sentCopied' : 'sentCopy')}</button>
      </div>
    </div>
  )
}
