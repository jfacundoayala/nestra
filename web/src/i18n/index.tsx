import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { show, type Money } from '../purchase/money'
import { TEXTS, type TextKey } from './texts'

type Values = Record<string, string | number>
interface Language {
  english: boolean
  t: (key: TextKey, values?: Values) => string
  /** From what comes with both languages, the one in use. */
  pick: <T>(both: readonly [T, T]) => T
  amount: (value: Money) => string
  /** Argentine pesos, for the prices of real shops and Lucía's own purchase. */
  pesos: (value: number) => string
  percent: (value: number) => string
  switchLanguage: () => void
}

const LanguageContext = createContext<Language | null>(null)

const KEY = 'nestra-language'
function chosen() {
  try { return localStorage.getItem(KEY) } catch { return null }
}
function choose(language: string) {
  try { localStorage.setItem(KEY, language) } catch { /* then only until the page closes */ }
  // What the person taps wins over the link they came with, also after reloading.
  const address = new URL(location.href)
  address.searchParams.delete('lang')
  history.replaceState(history.state, '', address)
}
/** `?lang=` wins; then the one they chose before; without either, the language of the browser. */
const startsInEnglish = () =>
  !(new URLSearchParams(location.search).get('lang') ?? chosen() ?? navigator.language).toLowerCase().startsWith('es')

/** A link to this same site that keeps the language the visitor came with, if the address says one. */
export function here(hash: string, simulation = false): string {
  const lang = new URLSearchParams(location.search).get('lang')
  const asked = [simulation && 'simulation', lang && `lang=${encodeURIComponent(lang)}`].filter(Boolean).join('&')
  return `/${asked && `?${asked}`}${hash}`
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [english, setEnglish] = useState(startsInEnglish)
  useEffect(() => { document.documentElement.lang = english ? 'en' : 'es' }, [english])
  const language = useMemo<Language>(() => {
    const mark = english ? '.' : ','
    return {
      english,
      t: (key, values = {}) =>
        TEXTS[key][english ? 1 : 0].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? '')),
      pick: (both) => both[english ? 1 : 0],
      amount: (value) => `${show(value, mark)}\u00a0USDC`,
      pesos: (value) => (english ? `ARS\u00a0${value.toLocaleString('en-US')}` : `$\u00a0${value.toLocaleString('es-AR')}`),
      percent: (value) => `${value.toFixed(1).replace('.', mark)}${english ? '%' : ' %'}`,
      switchLanguage: () => { choose(english ? 'es' : 'en'); setEnglish(!english) },
    }
  }, [english])
  return <LanguageContext value={language}>{children}</LanguageContext>
}

export function useLanguage(): Language {
  const language = useContext(LanguageContext)
  if (!language) throw new Error('useLanguage needs LanguageProvider')
  return language
}
