import { server } from '../src/stellar/client'
import { json, listSpots } from './agent-answers'
import { takeSpot } from './agent-order'
import { openPurchase } from './agent-purchase'
import { mayAsk } from './agent-server'
import { countCalls, measured } from './timing'

countCalls(server.httpClient)

/**
 * The door for AI agents: any of them can find the open spot and take it by
 * paying with x402. NESTRA has no agent of its own (docs/agents.md).
 *
 * This server decides nothing about the money. The payment goes to a mailbox
 * whose address comes from the order, and the contract checks what arrived. If
 * this server stopped halfway, anyone could finish the order by calling `enter`.
 */
/** Everything under /api/agents. */
export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url)
  // An agent that runs in a web page asks first whether it may send its payment.
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET', 'access-control-allow-headers': 'PAYMENT-SIGNATURE', 'access-control-max-age': '86400' } })
  // Someone checking that the link works. It prepares nothing.
  if (request.method === 'HEAD') return new Response(null, { headers: { 'content-type': 'application/json' } })
  if (request.method !== 'GET') return json(405, { error: 'Only GET' }, { allow: 'GET, HEAD, OPTIONS' })
  if (!mayAsk(request)) return json(429, { error: 'Too many requests. This request did not charge you anything. If you had already paid, open the same link in a minute: you will not pay twice.' }, { 'retry-after': '60' })
  try {
    if (url.pathname === '/api/agents') return await measured(request, async () => listSpots(url.origin, await openPurchase()))
    if (url.pathname === '/api/agents/order') return await takeSpot(request, url)
    return json(404, { error: 'Not found', start: `${url.origin}/api/agents` })
  } catch (error) {
    console.error(error)
    return json(503, { error: 'Stellar did not answer. Try again in a moment.' })
  }
}
