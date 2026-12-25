import { CASE, FIELD_NOTES } from '../data/gain'
import { useLanguage } from '../i18n'

/** The purchase NESTRA started from and what three classmates said, with what it cannot show (docs/field-notes.md). */
export function RealCase() {
  const { t, pesos } = useLanguage()
  return (
    <div className="panel case" data-testid="case">
      <h2>{t('caseTitle')}</h2>
      <p>{t('caseText', { wood: pesos(CASE.wood), transport: pesos(CASE.transport), extra: CASE.extra })}</p>
      <small>{t('caseMemory')}</small>
      <p>{t('caseMates')}</p>
      <small>{t('caseLimits')}</small>
      <a className="link" href={FIELD_NOTES} target="_blank" rel="noreferrer">{t('caseLink')} ↗</a>
    </div>
  )
}
