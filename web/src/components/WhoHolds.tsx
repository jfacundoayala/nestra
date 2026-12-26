import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { EMILY_DEAL, EMILY_DEPOSIT, EMILY_REFUND } from '../purchase/demo'
import { usePast } from '../past'
import { network } from '../stellar/network'
import { useStore, type Step } from '../store'

const NOW: Record<Step, TextKey> = {
  none: 'holdsYou', deposited: 'holdsDeposit', closed: 'holdsClosed', refunded: 'holdsCost', ready: 'holdsCost', reported: 'holdsReported', picked: 'holdsPaid', undone: 'holdsUndone', returned: 'holdsReturned',
}

/** In the simulation no money is on Stellar, so it says what the program would hold. */
const WOULD: Partial<Record<Step, TextKey>> = { deposited: 'wouldDeposit', closed: 'wouldClosed', refunded: 'wouldCost', ready: 'wouldCost', reported: 'wouldReported', picked: 'wouldPaid', undone: 'wouldUndone' }

/** Where the person's money is right now, and who could move it (rule W2). */
export function WhoHolds() {
  const { t, amount } = useLanguage()
  const { step, visit } = useStore()
  const late = usePast(visit?.reviewUntil)
  const values = { deposit: amount(EMILY_DEPOSIT), cost: amount(EMILY_DEAL.cost), refund: amount(EMILY_REFUND), out: amount(EMILY_DEAL.shop + EMILY_DEAL.workshop) }
  return (
    <div className="box holds" data-testid="holds">
      <b>{t('whoHolds')}</b>
      <span aria-live="polite">{t(step === 'ready' && late ? 'holdsLate' : (!network && WOULD[step]) || NOW[step], values)}</span>
      <details>
        <summary>{t('whoCanMove')}</summary>
        {!network && <p>{t('wouldRules')}</p>}
        <ul>
          <li>{t('moveExits')}</li>
          <li>{t('moveNobody')}</li>
          <li>{t('moveArbiter')}</li>
        </ul>
        {network?.explorer && <a href={`${network.explorer}/contract/${network.nestra}`} target="_blank" rel="noreferrer">{t('seeRules')} ↗</a>}
      </details>
    </div>
  )
}
