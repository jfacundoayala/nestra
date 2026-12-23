import type { TextKey } from '../i18n/texts'
import { SARAH_DEPOSIT, MIKE_DEPOSIT, EMILY_DEPOSIT } from './demo'
import type { Money } from './money'

/** The two purchases of the demo that go wrong. Names as in the demo contract. */
export type FailedCase = 'NoDelivery' | 'NobodyCame'
/** One thing that happened: its transaction and the money that came back, when it has them. */
export interface CaseTold { hash?: string; amount?: Money }

export const CASES: Record<FailedCase, { title: TextKey; button: TextKey; story: TextKey[] }> = {
  NoDelivery: { title: 'noDelivery', button: 'tryNoDelivery', story: ['noDeliveryPaid', 'noDeliveryLate', 'noDeliveryBack'] },
  NobodyCame: { title: 'nobodyCame', button: 'tryNobodyCame', story: ['nobodyPaid', 'nobodyClosed', 'nobodySarah', 'nobodyMike'] },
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
