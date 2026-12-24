import type { Go, Screen } from '../App'
import { Shops } from '../components/Rows'
import { Savings } from '../components/Savings'
import { Gains } from '../components/Gains'
import { StackArt } from '../components/StackArt'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'

const TILES: [Screen, string, TextKey][] = [['cut', 'Cut', 'cutTile'], ['bulk', 'Bulk', 'bulkTile'], ['explore', 'Explore', 'exploreTile'], ['inspire', 'Inspire', 'inspireTile']]

export function Home({ go }: { go: Go }) {
  const { t } = useLanguage()
  return (
    <>
      <div className="hero">
        <div>
          <h1>{t('title')} <em>{t('titleEnd')}</em></h1>
          <p>{t('lead')} {t('safe')}</p>
          <div className="actions">
            <button className="cta" onClick={() => go('last-spot')}>{t('enterAsEmily')}</button>
            <button className="outline" onClick={() => go('explore')}>{t('seeOpen')}</button>
          </div>
          <small className="notice">{t('playEmily')}</small>
        </div>
        <StackArt />
      </div>
      <section>
        {TILES.map(([to, name, text]) => (
          <button key={to} className={`tile ${to}`} onClick={() => go(to)}>
            <span className="line"><b>Nestra {name}</b><i aria-hidden="true">→</i></span>
            <span>{t(text)}</span>
          </button>
        ))}
      </section>
      <Savings go={go} />
      <Gains />
      <Shops go={go} short />
      <p className="motto">{t('motto')}</p>
    </>
  )
}
