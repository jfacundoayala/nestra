/** Money in ten-millionths, like the contract: 1 dollar = 10_000_000. */
export type Money = bigint

export const UNIT = 10_000_000n
const BPS = 10_000n
/** NESTRA's fee on each side, in hundredths of a percent. */
export const BUYER_FEE_BPS = 400n
export const SELLER_FEE_BPS = 400n

/** "19.80" -> 198_000_000n. Text in, so no decimals are lost on the way. */
export function money(text: string): Money {
  const [whole = '0', decimals = ''] = text.split('.')
  return BigInt(whole) * UNIT + BigInt(decimals.padEnd(7, '0').slice(0, 7) || '0')
}

/** What the buyer pays, fee included. Rounded up. */
export const withFee = (amount: Money): Money =>
  (amount * (BPS + BUYER_FEE_BPS) + BPS - 1n) / BPS

/** What the shop or the workshop receives. The fee is rounded down. */
export const afterFee = (amount: Money): Money => amount - (amount * SELLER_FEE_BPS) / BPS

/** Two decimals, rounded to the nearest cent, with the comma or dot of the language. */
export function show(amount: Money, decimalMark: ',' | '.'): string {
  const cents = (amount + UNIT / 200n) / (UNIT / 100n)
  return `${cents / 100n}${decimalMark}${String(cents % 100n).padStart(2, '0')}`
}
