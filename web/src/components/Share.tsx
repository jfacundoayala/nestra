import { useLanguage } from '../i18n'
import { EMILY_ALONE, EMILY_DEAL, snapshot } from '../purchase/demo'
import { withFee } from '../purchase/money'
import { Invite } from './Invite'

/** Whoever has a spot left brings the next person (rule W4). */
export function Share() {
  const { t, amount, link } = useLanguage()
  const text = t('shareText', {
    cost: amount(EMILY_DEAL.cost), alone: amount(EMILY_ALONE),
    now: amount(withFee(snapshot(false).price)), next: amount(withFee(snapshot(true).price)),
  })
  return (
    <details className="box share">
      <summary>{t('shareSheet')}</summary>
      <Invite link={link('#/last-spot')} text={text} />
      <small>{t('shareNote')}</small>
    </details>
  )
}
