import type { TextKey } from '../i18n/texts'
import { EMILY_DEAL, EMILY_DEPOSIT, EMILY_REFUND, snapshot } from './demo'
import { withFee, type Money } from './money'

/** The judge mode: one tap plays a whole purchase and then one that fails. */

/** One line that happened: its transaction and the amounts it names. On Stellar they are read from the network (stellar/judge.ts). */
export interface JudgeTold { hash?: string; money?: Record<string, Money> }

/** The whole purchases that this tab played. In their record the last buyer has a name: Emily. */
export const played = new Set<number>()

/** `doing`: what is under way while the line has not arrived. `back`: money went back to Emily. */
export const RUN: { text: TextKey; doing: TextKey; back?: true }[] = [
  { text: 'judgeSetUp', doing: 'caseSetUp' },
  { text: 'judgeIn', doing: 'caseRunning' },
  { text: 'judgeFull', doing: 'caseRunning' },
  { text: 'judgeClosed', doing: 'caseRunning' },
  { text: 'judgeBack', doing: 'caseRunning', back: true },
  { text: 'judgeReady', doing: 'caseRunning' },
  { text: 'judgePicked', doing: 'caseRunning' },
  { text: 'judgeFailIn', doing: 'caseSetUp' },
  { text: 'noDeliveryLate', doing: 'caseDeadline' },
  { text: 'judgeFailBack', doing: 'caseBack', back: true },
]
/** The first line of the purchase that fails. */
export const FAILS_AT = 7

const now = withFee(snapshot(true).price)
const EXPECTED: JudgeTold[] = [
  { money: { amount: EMILY_DEPOSIT } },
  { money: { amount: EMILY_DEPOSIT } },
  { money: { before: withFee(snapshot(false).price), now } },
  { money: { now } },
  { money: { amount: EMILY_REFUND, cost: EMILY_DEAL.cost } },
  {},
  { money: { amount: EMILY_DEAL.shop + EMILY_DEAL.workshop } },
  { money: { amount: EMILY_DEPOSIT } },
  {},
  { money: { amount: EMILY_DEPOSIT } },
]

/** The same lines without a network, with the sums of the demo. */
export async function simulateJudge(tell: (told: JudgeTold) => void): Promise<undefined> {
  for (const told of EXPECTED) {
    await new Promise((done) => setTimeout(done, 500))
    tell(told)
  }
}
