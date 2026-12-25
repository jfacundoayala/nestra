import { expect, test } from 'vitest'
import { keepBuy, keptBuy, paidSteps, real402 } from './proof'

const EXPLORER = 'https://stellar.expert/explorer/testnet'
const [A, B] = ['a'.repeat(64), 'b'.repeat(64)]
const ACCOUNT = `C${'A'.repeat(55)}`

test('each step links to its own transaction, and asking for the price never has one', () => {
  expect(paidSteps('own', EXPLORER, { paid: A, took: B })).toEqual([
    { text: 'paidOwnAsked' },
    { text: 'paidOwnPaid', link: `${EXPLORER}/tx/${A}` },
    { text: 'paidOwnTook', link: `${EXPLORER}/tx/${B}` },
  ])
})

test('a step whose transaction the page does not hold has no link', () => {
  expect(paidSteps('own', EXPLORER).map((step) => step.link)).toEqual([undefined, undefined, undefined])
  expect(paidSteps('limit', EXPLORER, { took: B }).map((step) => step.link)).toEqual([undefined, undefined, `${EXPLORER}/tx/${B}`])
})

test('something that is not a transaction is never shown as one', () => {
  for (const paid of ['', 'buy-4', A.slice(1), `${A}0`, A.toUpperCase(), `${A.slice(2)}/x`])
    expect(paidSteps('limit', EXPLORER, { paid })[1]!.link, paid).toBeUndefined()
})

test('without an explorer, as in the simulation, nothing is linked', () => {
  expect(paidSteps('own', undefined, { paid: A, took: B }).some((step) => step.link)).toBe(false)
  expect(paidSteps('own', '', { paid: A, took: B }).some((step) => step.link)).toBe(false)
})

test('the three steps of a limit are its own, with no 402', () => {
  expect(paidSteps('limit').map((step) => step.text)).toEqual(['paidLimitAsked', 'paidLimitPaid', 'paidLimitTook'])
})

test('the real 402 is the order link the server reads: purchase, refund and owner', () => {
  const link = new URL(real402('https://nestra.test', 7, ACCOUNT)!)
  expect([link.origin, link.pathname]).toEqual(['https://nestra.test', '/api/agents/order'])
  expect(Object.fromEntries(link.searchParams)).toEqual({ purchase: '7', refund: ACCOUNT, owner: ACCOUNT })
  // With `receipt` the server never asks for money, so it would never answer 402.
  expect(link.searchParams.has('receipt')).toBe(false)
})

test('without a purchase or an account there is no link to the 402', () => {
  for (const purchase of [undefined, '7', 1.5, -1, NaN]) expect(real402('https://nestra.test', purchase, ACCOUNT), String(purchase)).toBeUndefined()
  for (const account of [undefined, '', 'me', ACCOUNT.slice(1), `${ACCOUNT}&receipt=1`]) expect(real402('https://nestra.test', 7, account), String(account)).toBeUndefined()
})

test('a purchase the practice agent already bought has no link: it would answer with the receipt, not 402', () => {
  const bought = { kept: keepBuy(undefined, 'nestra', 7, A), nestra: 'nestra' }
  expect(real402('https://nestra.test', 7, ACCOUNT, bought)).toBeUndefined()
  // The spot that opens after it is another purchase, and that one is linked.
  expect(new URL(real402('https://nestra.test', 8, ACCOUNT, bought)!).searchParams.get('purchase')).toBe('8')
  expect(real402('https://nestra.test', 7, ACCOUNT, { nestra: 'nestra' })).toBeDefined()
})

test('the purchase of the practice agent is kept with its transaction, which pays and takes the spot', () => {
  const kept = keepBuy(keepBuy(undefined, 'nestra', 4, A), 'nestra', 5, B)
  expect(keptBuy(kept, 'nestra', 4)).toEqual({ paid: A, took: A })
  expect(keptBuy(kept, 'nestra', 5)).toEqual({ paid: B, took: B })
})

test('a purchase the page did not see, or one of an earlier demo, has no transaction', () => {
  const kept = keepBuy(undefined, 'nestra', 4, A)
  expect(keptBuy(kept, 'nestra', 6)).toEqual({})
  expect(keptBuy(kept, 'another', 4)).toEqual({})
  expect(keptBuy(undefined, 'nestra', 4)).toEqual({})
  expect(keptBuy(keepBuy(undefined, 'nestra', 4, 'not a hash'), 'nestra', 4)).toEqual({})
})

test('without an account the real 402 is asked for with a contract in the place of the owner', () => {
  // A contract can hold USDC, which the server checks before it answers 402 (server/agent-order.ts).
  const DEMO = `C${'B'.repeat(55)}`
  const link = new URL(real402('https://nestra.test', 598, DEMO)!)
  expect(Object.fromEntries(link.searchParams)).toEqual({ purchase: '598', refund: DEMO, owner: DEMO })
  // Until the open spot is known there is no link to show.
  expect(real402('https://nestra.test', undefined, DEMO)).toBeUndefined()
})
