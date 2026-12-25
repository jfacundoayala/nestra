import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { LONGEST } from '../src/data/wish'
import { askGemini, askGroq, handle } from './inspire'

const GOOD = { titleEs: 'Repisa', titleEn: 'Shelf', howEs: 'Lija.', howEn: 'Sand.', pieces: [{ w: 200, h: 100, count: 1 }] }
const post = (body: unknown, who = 'a') => new Request('http://x/api/inspire', { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': who }, body: typeof body === 'string' ? body : JSON.stringify(body) })
const question = { material: 'mdf', w: 300, h: 200, noCuts: false }
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

// First, so that nothing else is remembered yet.
test('up to 500 different questions are remembered, and the 501st starts the memory over', async () => {
  const ask = vi.fn(async () => ({ ideas: [GOOD] }))
  let hour = 0
  const asked = async (w: number, n: number) => {
    if (n % 150 === 0) vi.setSystemTime(++hour * 3_600_000)
    return handle(post({ ...question, w: 1000 + w }, 'ip' + (n % 50)), ask)
  }
  for (let i = 0; i < 500; i++) expect((await asked(i, i)).status).toBe(200)
  expect(ask).toHaveBeenCalledTimes(500)
  await asked(0, 501)
  expect(ask).toHaveBeenCalledTimes(500)
  await asked(500, 502)
  expect(ask).toHaveBeenCalledTimes(501)
  await asked(0, 503)
  expect(ask).toHaveBeenCalledTimes(502)
})

test('a remembered answer comes back with 200', async () => {
  const ask = async () => ({ ideas: [GOOD] })
  expect((await handle(post({ ...question, w: 299 }, 'z'), ask)).status).toBe(200)
  expect((await handle(post({ ...question, w: 299 }, 'z'), ask)).status).toBe(200)
})

test('sides go from 20 to 5000 mm', async () => {
  for (const w of [20, 5000]) expect((await handle(post({ ...question, w }), undefined)).status, String(w)).toBe(200)
  for (const w of [19, 5001]) expect((await handle(post({ ...question, w }), undefined)).status, String(w)).toBe(400)
})

test('the wish may have exactly the longest length, and not one more', async () => {
  expect((await handle(post({ ...question, question: 'a'.repeat(LONGEST) }), undefined)).status).toBe(200)
  expect((await handle(post({ ...question, question: 'a'.repeat(LONGEST + 1) }), undefined)).status).toBe(400)
})

test('only a POST with JSON is taken', async () => {
  expect((await handle(new Request('http://x/api/inspire', { method: 'GET', headers: { 'content-type': 'application/json' } }), undefined)).status).toBe(405)
  expect((await handle(new Request('http://x/api/inspire', { method: 'POST', body: JSON.stringify(question) }), undefined)).status).toBe(415)
})

test('a body of 2000 bytes is read and a longer one is not', async () => {
  const base = JSON.stringify(question)
  const exact = base.slice(0, -1) + ' '.repeat(2000 - base.length) + '}'
  expect(exact).toHaveLength(2000)
  expect((await handle(post(exact), undefined)).status).toBe(200)
  const longer = base.slice(0, -1) + ' '.repeat(2001 - base.length) + '}'
  expect((await handle(post(longer), undefined)).status).toBe(413)
})

test('Gemini gets its model, a strict schema, 8000 tokens and 25 seconds, and a stop is an error', async () => {
  const sent: { body: Record<string, any>; options: Record<string, any> }[] = []
  let status = 'completed'
  const ai = { interactions: { create: async (body: Record<string, any>, options: Record<string, any>) => { sent.push({ body, options }); return { status, output_text: JSON.stringify({ ideas: [GOOD] }) } } } }
  await askGemini(question, ai as never)
  const { body, options } = sent[0]!
  expect(body.model).toBe('gemini-4-hydrogen')
  expect(body.generation_config.max_output_tokens).toBe(8000)
  expect(options.timeout_ms).toBe(25_000)
  const schema = body.response_format.schema
  expect(schema.additionalProperties).toBe(false)
  expect(schema.properties.ideas.items.additionalProperties).toBe(false)
  expect(schema.properties.ideas.items.properties.pieces.items.additionalProperties).toBe(false)
  status = 'incomplete'
  await expect(askGemini(question, ai as never)).rejects.toThrow('the AI stopped: incomplete')
})

test('Groq gets its model, no reasoning, 4000 tokens and 25 seconds, and an error status is an error', async () => {
  vi.stubEnv('GROQ_API_KEY', 'test-key')
  const timeout = vi.spyOn(AbortSignal, 'timeout')
  const bodies: Record<string, unknown>[] = []
  let ok = true
  const send = async (_: unknown, init: { body: string }) => {
    bodies.push(JSON.parse(init.body))
    return { ok, status: ok ? 200 : 500, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ ideas: [GOOD] }) } }] }) }
  }
  await askGroq(question, send as never)
  expect(bodies[0]).toMatchObject({ model: 'openai/gpt-oss-120b', include_reasoning: false, max_completion_tokens: 4000 })
  expect(timeout).toHaveBeenCalledWith(25_000)
  ok = false
  await expect(askGroq(question, send as never)).rejects.toThrow('Groq answered 500')
})
