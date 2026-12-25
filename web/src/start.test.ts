import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

/** Everything the page needs before it draws the home: the imports from main.tsx, and theirs. `import()` is not followed, because that is what arrives later. */
function startsWith(file: string, found = new Set<string>()): Set<string> {
  if (found.has(file)) return found
  found.add(file)
  const code = readFileSync(new URL(file, import.meta.url), 'utf8')
  for (const [, from, alone] of code.matchAll(/^(?:(?:import|export)\s(?!type\b)[^'"]*?from\s+'([^']+)'|import\s+'([^']+)')/gm)) {
    const name = (from ?? alone)!
    if (!name.startsWith('.')) { found.add(name); continue }
    const path = new URL(name, new URL(file, import.meta.url))
    const real = ['', '.ts', '.tsx', '/index.tsx'].map((end) => path.href + end).find((one) => /\.\w+$/.test(one) && existsSync(new URL(one)))
    if (real && /\.tsx?$/.test(real)) startsWith(real, found)
  }
  return found
}
const start = [...startsWith('./main.tsx')].map((one) => one.replace(/.*\/src\//, ''))

test('the home starts without the library of Stellar', () => {
  // So that this says something: these two do come with the page.
  expect(start).toEqual(expect.arrayContaining(['screens/Home.tsx', 'react-dom/client']))
  expect(start.filter((one) => /^@|smart-account|stellar\/(?!network)/.test(one))).toEqual([])
})

test('no other screen, and none of the ideas of Inspire, comes with the home', () => {
  expect(start.filter((one) => one.startsWith('screens/'))).toEqual(['screens/Home.tsx'])
  expect(start).not.toContain('data/ideas.ts')
})

test('the screen of the main button is the first to arrive after the home', () => {
  const app = readFileSync(new URL('./App.tsx', import.meta.url), 'utf8')
  expect(app.match(/late\(\(\) => import\('\.\/screens\/(\w+)'/)![1]).toBe('LastSpot')
})
