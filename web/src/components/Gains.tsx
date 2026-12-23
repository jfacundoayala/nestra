import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'

const SIDES: [TextKey, TextKey][] = [['gainsBuyer', 'gainsBuyerText'], ['shop', 'gainsShopText'], ['workshop', 'gainsWorkshopText']]

/** Why a buyer, a shop and a workshop would use it, and how NESTRA earns. */
export function Gains() {
  const { t } = useLanguage()
  return (
    <div className="panel gains">
      <h2>{t('gainsTitle')}</h2>
      <div className="three">
        {SIDES.map(([who, what]) => <div key={who} className="box"><b>{t(who)}</b><span>{t(what)}</span></div>)}
      </div>
      <small>{t('gainsFee')}</small>
    </div>
  )
}
