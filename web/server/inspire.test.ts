import { afterEach, expect, test, vi } from 'vitest'
import { readIdeas } from '../src/data/ideas'
import { pictureOf } from '../src/data/inspire'
import { answer as shownFor } from '../src/data/wish'
import { gemini } from './gemini'
import { askGemini, askGroq, handle, provider } from './inspire'
import { draw, handle as picture } from './picture'

afterEach(() => { vi.unstubAllEnvs() })

const idea = (titleEs: string, pieces: unknown) => ({ titleEs, titleEn: `${titleEs} (en)`, howEs: 'Lija.', howEn: 'Sand.', pieces })
const GOOD = idea('Repisa', [{ w: 200, h: 100, count: 1 }])
const HUGE = idea('Mesa', [{ w: 900, h: 700, count: 1 }])
const TIGHT = idea('Justo', [{ w: 300, h: 200, count: 1 }]) // no room for the 10 mm edge
const post = (body: unknown, who = 'a') => new Request('http://x/api/inspire', { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': who }, body: JSON.stringify(body) })
const question = { material: 'mdf', w: 300, h: 200, noCuts: false }

test('an answer of the AI that says it was already read is read all the same', async () => {
  expect(readIdeas({ ideas: [{ ai: true, versions: [] }] }, true)).toEqual([])
})

test('I1: ideas of the AI that do not fit never get out', async () => {
  const answer = await handle(post(question), async () => ({ ideas: [HUGE, TIGHT, GOOD] }))
  expect(answer.status).toBe(200)
  const ideas = readIdeas(await answer.json())
  expect(ideas.map((i) => i.title[0])).toEqual(['Repisa'])
  // The screen completes the three with written ones.
  const shown = shownFor('mdf', question, false, {}, ideas).proposals.slice(0, 3)
  expect(shown.map(({ idea }) => !!idea.ai)).toEqual([true, false, false])
})

test('I9: an idea of the AI that puts PVC under a laser never gets out, and the question is not even asked', async () => {
  const laser = [{ ...GOOD, titleEs: 'Cartel', howEs: 'Cortalo con láser.' }, { ...GOOD, titleEs: 'Base', howEn: 'Laser-cut the base.' }, { ...GOOD, titleEs: 'Placa láser' }]
  const ask = vi.fn(async () => ({ ideas: [...laser, GOOD] }))
  const titles = async (body: object) => readIdeas(await (await handle(post(body, 'i9'), ask)).json()).map((i) => i.title[0])
  expect(await titles({ ...question, material: 'pvc' })).toEqual(['Repisa'])
  // MDF is cut with a laser every day.
  expect(await titles({ ...question, w: 302 })).toEqual(['Cartel', 'Base', 'Placa láser'])
  expect(ask).toHaveBeenCalledTimes(2)
  for (const asked of [{ ...question, material: 'pvc', question: '¿lo corto con láser?' }, { ...question, question: 'laser cut PVC' }, { ...question, question: 'laser cutting foam board' }, { ...question, material: 'pvc', question: '¿lo doblo con calor?' }, { ...question, material: 'pvc', question: 'a lunch box' }, { ...question, material: 'aluminium', question: 'a heat shield' }]) expect((await handle(post(asked, 'i9'), ask)).status).toBe(422)
  expect(ask).toHaveBeenCalledTimes(2)
})

test('I9: an idea of the AI that puts faux leather, tarpaulin or leather under a laser never gets out, and the AI is told how they are worked', async () => {
  const ask = vi.fn(async () => ({ ideas: [{ ...GOOD, titleEs: 'Bolso', howEs: 'Cortalo con láser.' }, GOOD] }))
  // The tests of this file share the forty questions of an hour, and these ones have their own.
  vi.resetModules()
  const { handle } = await import('./inspire')
  expect(readIdeas(await (await handle(post({ ...question, material: 'leather' }, 'soft'), ask)).json()).map((i) => i.title[0])).toEqual(['Repisa'])
  expect(readIdeas(await (await handle(post({ ...question, material: 'tarp' }, 'soft'), ask)).json()).map((i) => i.title[0])).toEqual(['Repisa'])
  for (const asked of [{ ...question, material: 'leather', question: 'laser cut it' }, { ...question, question: 'cortar cuerina con láser' }, { ...question, material: 'tarp', question: 'pistola de calor' }]) expect((await handle(post(asked, 'soft'), ask)).status).toBe(422)
  expect(ask).toHaveBeenCalledTimes(2)
  const { ai, sent } = fakeGemini({ type: 'text', text: JSON.stringify({ ideas: [GOOD] }) })
  await askGemini({ ...question, material: 'leather' }, ai)
  expect(sent[0]!.body.input).toBe('Material: Cow leather · 2 mm. Piece: 300 × 200 mm.')
  expect(sent[0]!.body.system_instruction).toMatch(/seam allowance\. Never use a laser on faux leather, tarpaulin or leather, and never heat faux leather or tarpaulin/)
})

test('the AI knows both new materials by their name', async () => {
  const { ai, sent } = fakeGemini({ type: 'text', text: JSON.stringify({ ideas: [GOOD] }) })
  for (const material of ['aluminium', 'pvc']) await askGemini({ ...question, material }, ai)
  expect(sent.map(({ body }) => body.input)).toEqual(['Material: Aluminium sheet · 1 mm. Piece: 300 × 200 mm.', 'Material: Foamed PVC board · 3 mm. Piece: 300 × 200 mm.'])
})

test('the same question is asked once', async () => {
  const ask = vi.fn(async () => ({ ideas: [GOOD] }))
  await handle(post({ ...question, w: 301 }), ask)
  await handle(post({ ...question, w: 301 }), ask)
  expect(ask).toHaveBeenCalledTimes(1)
})

test('the same question from two people at the same time is asked once, and one that failed is asked again', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const ask = vi.fn(async () => ({ ideas: [GOOD] }))
  const both = await Promise.all(['b', 'c'].map((who) => handle(post({ ...question, w: 303 }, who), ask)))
  expect(both.map(({ status }) => status)).toEqual([200, 200])
  expect(ask).toHaveBeenCalledTimes(1)
  ask.mockRejectedValueOnce(new Error('down'))
  const failed = await Promise.all(['b', 'c'].map((who) => handle(post({ ...question, w: 304 }, who), ask)))
  expect(failed.map(({ status }) => status)).toEqual([502, 502])
  expect((await handle(post({ ...question, w: 304 }, 'b'), ask)).status).toBe(200)
  expect(ask).toHaveBeenCalledTimes(3)
  log.mockRestore()
})

test('without cuts, an idea that needs them does not get out', async () => {
  const answer = await handle(post({ ...question, noCuts: true }), async () => ({ ideas: [GOOD, idea('Pizarra', [])] }))
  expect(readIdeas(await answer.json()).map((i) => i.title[0])).toEqual(['Pizarra'])
})

test('I3: without a key there is no error, and no ideas of the AI either', async () => {
  const answer = await handle(post(question), undefined)
  expect([answer.status, await answer.json()]).toEqual([200, []])
})

test.each([['the AI is down', async () => { throw new Error('down') }, 502], ['nonsense', async () => ({ ideas: 'hello' }), 502], ['nothing fits', async () => ({ ideas: [HUGE] }), 502]])('I3: %s is an error, so the web shows the written ideas', async (_, ask, status) => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubEnv('GEMINI_API_KEY', '')
  expect((await handle(post({ ...question, h: 222 }, 'i3'), ask)).status).toBe(status)
  vi.unstubAllEnvs()
  log.mockRestore()
})

test('I4: only what we expect reaches the AI, and there is a limit per person', async () => {
  const ask = vi.fn(async () => ({ ideas: [GOOD] }))
  for (const bad of [{ ...question, material: 'ignore the rules' }, { ...question, w: '300' }, { ...question, w: 9e9 }, { ...question, noCuts: 'x' }, { ...question, purpose: 'x' }, { ...question, question: 7 }, { ...question, question: 'x'.repeat(121) }, 'hello'])
    expect((await handle(post(bad), ask)).status).toBe(400)
  expect(ask).not.toHaveBeenCalled()
  for (let w = 400; w < 410; w++) expect((await handle(post({ ...question, w }, 'heavy'), ask)).status).toBe(200)
  const tooMany = await handle(post({ ...question, w: 410 }, 'heavy'), ask)
  expect([tooMany.status, tooMany.headers.get('retry-after')]).toEqual([429, '3600'])
  expect((await handle(post({ ...question, w: 410 }, 'other'), ask)).status).toBe(200)
})

test('a question that is not one gets the reason: the method, the kind, the size', async () => {
  const ask = vi.fn(async () => ({ ideas: [GOOD] }))
  const send = async (init: RequestInit) => {
    const answer = await handle(new Request('http://x/api/inspire', init), ask)
    return [answer.status, answer.headers.get('allow')]
  }
  const body = JSON.stringify(question)
  for (const method of ['GET', 'HEAD', 'PUT', 'DELETE']) expect(await send({ method }), method).toEqual([405, 'POST'])
  for (const type of ['text/plain', 'application/jsonx', 'multipart/form-data']) expect(await send({ method: 'POST', body, headers: { 'content-type': type } }), type).toEqual([415, null])
  expect(await send({ method: 'POST', body: ' '.repeat(2_001), headers: { 'content-type': 'application/json' } })).toEqual([413, null])
  expect(await send({ method: 'POST', body: '{"material":', headers: { 'content-type': 'application/json' } })).toEqual([400, null])
  expect(ask).not.toHaveBeenCalled()
  // The longest question the page can send, with every letter written as \\uXXXX, still goes in.
  const longest = JSON.stringify({ ...question, material: 'fibercement', w: 5000, h: 5000, purpose: 'study', question: 'ñ'.repeat(120) }).replaceAll('ñ', '\\u00f1')
  expect(await send({ method: 'POST', body: longest, headers: { 'content-type': 'Application/JSON; charset=utf-8', 'x-real-ip': 'long' } })).toEqual([200, null])
})

test('I4: the question goes out without personal data, and what is not safe is not even asked', async () => {
  const ask = vi.fn(async () => ({ ideas: [{ ...GOOD, like: 'box' }, { ...GOOD, titleEs: 'Otra', like: '../x' }] }))
  const ideas = await (await handle(post({ ...question, w: 333, purpose: 'gift', question: 'una caja para ana@mail.com, 3624123456' }, 'i4'), ask)).json()
  expect(ask).toHaveBeenCalledWith({ ...question, w: 333, purpose: 'gift', question: 'una caja para' })
  expect(ideas.map((one: { slug?: string }) => one.slug)).toEqual(['box', undefined])
  expect((await handle(post({ ...question, w: 333, question: 'una silla' }, 'i4'), ask)).status).toBe(422)
  expect(ask).toHaveBeenCalledTimes(1)
})

/** Gemini played by us: keeps what we send and answers `step`. */
function fakeGemini(content: unknown) {
  const sent: { url: string; body: Record<string, any> }[] = []
  const ai = gemini({
    apiKey: 'test',
    httpOptions: {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init)
        sent.push({ url: request.url, body: await request.json() })
        return Response.json({ id: 'i', object: 'interaction', status: 'completed', created: '2026-12-23T00:00:00Z', updated: '2026-12-23T00:00:00Z', steps: [{ type: 'model_output', content: [content] }] })
      },
    },
  })
  return { ai, sent }
}

test('I4: Gemini gets only the material, the size and the wish, does not keep it, and we read its answer', async () => {
  const { ai, sent } = fakeGemini({ type: 'text', text: JSON.stringify({ ideas: [GOOD] }) })
  expect(readIdeas(await askGemini(question, ai))).toHaveLength(1)
  expect(sent[0]!.url).toMatch(/^https:\/\/generativelanguage\.googleapis\.com\//)
  await askGemini({ ...question, purpose: 'gift', question: 'una "caja"' }, ai)
  expect(sent[1]!.body.input).toBe('Material: MDF · 3 mm. Piece: 300 × 200 mm. It is for a gift. What they want: "una \\"caja\\""')
  expect(sent[0]!.body).toMatchObject({ input: 'Material: MDF · 3 mm. Piece: 300 × 200 mm.', store: false, response_format: { mime_type: 'application/json' } })
})

/** Groq played by us: keeps what we send and answers what we say. */
function fakeGroq(answer: () => Response) {
  const sent: { url: string; headers: Headers; body: Record<string, any> }[] = []
  const send = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({ url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) })
    return answer()
  }) as unknown as typeof fetch
  return { send, sent }
}
const groqSays = (content: string, finish_reason = 'stop') => () => Response.json({ choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason }] })

test('I4: Groq gets the same question and the same strict schema, and we read its answer', async () => {
  vi.stubEnv('GROQ_API_KEY', 'test-groq')
  const { send, sent } = fakeGroq(groqSays(JSON.stringify({ ideas: [GOOD] })))
  expect(readIdeas(await askGroq({ ...question, purpose: 'gift', question: 'una "caja"' }, send))).toHaveLength(1)
  const { url, headers, body } = sent[0]!
  expect(url).toBe('https://api.groq.com/openai/v1/chat/completions')
  expect(headers.get('authorization')).toBe('Bearer test-groq')
  expect(body.messages.map((one: { role: string }) => one.role)).toEqual(['system', 'user'])
  // Nobody is told to cut glass at home.
  expect(body.messages[0].content).toMatch(/Glass, stone, tile, fiber cement and aluminium are cut by the shop and never at home/)
  expect(body.messages[0].content).toMatch(/aluminium sheet is cut with a guillotine and its edges are sharp: say to file them with gloves on/)
  // And nobody is told to put PVC under a laser.
  expect(body.messages[0].content).toMatch(/Never cut PVC with a laser and never heat it, because it gives off toxic gases \(chlorine and hydrogen chloride\)/)
  expect(body.messages[0].content).toMatch(/craft knife and a metal ruler and glued with PVC adhesive/)
  expect(body.messages[1].content).toBe('Material: MDF · 3 mm. Piece: 300 × 200 mm. It is for a gift. What they want: "una \\"caja\\""')
  expect(body.response_format).toMatchObject({ type: 'json_schema', json_schema: { strict: true, schema: { required: ['ideas'], additionalProperties: false } } })
  expect(JSON.stringify(body)).not.toContain('test-groq')
})

test.each<[string, () => Response]>([
  ['malformed JSON', groqSays('{"ideas": [')],
  ['a cut answer', groqSays(JSON.stringify({ ideas: [GOOD] }), 'length')],
  ['an empty body', () => Response.json({})],
  ['an HTTP error', () => Response.json({ error: { message: 'Internal error' } }, { status: 500 })],
])('I3: with Groq, %s is an error, so the web shows the written ideas', async (_, answer) => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubEnv('GROQ_API_KEY', 'test-groq')
  const { send } = fakeGroq(answer)
  await expect(askGroq(question, send)).rejects.toThrow()
  const reply = await handle(post({ ...question, h: 233 }, 'groq'), (asked) => askGroq(asked, send))
  expect([reply.status, await reply.json()]).toEqual([502, { error: 'The AI did not answer' }])
  // The key is never written down, not even in the log.
  expect(JSON.stringify(log.mock.calls)).not.toContain('test-groq')
  log.mockRestore()
})

test('I3: when Groq has no room for us, the page gets no error and shows the written ideas', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubEnv('GROQ_API_KEY', 'test-groq')
  const { send } = fakeGroq(() => Response.json({ error: { message: 'Rate limit reached' } }, { status: 429, headers: { 'retry-after': '7' } }))
  const ask = (asked: Parameters<typeof askGroq>[0]) => askGroq(asked, send)
  const reply = await handle(post({ ...question, h: 235 }, 'groq'), ask)
  expect([reply.status, await reply.json()]).toEqual([200, []])
  // It is not remembered as an answer: the next question asks again.
  await handle(post({ ...question, h: 235 }, 'groq'), ask)
  expect(send).toHaveBeenCalledTimes(2)
  log.mockRestore()
})

test('I3: without the key of Groq nothing is sent, and the page gets no error', async () => {
  vi.stubEnv('GROQ_API_KEY', '')
  vi.stubEnv('GEMINI_API_KEY', '')
  const { send } = fakeGroq(groqSays('{}'))
  await expect(askGroq(question, send)).rejects.toThrow('no key')
  expect(send).not.toHaveBeenCalled()
  expect(provider()).toBeUndefined()
  const reply = await handle(post({ ...question, h: 234 }, 'groq'))
  expect([reply.status, await reply.json()]).toEqual([200, []])
})

test('Groq is a second option: Gemini stays first unless Groq is chosen or is the only key', () => {
  vi.stubEnv('GEMINI_API_KEY', '')
  vi.stubEnv('GROQ_API_KEY', 'test-groq')
  expect(provider()).toBe(askGroq)
  vi.stubEnv('GEMINI_API_KEY', 'test')
  expect(provider()).toBe(askGemini)
  vi.stubEnv('INSPIRE_PROVIDER', 'groq')
  expect(provider()).toBe(askGroq)
  vi.stubEnv('GROQ_API_KEY', '')
  expect(provider()).toBe(askGemini)
})

test('by default nothing is paid: no idea offers a picture, and asking for one gets none', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'test')
  const [one] = readIdeas(await (await handle(post({ ...question, w: 500 }, 'free'), async () => ({ ideas: [GOOD] }))).json())
  expect(one!.seal).toBeUndefined()
  expect((await picture(new Request('http://x/api/picture'))).status).toBe(503)
  vi.unstubAllEnvs()
})

const JPEG = { data: Buffer.from('a picture').toString('base64'), type: 'image/jpeg' }
/** Asks for an idea, as the web does, and gives back the address of its picture. */
async function pictureAddress(w: number, changes: Record<string, string> = {}) {
  vi.stubEnv('GEMINI_API_KEY', 'test')
  vi.stubEnv('INSPIRE_PICTURES', 'on')
  const [one] = readIdeas(await (await handle(post({ ...question, w }, `p${w}`), async () => ({ ideas: [idea(`Repisa ${w}`, GOOD.pieces)] }))).json())
  return `http://x${pictureOf('mdf', one!)}`.replace(/\?.*/, (query) => `?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(query)), ...changes })}`)
}
const get = (url: string, who = 'a') => new Request(url, { headers: { 'x-real-ip': who } })

test('I5: a picture is made once, and the hosting may keep it', async () => {
  const paint = vi.fn(async () => JPEG)
  const url = await pictureAddress(501)
  const first = await picture(get(url), paint)
  expect([first.status, first.headers.get('content-type'), await first.text()]).toEqual([200, 'image/jpeg', 'a picture'])
  expect(first.headers.get('cache-control')).toContain('s-maxage')
  await picture(get(url, 'b'), paint)
  expect(paint).toHaveBeenCalledTimes(1)
  expect((await picture(new Request(url, { method: 'POST' }), paint)).headers.get('allow')).toBe('GET')
  // Each one costs money, so two who tap at the same time get the same one.
  const other = await pictureAddress(503)
  await Promise.all([picture(get(other), paint), picture(get(other, 'b'), paint)])
  expect(paint).toHaveBeenCalledTimes(2)
})

test.each<Record<string, string>>([{ title: 'Something else' }, { how: 'Something else' }, { material: 'acrylic' }, { seal: '' }, { seal: 'x'.repeat(43) }])('I4: no picture of what Inspire did not propose: %o', async (change) => {
  const paint = vi.fn(async () => JPEG)
  expect((await picture(get(await pictureAddress(502, change)), paint)).status).toBe(403)
  expect(paint).not.toHaveBeenCalled()
})

test('I5: five new pictures a day per person, and a failure is not kept', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const failed = await picture(get(await pictureAddress(510), 'heavy'), async () => { throw new Error('down') })
  expect([failed.status, failed.headers.get('cache-control')]).toEqual([502, 'no-store'])
  for (let w = 511; w < 515; w++) expect((await picture(get(await pictureAddress(w), 'heavy'), async () => JPEG)).status).toBe(200)
  const tooMany = await picture(get(await pictureAddress(515), 'heavy'), async () => JPEG)
  expect([tooMany.status, tooMany.headers.get('retry-after')]).toEqual([429, '86400'])
  log.mockRestore()
})

test('I4: for the picture, Gemini gets only the idea and the material', async () => {
  const { ai, sent } = fakeGemini({ type: 'image', data: JPEG.data, mime_type: 'image/jpeg' })
  expect(await draw({ material: 'mdf', title: 'Shelf', how: 'Sand.' }, ai)).toEqual(JPEG)
  expect(sent[0]!.body).toMatchObject({ store: false, response_format: { type: 'image', image_size: '1K' } })
  expect(sent[0]!.body.input).toContain('Shelf')
})
