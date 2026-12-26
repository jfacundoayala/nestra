import { afterEach, expect, test, vi } from 'vitest'
import { alone, Elsewhere, whenFree } from './alone'

test('W8: only one tab acts at a time, and the other is told', async () => {
  let finish = () => {}
  const first = alone(() => new Promise<void>((done) => { finish = done }))
  let acted = false
  await expect(alone(async () => { acted = true }, 20)).rejects.toBeInstanceOf(Elsewhere)
  expect(acted).toBe(false)
  finish()
  await first
  await alone(async () => { acted = true }, 20)
  expect(acted).toBe(true)
})

test('W8: what fails in one tab does not leave the others waiting', async () => {
  await expect(alone(async () => { throw new Error('the network') })).rejects.toThrow('the network')
  await expect(alone(async () => {}, 20)).resolves.toBeUndefined()
})

test('who only wants to know whether somebody is acting is told when they end, and nobody waits for them', async () => {
  let finish = () => {}
  const acting = alone(() => new Promise<void>((done) => { finish = done }))
  const [told, gone]: string[][] = [[], []]
  whenFree(() => told!.push('free'))
  whenFree(() => gone!.push('free'))() // they left the screen
  await new Promise((done) => setTimeout(done, 20))
  expect(told).toEqual([])
  finish()
  await acting
  await alone(async () => {}, 20)
  expect([told, gone]).toEqual([['free'], []])
})

afterEach(() => vi.unstubAllGlobals())
test('with site data blocked the browser refuses the lock, and the work is done all the same and once', async () => {
  const request = vi.fn(async () => { throw new DOMException('The request was denied.', 'SecurityError') })
  vi.stubGlobal('navigator', { locks: { request } })
  const [work, tell] = [vi.fn(async () => {}), vi.fn()]
  await alone(work)
  expect(work).toHaveBeenCalledOnce()
  await expect(alone(async () => { throw new Error('the network') })).rejects.toThrow('the network')
  whenFree(tell)
  await vi.waitFor(() => expect(tell).toHaveBeenCalledOnce())
  whenFree(tell)() // they left the screen
  await new Promise((done) => setTimeout(done, 5))
  expect(tell).toHaveBeenCalledOnce()
})

test('what the work itself was denied is not a reason to do it again', async () => {
  const work = vi.fn(async () => { throw new DOMException('no', 'SecurityError') })
  await expect(alone(work, 20)).rejects.toThrow('no')
  expect(work).toHaveBeenCalledOnce()
})
