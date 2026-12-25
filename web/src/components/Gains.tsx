import type { Go } from '../App'
import { SHARED, UNUSED, WHOLE } from '../data/gain'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'

/** What buying a whole sheet for one piece costs besides its price. Only the first and the third are sums. */
const GAINS: [TextKey, TextKey][] = [
  ['gainMoney', 'gainMoneyText'], ['gainTied', 'gainTiedText'], ['gainSpace', 'gainSpaceText'],
  ['gainCarry', 'gainCarryText'], ['gainTime', 'gainTimeText'], ['gainWaste', 'gainWasteText'],
]
const OTHERS: [TextKey, TextKey][] = [['shop', 'gainsShopText'], ['workshop', 'gainsWorkshopText']]

/** Why a buyer would use it beyond the price, what a shop and a workshop get, and how NESTRA earns. */
export function Gains({ go }: { go: Go }) {
  const { t, amount } = useLanguage()
  const values = { cost: amount(SHARED), whole: amount(WHOLE), n: UNUSED }
  return (
    <div className="panel gains" data-testid="gains">
      <h2>{t('gainsTitle')}</h2>
      <p>{t('gainsLead')}</p>
      <ul className="three">
        {GAINS.map(([what, text]) => <li key={what} className="box"><b>{t(what)}</b> <span>{t(text, values)}</span></li>)}
      </ul>
      <small>{t('gainsChecked')}</small>
      <details>
        <summary>{t('gainsOthers')}</summary>
        <div className="three others">
          {OTHERS.map(([who, what]) => <div key={who} className="box"><b>{t(who)}</b> <span>{t(what)}</span></div>)}
        </div>
        <small>{t('gainsFee')}</small>
      </details>
      <div className="actions"><button className="small" onClick={() => go('seller')}>{t('sellerSee')}</button></div>
    </div>
  )
}
