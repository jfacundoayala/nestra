import { afterEach, expect, test, vi } from 'vitest'
import { readIdeas } from '../src/data/ideas'
import { askGroq, handle } from './inspire'

afterEach(() => { vi.unstubAllEnvs() })

const idea = (w: number) => ({ titleEs: 'Repisa', titleEn: 'Shelf', howEs: 'Lijá.', howEn: 'Sand.', pieces: [{ w, h: 100, count: 1 }], like: 'none' })
const GOOD = idea(200)
const HUGE = idea(900)
const post = (body: unknown) => new Request('http://x/api/inspire', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

function fakeGroq(answer: () => Response) {
  const sent: { messages: { content: string }[]; response_format: unknown }[] = []
  const send = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)))
    return answer()
  }) as unknown as typeof fetch
  return { send, sent }
}
const groqSays = (content: string, finish_reason = 'stop') => () => Response.json({ choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason }] })

const rack = { material: 'mdf', noCuts: false, w: 460, h: 304, question: 'A compact desktop rack for five architectural material samples and a label strip.' }

test('Groq 400 identifies a rejected parameter without logging the wish or provider message', async () => {
  vi.stubEnv('GROQ_API_KEY', 'test-groq')
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const { send } = fakeGroq(() => Response.json({ error: {
      type: 'invalid_request_error', code: 'unsupported_parameter', param: 'reasoning_effort',
      message: rack.question, failed_generation: 'test-groq',
    } }, { status: 400 }))
    const reply = await handle(post(rack), q => askGroq(q, send))
    expect([reply.status, await reply.json()]).toEqual([502, { error: 'The AI did not answer' }])
    expect(send).toHaveBeenCalledTimes(1)
    expect(log.mock.calls).toEqual([['Groq answered 400 type=invalid_request_error code=unsupported_parameter param=reasoning_effort']])
  } finally { log.mockRestore() }
})

test.each([
  () => Response.json({ error: { type: rack.question, code: 'test-groq', param: 'private' } }, { status: 400 }),
  () => new Response('bad gateway', { status: 400 }),
])('unknown Groq failures stay private and are not retried', async answer => {
  vi.stubEnv('GROQ_API_KEY', 'test-groq')
  const { send } = fakeGroq(answer)
  await expect(askGroq(rack, send)).rejects.toThrow(/^Groq answered 400 type=unknown code=unknown param=unknown$/)
  expect(send).toHaveBeenCalledTimes(1)
})

test('only a JSON validation failure retries once with fewer ideas, same schema and deadline', async () => {
  vi.stubEnv('GROQ_API_KEY', 'test-groq')
  const invalid = () => Response.json({ error: { code: 'json_validate_failed' } }, { status: 400 })
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    let first = true
    const { send, sent } = fakeGroq(() => {
      if (!first) return groqSays(JSON.stringify({ ideas: [HUGE, GOOD] }))()
      first = false
      return invalid()
    })
    const reply = await handle(post(rack), q => askGroq(q, send))
    expect(reply.status).toBe(200)
    expect(readIdeas(await reply.json()).map(i => i.title[0])).toEqual(['Repisa'])
    expect(sent).toHaveLength(2)
    expect(sent[1]!.messages[0]!.content).toContain('Give 2 different ideas')
    expect(sent[1]!.response_format).toEqual(sent[0]!.response_format)
    const calls = vi.mocked(send).mock.calls
    expect(calls[1]![1]!.signal).toBe(calls[0]![1]!.signal)
    const failed = fakeGroq(invalid)
    await expect(askGroq(rack, failed.send)).rejects.toThrow('code=json_validate_failed')
    expect(failed.sent).toHaveLength(2)
  } finally { log.mockRestore() }
})
