import { useLanguage } from '../i18n'

/** One of the two equal pieces of the isotype (public/icon.svg). The other is the same one turned around. */
const PIECE = 'M24 0H256V76H120V132H24Z'

/** The two pieces of the isotype come together once, next to the words that say so. With reduced motion they are together from the start. */
export function Fitted() {
  const { t } = useLanguage()
  return (
    <span className="fitted">
      <svg viewBox="0 0 256 224" aria-hidden="true"><path d={PIECE} /><g transform="rotate(180 128 112)"><path d={PIECE} /></g></svg>
      {t('sheetReady')}
    </span>
  )
}
