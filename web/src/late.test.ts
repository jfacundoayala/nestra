import { expect, test, vi } from 'vitest'
import { late, once, warm } from './late'

test('a file is asked for once, however many times it is wanted', async () => {
  let times = 0
  const bring = once(async () => ++times)
  expect(await Promise.all([bring(), bring(), bring()])).toEqual([1, 1, 1])
  expect(await bring()).toBe(1)
})

test('a file that did not arrive is asked for again the next time', async () => {
  let times = 0
  const bring = once(async () => { if (++times === 1) throw new Error('offline'); return times })
  await expect(bring()).rejects.toThrow('offline')
  expect(await bring()).toBe(2)
  expect(await bring()).toBe(2)
})

test('two that wait for the same file hear the same failure, and it is asked for once', async () => {
  let times = 0
  const bring = once(async () => { times++; throw new Error('offline') })
  const [one, two] = await Promise.allSettled([bring(), bring()])
  expect([one.status, two.status, times]).toEqual(['rejected', 'rejected', 1])
})

test('the screens nobody opened come one after another, and one that fails does not stop the rest', async () => {
  const asked: string[] = []
  const arrive: Record<string, () => void> = {}
  const file = (name: string, fails = false) => late(() => new Promise<() => null>((done, fail) => {
    asked.push(name)
    arrive[name] = fails ? () => fail(new Error('offline')) : () => done(() => null)
  }))
  file('one')
  file('two', true)
  file('three')
  const all = warm()
  expect(asked).toEqual(['one'])
  arrive.one!()
  await vi.waitFor(() => expect(asked).toEqual(['one', 'two']))
  arrive.two!()
  await vi.waitFor(() => expect(asked).toEqual(['one', 'two', 'three']))
  arrive.three!()
  await all
})
