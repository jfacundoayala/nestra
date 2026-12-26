import type { TextKey } from '../i18n/texts'

/** The six ways to cheat that a visitor can try on the live contract. The calls are in stellar/cheat.ts, and scripts/judge.mjs makes the same ones. */
export type Cheat = 'seat' | 'price' | 'unsigned' | 'refund' | 'pickup' | 'early'

/**
 * `error`: the only reason that counts as a refusal. `right`: how we know that the same request done right goes through.
 * `once`: for a step that was already done, the transaction where it did go through.
 */
export interface Attempt { id: Cheat; title: TextKey; error: string; protects: TextKey; right: TextKey; once?: { hash: string; text: TextKey } }
export const CHEATS: Attempt[] = [
  { id: 'seat', title: 'cheatSeat', error: 'SeatTaken', protects: 'cheatSeatRule', right: 'cheatRight' },
  { id: 'price', title: 'cheatPrice', error: 'LimitTooLow', protects: 'cheatPriceRule', right: 'cheatRight' },
  { id: 'unsigned', title: 'cheatUnsigned', error: 'Auth', protects: 'cheatUnsignedRule', right: 'cheatRightSigned' },
  { id: 'refund', title: 'cheatRefund', error: 'NothingToClaim', protects: 'cheatRefundRule', right: 'cheatRightOnce', once: { hash: 'ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c', text: 'cheatRefundOnce' } },
  { id: 'pickup', title: 'cheatPickup', error: 'WrongState', protects: 'cheatPickupRule', right: 'cheatRightOnce', once: { hash: '2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc', text: 'cheatPickupOnce' } },
  { id: 'early', title: 'cheatEarly', error: 'TooEarly', protects: 'cheatEarlyRule', right: 'cheatRightFull' },
]

/**
 * How an attempt ended. `shown` is what the contract answered, with its number.
 * - `refused`: for the reason we expected, and the same request done right goes through.
 * - `other`: for another reason, so the rule was not tried.
 * - `unproven`: nothing shows that the request done right goes through, so the no proves nothing.
 * - `accepted`: the contract let it through. That is a fault and it is said.
 * - `gone`: somebody took the open spot meanwhile. `silent`: the network did not answer.
 */
export type Verdict = { is: 'refused' | 'other' | 'unproven'; shown: string } | { is: 'accepted' } | { is: 'gone' } | { is: 'silent' }

/** `Error` in contracts/nestra/src/lib.rs, by its number. */
export const ERRORS: Record<string, string> = {
  101: 'NotFound', 102: 'BadTerms', 103: 'BadOrder', 104: 'Closed', 105: 'TooEarly', 106: 'AlreadyJoined', 107: 'Full', 108: 'NothingToClaim', 109: 'NotSettled',
  110: 'LimitTooLow', 111: 'TooLate', 112: 'WrongState', 113: 'BadConfig', 114: 'SupplierCannotReceive', 115: 'NoWorkshop', 116: 'BadShared', 117: 'SeatTaken',
  120: 'LayoutMismatch', 121: 'OutOfSheet', 122: 'Overlap',
}
