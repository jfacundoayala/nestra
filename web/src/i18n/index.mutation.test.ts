import { afterEach, expect, test, vi } from 'vitest'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

async function speak(search: string) {
  const href = 'https://nestra.test/' + search
  vi.stubGlobal('location', { search, href, origin: 'https://nestra.test', hash: '' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  const { LanguageProvider, useLanguage } = await import('./index')
  let got: ReturnType<typeof useLanguage> | undefined
  const Probe = () => { got = useLanguage(); return null }
  renderToString(createElement(LanguageProvider, null, createElement(Probe)))
  return { got: got!, useLanguage }
}

test('?lang=es opens in Spanish and ?lang=en in English', async () => {
  const es = (await speak('?lang=es')).got
  expect(es.english).toBe(false)
  expect(es.pick(['uno', 'one'])).toBe('uno')
  expect(es.percent(12.34)).toBe('12,3 %')
  vi.resetModules()
  const en = (await speak('?lang=en')).got
  expect(en.english).toBe(true)
  expect(en.pick(['uno', 'one'])).toBe('one')
  expect(en.percent(12.34)).toBe('12.3%')
  expect(en.t('home')).not.toBe(es.t('home'))
})

test('a text with a value nobody gave leaves it empty, never "undefined"', async () => {
  const { got } = await speak('?lang=en')
  expect(got.t('caseStep' as never)).not.toContain('undefined')
  expect(got.t('caseStep' as never, { n: 2, all: 3 })).toContain('2')
})

test('without the provider it says what is missing', async () => {
  const { useLanguage } = await speak('?lang=en')
  const Alone = () => { useLanguage(); return null }
  expect(() => renderToString(createElement(Alone))).toThrow('useLanguage needs LanguageProvider')
})
