import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onMove } from '../address'
import { show, type Money } from '../purchase/money'
import { simulated } from '../stellar/network'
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
  /** The time of day of a moment of the contract, which counts in seconds. */
  clock: (seconds: number) => string
  /** A whole link, to send or to open the other version. A sheet that is on Stellar asks for `false`: its link never leads to the simulation. */
  link: (hash: string, simulation?: boolean) => string
  switchLanguage: () => void
}

const LanguageContext = createContext<Language | null>(null)

const KEY = 'nestra-language'
function chosen() {
  try { return localStorage.getItem(KEY) } catch { return null }
}
function choose(language: string) {
  try { localStorage.setItem(KEY, language) } catch { /* then only until the page closes */ }
  dropAsked()
}
/** The language the address asks for. */
const asked = () => new URLSearchParams(location.search).get('lang')
/** What the person taps wins over the link they came with, also after reloading. */
function dropAsked() {
  const address = new URL(location.href)
  address.searchParams.delete('lang')
  history.replaceState(history.state, '', address)
}
const isEnglish = (language: string) => !language.toLowerCase().startsWith('es')
/** `?lang=` wins; then the one they chose before. Without either it opens in English, whatever the browser speaks. */
const startsInEnglish = () => isEnglish(asked() ?? chosen() ?? 'en')

/** A whole link for somebody else. It opens in the language its sender reads and, if they asked for the simulation, in the simulation too. */
export const linkTo = (origin: string, hash: string, english: boolean, simulation: boolean) =>
  `${origin}/?${simulation ? 'simulation&' : ''}lang=${english ? 'en' : 'es'}${hash}`

/** The time of a date, and its day too when it is not today: a sheet can stay open for a week. */
export function clockOf(seconds: number, english: boolean, today = new Date()): string {
  const [when, language] = [new Date(seconds * 1000), english ? 'en' : 'es']
  const time = when.toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })
  if (when.toDateString() === today.toDateString()) return time
  const day = `${when.toLocaleDateString(language, { weekday: 'long' })} ${when.getDate()}`
  return english ? `${time} on ${day}` : `${time} del ${day}`
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [english, setEnglish] = useState(startsInEnglish)
  useEffect(() => { document.documentElement.lang = english ? 'en' : 'es' }, [english])
  // Back can lead to an address that still asks for the language they left.
  useEffect(() => onMove(() => { const lang = asked(); if (lang !== null && isEnglish(lang) !== english) dropAsked() }), [english])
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
      clock: (seconds) => clockOf(seconds, english),
      link: (hash, simulation = simulated) => linkTo(location.origin, hash, english, simulation),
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
