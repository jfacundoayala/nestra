import { expect, test } from 'vitest'
import { once } from './late'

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
