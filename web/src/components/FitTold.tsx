import type { Fit } from '../data/fit'
import { FIT_TEXT } from '../data/fit'
import { useLanguage } from '../i18n'

const WHY = { fits: undefined, turned: 'fitTurnWhy', check: 'fitCheckWhy', no: 'fitNoWhy' } as const

/**
 * Whether the pieces brought from Cut go in the free place of the offer on screen, and why. The same words on every screen.
 * `drawn` is for a screen that draws them on the sheet. An offcut is paid whole, so it has no spot to speak of.
 */
export function FitTold({ state, drawn, offcut }: { state: Fit; drawn?: boolean; offcut?: boolean }) {
  const { t } = useLanguage()
  const why = WHY[state]
  return (
    <div className="box fit-told" data-testid="fit">
      <span>{t('fitTitle')} <b className={`fit ${state}`}>{t(FIT_TEXT[state])}</b></span>
      {drawn && <small>{t('fitDrawn')}</small>}
      {why && <small>{t(why)}</small>}
      <small>{!offcut && `${t('fitWholeSpot')} `}{t('fitWorkshop')}</small>
    </div>
  )
}
