import { StrKey } from '@stellar/stellar-sdk'
import { beforeEach, expect, test, vi } from 'vitest'

const contract = (n: number) => StrKey.encodeContract(new Uint8Array(32).fill(n) as Buffer)
const [mailbox, other, person] = [contract(1), contract(2), contract(3)]
const answers = vi.hoisted(() => ({ gateSays: '', buyer: '', state: 0, reviewUntil: 0n, returned: 0n, waiting: 0n, withLimit: [] as string[] | undefined }))

vi.mock('./account', () => ({ sendAs: async () => '' }))
vi.mock('./contract', () => ({ orderArg: (value: unknown) => value }))
vi.mock('./client', () => {
  const same = (value: unknown) => value
  class NoAnswer extends Error {}
  return {
    net: { gate: 'gate', nestra: 'nestra', permit: 'permit' }, address: same, i128: same, u32: same, fund: async () => {}, NoAnswer,
    read: async (_: string, { method }: { method: string }) =>
      method === 'get_order' ? { purchase: 0, shared: 0, seat: 0, limit: 200_000_000n, owner: person, refund: person }
        : method === 'address_of' ? answers.gateSays
          : method === 'claim' ? answers.waiting
            : method === 'get_orders' ? answers.withLimit ?? Promise.reject(new NoAnswer())
            : { review_until: answers.reviewUntil, shared: [{ seats: [{ buyer: answers.buyer, limit: 200_000_000n, returned: answers.returned, state: answers.state }] }] },
  }
})

const { readAgentOrder } = await import('./order')
beforeEach(() => Object.assign(answers, { gateSays: mailbox, buyer: mailbox, state: 0, reviewUntil: 0n, returned: 0n, waiting: 0n, withLimit: [] }))

test('G10: an order of ours is shown with its owner and its moment', async () => {
  expect(await readAgentOrder(mailbox)).toMatchObject({ owner: person, moment: 'waiting' })
  answers.reviewUntil = 1n
  // The page needs the date, because the contract takes no problem from then on.
  expect(await readAgentOrder(mailbox)).toMatchObject({ moment: 'ready', reviewUntil: 1 })
  answers.state = 2
  expect((await readAgentOrder(mailbox)).moment).toBe('paid')
})

test('G10: an order that came undone says so, also when nobody has asked for the money yet', async () => {
  Object.assign(answers, { reviewUntil: 1n, state: 3, returned: 53_152_000n, waiting: 146_848_000n })
  expect(await readAgentOrder(mailbox)).toMatchObject({ moment: 'refunded', returned: 53_152_000n, unfinished: true })
  // Nobody delivered in time, and the contract still says "held".
  Object.assign(answers, { reviewUntil: 0n, state: 0 })
  expect((await readAgentOrder(mailbox)).moment).toBe('refunded')
})

test('G10: a look-alike contract that our door did not make is not shown', async () => {
  answers.gateSays = other
  await expect(readAgentOrder(mailbox)).rejects.toThrow('not an order of NESTRA')
})

test('G10: an order that did not get into the purchase is not shown', async () => {
  answers.buyer = other
  await expect(readAgentOrder(mailbox)).rejects.toThrow('did not get in')
})

/** An order of its own, because how it was paid is asked only once. */
const orderAt = (n: number) => {
  const at = contract(n)
  Object.assign(answers, { gateSays: at, buyer: at })
  return at
}

test('an order in the list of the person\'s limit was paid with that limit', async () => {
  const at = orderAt(4)
  answers.withLimit = [other, at]
  expect((await readAgentOrder(at)).route).toBe('limit')
})

test('an order that is not in that list was paid with the agent\'s own money', async () => {
  const at = orderAt(5)
  answers.withLimit = [other]
  expect((await readAgentOrder(at)).route).toBe('own')
})

test('when the list is full an older order may have left it, so nothing is said about how it was paid', async () => {
  const at = orderAt(6)
  answers.withLimit = Array<string>(20).fill(other)
  expect((await readAgentOrder(at)).route).toBeUndefined()
  // Nothing was kept from that answer: once the order is seen in the list, it is told.
  answers.withLimit = [at]
  expect((await readAgentOrder(at)).route).toBe('limit')
})

test('when the list does not answer the network failed, so nothing is said and it is asked again', async () => {
  const at = orderAt(7)
  answers.withLimit = undefined
  expect((await readAgentOrder(at)).route).toBeUndefined()
  // An order paid with a limit is never told as paid with the agent's own money.
  answers.withLimit = [at]
  expect((await readAgentOrder(at)).route).toBe('limit')
})
