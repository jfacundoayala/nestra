import { expect, test, vi } from 'vitest'
import { countCalls, during, measured } from './timing'

vi.mock('../src/stellar/network', () => ({ network: { rpc: 'https://rpc.test' } }))
const { oldestLedger, server } = await import('../src/stellar/client')

const line = () => JSON.parse(vi.mocked(console.log).mock.calls.at(-1)![0] as string) as Record<string, unknown>

test('the calls and the time of each phase count for the question that made them, also with two at once', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  let clock = 0
  let before = (config: object) => config
  const client = { interceptors: { request: { use: (one: typeof before) => { before = one } } }, post: async (_: string) => { before({}); clock += 10.4 } }
  countCalls(client)
  await client.post('outside') // nobody is measuring it
  const ask = (calls: number) => measured(new Request('https://nestra.test/api/agents'), async () => {
    await during('prepare_ms', async () => { for (let i = 0; i < calls; i++) await client.post('inside') })
    return new Response('')
  })
  await ask(3)
  expect(line()).toMatchObject({ status: 200, rpc_count: 3, prepare_ms: 31, is_free_ms: 0, total_ms: 31 })
  await Promise.all([ask(2), ask(5)])
  expect(vi.mocked(console.log).mock.calls.slice(-2).map(([one]) => (JSON.parse(one as string) as { rpc_count: number }).rpc_count).sort()).toEqual([2, 5])
  expect(line().request_id).toMatch(/^[0-9a-f-]{36}$/)
  vi.restoreAllMocks()
})

test('a question that a busy network refuses counts each time it is asked', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.useFakeTimers()
  countCalls(server.httpClient)
  let asked = 0
  vi.stubGlobal('fetch', async () => (++asked < 3 ? new Response('', { status: asked === 1 ? 429 : 503 }) : Response.json({ jsonrpc: '2.0', id: 1, result: { oldestLedger: 5 } })))
  const answer = measured(new Request('https://nestra.test/api/agents'), async () => new Response(String(await oldestLedger())))
  await vi.advanceTimersByTimeAsync(5000)
  await answer
  expect([asked, line().rpc_count]).toEqual([3, 3])
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('one that fails leaves its line too, and the error goes on', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  await expect(measured(new Request('https://nestra.test/api/agents'), async () => { throw new Error('down') })).rejects.toThrow('down')
  expect(line()).toMatchObject({ status: 503 })
  vi.restoreAllMocks()
})
