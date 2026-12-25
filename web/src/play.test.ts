import { expect, test, vi } from 'vitest'
import { player } from './play'

test('two taps in the same instant are one story, and whoever comes back finds it', async () => {
  const story = player<string>(2)
  let tell = (_: string) => {}
  let end = () => {}
  const work = vi.fn((telling: (one: string) => void) => { tell = telling; return new Promise<void>((done) => { end = done }) })
  void story.start(work)
  void story.start(work)
  expect([work.mock.calls.length, story.going()]).toEqual([1, true])
  tell('one')
  expect(story.now()).toMatchObject({ told: ['one'] })
  tell('two')
  expect(story.going()).toBe(false)
  end()
})

test('the operation under way belongs to the line that has not arrived, and an answer from an earlier story is not mixed with a newer one', async () => {
  const story = player<string>(1)
  const [first, second] = [{ tell: (_: string) => {}, say: (_: 'doingClose') => {}, end: (_?: number) => {} }, { tell: (_: string) => {}, end: (_?: number) => {} }]
  void story.start((tell, say) => { Object.assign(first, { tell, say }); return new Promise((done) => { first.end = done }) })
  first.say('doingClose')
  expect(story.now()).toEqual({ told: [], now: { what: 'doingClose', values: undefined } })
  first.tell('closed')
  expect(story.now()).toEqual({ told: ['closed'], now: undefined })
  void story.start((tell) => { Object.assign(second, { tell }); return new Promise((done) => { second.end = done }) })
  first.end(7)
  await Promise.resolve()
  expect(story.now()).toEqual({ told: [] })
})

test('one that fails can start again', async () => {
  const said = vi.spyOn(console, 'error').mockImplementation(() => {})
  const story = player<string>(2)
  await story.start(async () => { throw new Error('down') })
  expect([story.now(), story.going()]).toEqual([{ told: [], failed: true }, false])
  const again = vi.fn(async () => {})
  await story.start(again)
  expect(again).toHaveBeenCalledTimes(1)
  said.mockRestore()
})
