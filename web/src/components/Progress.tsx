import { useLanguage } from '../i18n'
import type { Doing } from '../purchase/doing'

/** The step and the operation under way, in one line. Until somebody says which one, only that it goes on. */
export function useProgress() {
  const { t, amount } = useLanguage()
  return (doing?: Doing) => {
    if (!doing) return t('caseRunning')
    const { what, values = {}, n, all } = doing
    const said = t(what, Object.fromEntries(Object.entries(values).map(([name, value]) => [name, typeof value === 'bigint' ? amount(value) : value])))
    return all > 1 ? `${t('caseStep', { n, all })} · ${said}` : said
  }
}

/**
 * What a long wait is doing, outside a part of the page that is already read aloud. The line is always there,
 * empty when nothing is under way, because a screen reader only follows a place that was there before the words.
 */
export function Progress({ doing }: { doing?: Doing }) {
  const { english } = useLanguage()
  const say = useProgress()
  // In the other language it is another place, so nobody hears the same step twice.
  return <small key={`${english}`} className="notice doing" role="status">{doing && <span data-testid="doing">{say(doing)}</span>}</small>
}
