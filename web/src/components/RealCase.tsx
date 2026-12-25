import { CASE, FIELD_NOTES } from '../data/gain'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'

const COSTS: [TextKey, TextKey][] = [['caseWood', 'caseWoodText'], ['caseTrips', 'caseTripsText'], ['caseLeft', 'caseLeftText']]

/** The purchase NESTRA started from and what four people told her. The field notes say what each part does not show (docs/field-notes.md). */
export function RealCase() {
  const { t, pesos } = useLanguage()
  const values = { wood: pesos(CASE.wood), transport: pesos(CASE.transport), extra: CASE.extra }
  return (
    <div className="panel case" data-testid="case">
      <h2>{t('caseTitle')}</h2>
      <div className="lived">
        <figure>
          <img src="/vertice.webp" alt={t('casePhoto')} width={624} height={824} loading="lazy" />
          <figcaption>{t('casePhoto')}.</figcaption>
        </figure>
        <div>
          <p>{t('caseText')}</p>
          <ol>{COSTS.map(([title, text]) => <li key={title}><b>{t(title)}</b> {t(text, values)}</li>)}</ol>
          <p className="big">{t('caseWith')}</p>
          <small>{t('caseMemory')}</small>
        </div>
      </div>
      <p>{t('caseMates')}</p>
      <a className="link" href={FIELD_NOTES} target="_blank" rel="noreferrer">{t('caseLink')} ↗</a>
    </div>
  )
}
