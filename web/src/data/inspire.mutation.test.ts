import { afterEach, expect, test, vi } from 'vitest'
import { askIdeas } from './inspire'
import { answer, notSafe } from './wish'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
const SIZE = { w: 300, h: 200 }
const AI = { ideas: [{ titleEs: 'Portalápices', titleEn: 'Pen holder', howEs: 'Cuatro lados y una base.', howEn: 'Four sides and a base.', pieces: [{ w: 60, h: 60, count: 2 }, { w: 60, h: 40, count: 1 }] }] }
const reply = (ok: boolean, body: unknown = AI) => vi.fn(async (_url: string, _init?: RequestInit) => ({ ok, status: ok ? 200 : 503, json: async () => body }))

test('it asks the server with the material, the size and only what was said', async () => {
  const fetch = reply(true); vi.stubGlobal('fetch', fetch)
  await askIdeas('mdf', SIZE, false, {})
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(JSON.parse(String(fetch.mock.calls[0]![1]!.body))).toEqual({ material: 'mdf', w: 300, h: 200, noCuts: false })
  await askIdeas('mdf', SIZE, true, { purpose: 'gift' as never, question: 'algo lindo' })
  expect(JSON.parse(String(fetch.mock.calls[1]![1]!.body))).toEqual({ material: 'mdf', w: 300, h: 200, noCuts: true, purpose: 'gift', question: 'algo lindo' })
})

test('it waits 30 seconds at most', async () => {
  vi.stubGlobal('fetch', reply(true))
  const timeout = vi.spyOn(AbortSignal, 'timeout')
  await askIdeas('mdf', SIZE, false, {})
  expect(timeout).toHaveBeenCalledWith(30_000)
})

test('a server that fails is not read: the written ideas stay', async () => {
  vi.stubGlobal('fetch', reply(false)); vi.spyOn(console, 'warn').mockImplementation(() => {})
  const got = await askIdeas('mdf', SIZE, false, {})
  expect(got).toEqual(answer('mdf', SIZE, false, {}))
  vi.stubGlobal('fetch', reply(true))
  const withAi = await askIdeas('mdf', SIZE, false, {})
  expect(withAi).not.toEqual(got)
})

test('what is not safe is never sent to the AI', async () => {
  const fetch = reply(true); vi.stubGlobal('fetch', fetch)
  const wish = { question: 'cortar con laser' }
  expect(notSafe(answer('pvc', SIZE, false, wish).note)).toBe(true)
  expect(await askIdeas('pvc', SIZE, false, wish)).toEqual(answer('pvc', SIZE, false, wish))
  expect(fetch).not.toHaveBeenCalled()
})
