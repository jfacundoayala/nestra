import { createServer, type Server } from 'node:http'
import { connect, type AddressInfo } from 'node:net'
import { afterEach, expect, test, vi } from 'vitest'
import { readBody } from './body'
import { toNode } from './node'

/** Bad requests, sent by hand to a real server. */
let server: Server | undefined
afterEach(() => { server?.closeAllConnections(); server?.close(); vi.restoreAllMocks() })

/** Starts a server and keeps how each request ended, because one that fails alone would stop the server on Vercel. */
async function serve(handle: (request: Request) => Promise<Response>) {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const ended: Promise<unknown>[] = []
  const run = toNode(handle)
  server = createServer((req, res) => { ended.push(run(req, res).then(() => 'fine', String)) })
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  const say = (text: string) => new Promise<string>((done) => {
    const line = connect(port, '127.0.0.1', () => line.write(text))
    line.once('data', (answer) => { done(String(answer)); line.destroy() })
  })
  return { port, say, ended }
}

test('a method or a host that the web does not know gets an answer', async () => {
  const handle = vi.fn(async () => new Response('hello'))
  const { say, ended } = await serve(handle)
  for (const odd of ['TRACE / HTTP/1.1\r\nHost: x\r\n\r\n', 'GET / HTTP/1.1\r\nHost: a b\r\n\r\n', 'POST / HTTP/1.1\r\nHost: a b\r\nContent-Length: 0\r\n\r\n'])
    expect(await say(odd), odd).toMatch(/^HTTP\/1\.1 400 .*\{"error":"That request cannot be read"\}/s)
  expect(handle).not.toHaveBeenCalled()
  expect(await say('GET / HTTP/1.1\r\nHost: x\r\n\r\n')).toMatch(/^HTTP\/1\.1 200 .*hello/s)
  expect(await Promise.all(ended)).toEqual(['fine', 'fine', 'fine', 'fine'])
})

test('an error nobody expected is told without saying anything of the server', async () => {
  const { say, ended } = await serve(async () => { throw new Error('C:/secret/path.ts') })
  const answer = await say('GET / HTTP/1.1\r\nHost: x\r\n\r\n')
  expect(answer).toMatch(/^HTTP\/1\.1 500 .*\{"error":"Something went wrong on our side"\}/s)
  expect(answer).not.toMatch(/secret|\.ts|\bat /)
  expect(await Promise.all(ended)).toEqual(['fine'])
})

test('somebody who leaves in the middle of a question breaks nothing', async () => {
  const { port, say, ended } = await serve(async (request) => new Response(String(await readBody(request))))
  await new Promise<void>((done) => {
    const line = connect(port, '127.0.0.1', () => line.write('POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 500\r\n\r\n{"mat'))
    line.on('close', () => done())
    setTimeout(() => line.destroy(), 50)
  })
  await vi.waitFor(() => expect(ended).toHaveLength(1))
  expect(await ended[0]).toBe('fine')
  expect(await say('POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\n\r\nhello')).toMatch(/hello/)
})

test.each([['/', '413'], ['/unread', 'nobody read it']])('what is left of a refused question does not hold up the next one on the same line: %s', async (path, first) => {
  const { port, ended } = await serve(async (request) => new Response(request.url.endsWith('/unread') ? 'nobody read it' : String(await readBody(request))))
  const heard = await new Promise<string>((done) => {
    let all = ''
    const line = connect(port, '127.0.0.1', () => line.write(`POST ${path} HTTP/1.1\r\nHost: x\r\nContent-Length: 3000000\r\n\r\n${' '.repeat(3_000_000)}GET /unread HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`))
    line.on('data', (part) => { all += part })
    line.on('close', () => done(all))
  })
  expect(heard).toMatch(new RegExp(`${first}.*nobody read it`, 's'))
  expect(await Promise.all(ended)).toEqual(['fine', 'fine'])
})

test('a question that is too long, or that never ends, is not waited for', async () => {
  const send = (body: BodyInit) => new Request('http://x', { method: 'POST', body, duplex: 'half' } as RequestInit)
  /** Sends a letter now and then, for ever. */
  const drip = () => new ReadableStream({ async pull(line) { await new Promise((done) => setTimeout(done, 5)); line.enqueue(new Uint8Array([32])) } })
  expect(await readBody(send('ñandú'))).toBe('ñandú')
  expect(await readBody(new Request('http://x'))).toBe('')
  expect(await readBody(send('x'.repeat(2_000)))).toHaveLength(2_000)
  expect(await readBody(send('x'.repeat(2_001)))).toBe(413)
  expect(await readBody(send(drip()), 2_000, 60)).toBe(408)
  expect(await readBody(send(new ReadableStream()), 2_000, 60)).toBe(408)
})
