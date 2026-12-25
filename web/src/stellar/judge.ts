import { EMILY } from '../purchase/demo'
import { quiet } from '../purchase/doing'
import type { JudgeTold } from '../purchase/judge'
import type { Money } from '../purchase/money'
import type { Visit } from '../store'
import { runCase } from './cases'
import { address, net, read, u32, Unsure, type Call } from './client'
import type { Campaign } from './contract'
import { readPurchase } from './happened'
import { patience } from './patience'
import { advance, finish, setUp } from './visit'
import { newKey, payerOf } from './who'

/** The judge mode for real: a whole purchase and then one that fails. No amount is written here: each one is read from the network after its transaction. */

/** How long the network can be behind, or lose answers, before the run stops. */
const PATIENCE = 20_000

/**
 * Asks until the answer shows the step that was just done. A server can be a few seconds
 * behind the one that confirmed it, and a lost answer is not a lost step. It is also safe
 * for sending: what was refused moved nothing, and what may have been done is not sent again.
 */
async function surely<T>(ask: () => Promise<T>, shows: (answer: T) => unknown = () => true): Promise<T> {
  const more = patience(PATIENCE)
  for (;;) {
    try {
      const answer = await ask()
      if (shows(answer)) return answer
      throw new Error('the network does not show that step yet')
    } catch (error) {
      if (error instanceof Unsure || !more()) throw error
      await new Promise((done) => setTimeout(done, 1000))
    }
  }
}

/** Gives the number of the whole purchase once the other buyers finished too, because until then its record says that it did not end. */
export async function runJudge(tell: (told: JudgeTold) => void, say = quiet): Promise<number | undefined> {
  // A throwaway account of its own, so it never touches the visitor's purchase.
  const visit: Visit = { nestra: net.nestra, demo: net.demo, secret: newKey(), links: {} }
  const emily = payerOf(visit)
  const ask = <T>(call: Call) => () => read<T>(emily, call)
  const nestra = <T>(method: string, purchase: number) => ask<T>({ contract: net.nestra, method, args: [u32(purchase)] })
  const balance = ask<Money>({ contract: net.usdc, method: 'balance', args: [address(emily)] })
  const send = (step: Parameters<typeof advance>[1]) => surely(() => advance(visit, step, say))

  const opened = await setUp(visit, 'LastSpot', say)
  const id = visit.id = opened.value as number
  const price = nestra<Money>('quote', id)
  const [given, before] = await Promise.all([surely(balance, (has) => has > 0n), surely(price)])
  tell({ hash: opened.hash, money: { amount: given } })

  let hash = await send('deposited')
  const [left, now] = await Promise.all([surely(balance, (has) => has < given), surely(price, (is) => is < before)])
  tell({ hash, money: { amount: given - left } })
  tell({ hash, money: { before, now } })

  hash = await send('closed')
  tell({ hash, money: { now: await surely(price) } })

  hash = await send('refunded')
  const has = await surely(balance, (has) => has > left)
  tell({ hash, money: { amount: has - left, cost: given - has } })

  tell({ hash: await send('ready') })

  hash = await send('picked')
  // What left for the shop and the workshop is in the contract's own record of that transaction.
  const paid = (await surely(async () => (await readPurchase(id, [hash])).find((one) => one.kind === 'paid' && one.hash === hash), Boolean))!
  if (paid.kind === 'paid') tell({ hash, money: { amount: paid.supplier + paid.workshop } })

  // It goes on during the second purchase, which has its own account, so nobody waits for it.
  const finished = surely(() => finish(visit)).then(() => id, (error) => void console.error(error))
  await runCase('NoDelivery', async ({ hash, amount, purchase }) => {
    if (purchase === undefined) return tell({ hash, money: amount === undefined ? undefined : { amount } })
    const { shared } = await surely(nestra<Campaign>('get', purchase))
    tell({ hash, money: { amount: shared[0]!.seats[EMILY]!.limit } })
  }, say)
  return finished
}
