import { useEffect, useState } from 'react'
import { whenFree } from '../alone'
import { useLanguage } from '../i18n'
import { usePending } from '../pending'
import { TxLink } from './TxLink'

/** A step was sent and Stellar has not said how it ended. Its number is public, so the person can look for it without us. */
export function Unanswered({ purchase, busy, ask }: { purchase?: number; busy: boolean; ask: () => void }) {
  const { t } = useLanguage()
  const { sent, kept } = usePending(purchase)
  const [copied, setCopied] = useState<string>()
  // While somebody is still sending it, here or in another tab, its answer is only on its way.
  const [left, setLeft] = useState<string>()
  const waiting = sent?.hash
  useEffect(() => (waiting ? whenFree(() => setLeft(waiting)) : undefined), [waiting])
  if (!sent || busy || left !== waiting) return null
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
