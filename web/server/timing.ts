import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'

/**
 * What each question to the list of purchases cost, as one line of JSON in the server's log. Only times and counts
 * go there: no address, no key, no payment and nothing of what was asked. `rpc_count`: the questions to Stellar.
 * `joined`: it waited for a purchase that an earlier question was already looking for or preparing.
 */
export interface Timing { cache_hit: boolean; joined: boolean; is_free_ms: number; cache_read_ms: number; prepare_ms: number; rpc_count: number }
type Phase = 'is_free_ms' | 'cache_read_ms' | 'prepare_ms'

const current = new AsyncLocalStorage<Timing>()
/** The first question after this server started. */
let cold = true

/** Adds what this took to its phase. Outside a question that is being measured it only does the work. */
export async function during<T>(phase: Phase, work: () => Promise<T>): Promise<T> {
  const from = performance.now()
  try {
    return await work()
  } finally {
    const timing = current.getStore()
    if (timing) timing[phase] += performance.now() - from
  }
}
export const note = (what: Partial<Timing>) => { Object.assign(current.getStore() ?? {}, what) }

/** Counts each question that goes to Stellar, also when stellar/client.ts asks it again: every one that leaves passes here. */
export function countCalls(client: { interceptors: { request: { use: (before: (config: any) => any) => unknown } } }) {
  client.interceptors.request.use((config) => {
    const timing = current.getStore()
    if (timing) timing.rpc_count++
    return config
  })
}

/** Answers and writes the line, also when it went wrong. */
export async function measured(request: Request, work: () => Promise<Response>): Promise<Response> {
  const [from, cold_start] = [performance.now(), cold]
  cold = false
  const timing: Timing = { cache_hit: false, joined: false, is_free_ms: 0, cache_read_ms: 0, prepare_ms: 0, rpc_count: 0 }
  let status = 503
  try {
    const answer = await current.run(timing, work)
    status = answer.status
    return answer
  } finally {
    const line = { route: '/api/agents', request_id: request.headers.get('x-vercel-id') ?? randomUUID(), status, cold_start, ...timing, total_ms: performance.now() - from }
    console.log(JSON.stringify(line, (_, value) => (typeof value === 'number' ? Math.round(value) : value)))
  }
}
