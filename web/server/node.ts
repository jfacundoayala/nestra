import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'

type Handle = (request: Request) => Promise<Response>

const refuse = (status: number, error: string) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } })

/** What arrived, in the web's own words. Nothing when it cannot be said in them: a method like TRACE, or a host that is not one. */
function requestOf(req: IncomingMessage): Request | undefined {
  // Behind a hosting service the visitor's https is only known by this header.
  const protocol = String(req.headers['x-forwarded-proto'] ?? 'http').split(',')[0]
  const body = req.method === 'POST' ? { body: Readable.toWeb(req) as ReadableStream, duplex: 'half' } : {}
  try {
    return new Request(`${protocol}://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers as Record<string, string>, ...body })
  } catch { /* told as a bad request */ }
}

/**
 * Our functions speak the web's own Request and Response. This lets a Node server call them.
 * Every request gets an answer. Vercel stops a server where an error was left alone, and its counts of uses would start again.
 */
export const toNode = (handle: Handle) => async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
  const request = requestOf(req)
  const answer = request
    ? await handle(request).catch((error: unknown) => {
      console.error(error)
      return refuse(500, 'Something went wrong on our side')
    })
    : refuse(400, 'That request cannot be read')
  if (res.destroyed) return // they left before the answer
  res.writeHead(answer.status, Object.fromEntries(answer.headers))
  if (answer.body) Readable.fromWeb(answer.body as never).pipe(res)
  else res.end()
  // What nobody read of a refused question is thrown away. Left there, the next request on the same line would wait for ever.
  request?.body?.pipeTo(new WritableStream()).catch(() => {})
}
