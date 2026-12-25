import { expect, test, vi } from 'vitest'

vi.mock('./agent-answers', () => ({ json: (status: number, body: unknown) => new Response(JSON.stringify(body), { status }), listSpots: () => new Response('') }))
vi.mock('./agent-order', () => ({ takeSpot: async () => { throw new Error('down') } }))
vi.mock('./agent-purchase', () => ({ openPurchase: async () => { throw new Error('down') } }))
vi.mock('./agent-server', () => ({ mayAsk: () => true }))
const { handle } = await import('./agents')

test('when Stellar does not answer the door says so with 503, for the list and for an order', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect((await handle(new Request('https://nestra.test/api/agents'))).status).toBe(503)
  expect((await handle(new Request('https://nestra.test/api/agents/order?purchase=5'))).status).toBe(503)
})
