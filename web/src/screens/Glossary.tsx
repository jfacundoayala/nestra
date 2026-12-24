import type { Go } from '../App'
import { Page } from '../components/Basics'
import { WORDS } from '../data/words'
import { useLanguage } from '../i18n'

/** What each word of the page means. */
export function Glossary({ go }: { go: Go }) {
  const { t, pick } = useLanguage()
  return (
    <Page title={t('glossary')} back={() => go('home')}>
      <p>{t('glossaryLead')}</p>
      <div className="words">
        {WORDS.map(({ title, words }) => (
          <section key={title[1]}>
            <h2>{pick(title)}</h2>
            <dl>{words.map(({ word, means }) => <div key={word[1]}><dt>{pick(word)}</dt><dd>{pick(means)}</dd></div>)}</dl>
          </section>
        ))}
      </div>
    </Page>
  )
}
