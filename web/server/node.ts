import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'

type Handle = (request: Request) => Promise<Response>

/** Our functions speak the web's own Request and Response. This lets a Node server call them. */
export const toNode = (handle: Handle) => async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
  // Behind a hosting service the visitor's https is only known by this header.
  const protocol = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0]
  const body = req.method === 'POST' ? { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' } : {}
  const answer = await handle(new Request(`${protocol}://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers as Record<string, string>, ...body }))
  res.writeHead(answer.status, Object.fromEntries(answer.headers))
  if (answer.body) Readable.fromWeb(answer.body as never).pipe(res)
  else res.end()
}
