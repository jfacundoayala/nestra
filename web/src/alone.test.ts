import { expect, test } from 'vitest'
import { alone, Elsewhere } from './alone'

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
