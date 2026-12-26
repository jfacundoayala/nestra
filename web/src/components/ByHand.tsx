import { BY_HAND } from '../data/byHand'
import { useLanguage } from '../i18n'

/** Real purchases that people shared on their own, and which part of that work NESTRA does. */
export function ByHand() {
  const { t } = useLanguage()
  return (
    <div className="panel by-hand" data-testid="by-hand">
      <h2>{t('byHandTitle')}</h2>
      <p>{t('byHandLead')}</p>
      <ul>
        {BY_HAND.map(({ where, what, source, href }) => (
          <li key={where} className="box">
            <b>{t(where)}</b>
            <span>{t(what)}</span>
            <a className="link" href={href} target="_blank" rel="noreferrer">{t(source)} ↗</a>
          </li>
        ))}
      </ul>
      <p>{t('byHandWho')}</p>
    </div>
  )
}
