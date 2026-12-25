import { afterEach, expect, test, vi } from 'vitest'
import { handle } from './inspire'

const GOOD = { titleEs: 'Repisa', titleEn: 'Shelf', howEs: 'Lija.', howEn: 'Sand.', pieces: [{ w: 200, h: 100, count: 1 }] }
const post = (w: number, who: string) => new Request('http://x/api/inspire', { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': who }, body: JSON.stringify({ material: 'mdf', w, h: 200, noCuts: false }) })
afterEach(() => { vi.useRealTimers() })

test('Inspire asks the AI 200 times an hour at most, for everybody together', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const start = 3_600_000 * 1000
  vi.setSystemTime(start)
  const ask = async () => ({ ideas: [GOOD] })
  let w = 300
  for (let i = 0; i < 200; i++) expect((await handle(post(w++, 'ip' + (i % 40)), ask)).status).toBe(200)
  expect((await handle(post(w++, 'other'), ask)).status).toBe(429)
  vi.setSystemTime(start + 3_599_999)
  expect((await handle(post(w++, 'other'), ask)).status).toBe(429)
  vi.setSystemTime(start + 3_600_000)
  expect((await handle(post(w++, 'other'), ask)).status).toBe(200)
})
