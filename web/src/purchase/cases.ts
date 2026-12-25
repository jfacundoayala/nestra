import type { TextKey } from '../i18n/texts'
import { SARAH_DEPOSIT, MIKE_DEPOSIT, EMILY_DEPOSIT } from './demo'
import type { Money } from './money'

/** The two purchases of the demo that go wrong. Names as in the demo contract. */
export type FailedCase = 'NoDelivery' | 'NobodyCame'
/** One thing that happened: its transaction and the money that came back, when it has them. `purchase`: its number in the contract, in the first line. */
export interface CaseTold { hash?: string; amount?: Money; purchase?: number }

/**
 * `doing`: what is under way while each line of the story has not arrived yet, in the order of `runCase` (stellar/cases.ts).
 * On Stellar the operation takes its place as soon as it begins.
 */
export const CASES: Record<FailedCase, { title: TextKey; button: TextKey; story: TextKey[]; doing: TextKey[] }> = {
  NoDelivery: { title: 'noDelivery', button: 'tryNoDelivery', story: ['noDeliveryPaid', 'noDeliveryLate', 'noDeliveryBack'], doing: ['caseSetUp', 'caseDeadline', 'caseBack'] },
  NobodyCame: { title: 'nobodyCame', button: 'tryNobodyCame', story: ['nobodyPaid', 'nobodyClosed', 'nobodySarah', 'nobodyMike'], doing: ['caseSetUp', 'caseClosing', 'caseSarah', 'caseMike'] },
}

const EXPECTED: Record<FailedCase, CaseTold[]> = {
  NoDelivery: [{}, {}, { amount: EMILY_DEPOSIT }],
  NobodyCame: [{}, {}, { amount: SARAH_DEPOSIT }, { amount: MIKE_DEPOSIT }],
}

/** The same story without a network. */
export async function simulateCase(which: FailedCase, tell: (told: CaseTold) => void) {
  for (const told of EXPECTED[which]) {
    await new Promise((done) => setTimeout(done, 500))
    tell(told)
  }
}
