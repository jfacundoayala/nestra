import type { TextKey } from '../i18n/texts'
import type { Step } from '../store'
import { EMILY_DEPOSIT, EMILY_REFUND } from './demo'
import type { Money } from './money'

/** What a wait is waiting for, so the screen names the operation and not only that something is on its way. */

/** The amounts and names that a text needs. */
export type Values = Record<string, Money | string>
/** Tells that something has just begun. */
export type Say = (what: TextKey, values?: Values) => void
/** What has just begun and, when the wait has more than one step, which one it is. */
export interface Doing { what: TextKey; values?: Values; n: number; all: number }

export const quiet: Say = () => {}

/**
 * Follows a wait through its steps, as each one really begins. Something that is not in the list, such as
 * more test money for the demo, belongs to the step under way. Without a list, or with one step, nothing is counted.
 */
export function follow(steps: TextKey[], show: (doing: Doing) => void): Say {
  let n = 1
  return (what, values) => {
    n = steps.indexOf(what) + 1 || n
    show({ what, values, n, all: steps.length })
  }
}

/** What somebody approves with their fingerprint has three steps: the page checks it, they approve it and the network confirms it. */
export const approved = (what: TextKey): TextKey[] => ['doingCheck', 'doingApprove', what]

/** What each step of Emily does on the network. `signed`: with a NESTRA account, only her fingerprint can do it. */
export const EMILY_DOES: Record<Exclude<Step, 'none' | 'undone'>, { doing: TextKey; values?: Values; signed?: true }> = {
  deposited: { doing: 'doingDeposit', values: { deposit: EMILY_DEPOSIT }, signed: true },
  closed: { doing: 'doingClose' },
  refunded: { doing: 'doingBack', values: { amount: EMILY_REFUND } },
  /** At most. `advance` says what the contract still has for her. */
  returned: { doing: 'doingBack', values: { amount: EMILY_DEPOSIT } },
  ready: { doing: 'doingReady' },
  reported: { doing: 'doingReport', signed: true },
  picked: { doing: 'doingPicked', signed: true },
}

/** What only the buyer can say of a purchase. The contract calls the second one a dispute, and a sheet of Cut a report. */
export const ANSWERS = { confirm: 'doingPicked', dispute: 'doingReport', report: 'doingReport' } as const
