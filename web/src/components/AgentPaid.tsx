import { useLanguage } from '../i18n'
import { EMILY_DEPOSIT } from '../purchase/demo'
import { paidSteps, type Hashes, type Route } from '../purchase/proof'

/**
 * How the agent paid, in three steps. A step links to Stellar only when the page
 * holds its real transaction. Without the network it says it is a simulation.
 */
export function AgentPaid({ route, explorer, hashes, deposit = EMILY_DEPOSIT }: { route: Route; explorer?: string; hashes?: Hashes; deposit?: bigint }) {
  const { t, amount } = useLanguage()
  return (
    <section className="paid" data-testid="paid" aria-labelledby="paid-title">
      <div className="who">
        <h2 id="paid-title">{t('paidTitle')}</h2>
        {!explorer && <small className="state">{t('paidSimulated')}</small>}
      </div>
      {/* Before the steps: in the simulation nobody paid, and the steps read as if somebody had. */}
      {!explorer && <small>{t('paidSimulatedNote')}</small>}
      <ol>
        {paidSteps(route, explorer, hashes).map(({ text, link }, i) => (
          <li key={text}>
            {t(text, { amount: amount(deposit) })}
            {link && <> <a href={link} target="_blank" rel="noreferrer" aria-label={t('paidSeeStep', { n: `${i + 1}` })}>{t('paidSee')} ↗</a></>}
          </li>
        ))}
      </ol>
      {explorer && <small>{t('paidNote')}</small>}
    </section>
  )
}
