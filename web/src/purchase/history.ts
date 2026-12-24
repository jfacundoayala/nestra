import { costOf, mineOf, openSpots, ROWS } from '../data/shops'
import type { Step, Visit } from '../store'
import { EMILY_DEAL, EMILY_DEPOSIT } from './demo'

/** How a purchase stands: going on, finished, or the money is back. */
export type Outcome = 'open' | 'done' | 'back'
export const OUTCOMES: Outcome[] = ['open', 'done', 'back']
/**
 * One purchase, as this browser saw it happen. There is no date because the page never had one.
 * `sheet`: the simulated sheet it was on. Without it, it is the last spot of the demo.
 * `purchase` and `hash` only exist when it ran on Stellar. `demo` is the contract that numbered it:
 * a demo published again starts its numbers over. Entries saved before this had no `demo`.
 */
export interface Bought { n: number; material: string; amount: string; state: Outcome; sheet?: string; purchase?: number; demo?: string; hash?: string }
interface Seen { step: Step; visit?: Visit; taken: Record<string, number[]>; history: Bought[] }

/** Enough for a phone, and the browser does not fill up. */
const MOST = 50
const DEMO_MATERIAL = 'mdf'
const OUTCOME: Record<Exclude<Step, 'none'>, Outcome> = {
  deposited: 'open', closed: 'open', refunded: 'open', ready: 'open', reported: 'open', undone: 'open', picked: 'done', returned: 'back',
}
/** The money in play at each moment: all she put in until her change comes back, and then her piece. */
const inPlay = (step: Exclude<Step, 'none'>) => (['deposited', 'closed', 'undone', 'returned'].includes(step) ? EMILY_DEPOSIT : EMILY_DEAL.cost)

/** What the browser had saved, without anything this page could not have written. */
export function savedHistory(saved: unknown): Bought[] {
  if (!Array.isArray(saved)) return []
  return saved.filter((one: Partial<Bought> | null): one is Bought =>
    !!one && Number.isInteger(one.n) && typeof one.material === 'string' && /^\d+$/.test(String(one.amount)) && OUTCOMES.includes(one.state!)
    && (one.hash === undefined || /^[0-9a-f]{64}$/.test(one.hash)) && (one.sheet === undefined || typeof one.sheet === 'string') && (one.demo === undefined || typeof one.demo === 'string'),
  ).slice(0, MOST)
}

/** The newest goes first. Writing over one keeps its place. */
function put(history: Bought[], at: number, entry: Omit<Bought, 'n'>): Bought[] {
  if (at >= 0) return history.map((one, i) => (i === at ? { ...entry, n: one.n } : one))
  return [{ ...entry, n: Math.max(0, ...history.map((one) => one.n)) + 1 }, ...history].slice(0, MOST)
}

/** The purchase of the demo, each time it moves. On Stellar its contract and its number say which one it is. */
function demo(before: Seen, after: Seen): Bought[] {
  const { step, visit, history } = after
  if (step === 'none') return history
  const hash = visit?.links[step]
  const real = visit?.id !== undefined
  // An entry from before the contract was saved is this purchase only if it was already going on.
  const going = before.step !== 'none' && before.visit?.id === visit?.id
  const find = (is: (one: Bought) => boolean) => history.findIndex((one) => !one.sheet && is(one))
  const mine = real ? find((one) => one.purchase === visit!.id && one.demo === visit!.demo) : find((one) => one.purchase === undefined && before.step !== 'none')
  const at = mine < 0 && real && going ? find((one) => one.purchase === visit!.id && one.demo === undefined) : mine
  // Nothing moved, so there is nothing to write. This also lets a cleared history stay clear.
  if (step === before.step && before.visit?.id === visit?.id && (at < 0 || history[at]!.hash === (hash ?? history[at]!.hash))) return history
  return put(history, at, { material: DEMO_MATERIAL, amount: String(inPlay(step)), state: OUTCOME[step], purchase: visit?.id, demo: real ? visit!.demo : undefined, hash: hash ?? history[at]?.hash })
}

/** The simulated sheets: taking a spot, the sheet filling up, and leaving it. */
function sheets(before: Seen, after: Seen, history: Bought[]): Bought[] {
  for (const row of ROWS) {
    const [was, now] = [before.taken[row.id] ?? [], after.taken[row.id] ?? []]
    if (was.join() === now.join()) continue
    const at = was.length ? history.findIndex((one) => one.sheet === row.id) : -1
    if (!now.length) {
      // A sheet that was filled stays as it ended. Leaving one that was not gives the spot back.
      if (at >= 0 && history[at]!.state === 'open') history = put(history, at, { ...history[at]!, state: 'back' })
      continue
    }
    const state = openSpots(row, now).length ? 'open' : 'done'
    history = put(history, at, { material: row.material, amount: String(costOf(row, mineOf(row, now))), state, sheet: row.id })
  }
  return history
}

/** The history after a change, from what was saved before it and what is saved now. */
export const track = (before: Seen, after: Seen): Bought[] => sheets(before, after, demo(before, after))
