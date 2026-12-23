/** Orders come from the newest to the oldest, and keep their colour in the list and in the drawing. */
export const colorOf = (orders: unknown[], i: number) => (orders.length - 1 - i) % 3

export interface Cut { start: bigint; size: bigint; color: number }

/** The pieces that this permission has cut: its own orders, and not those of earlier ones. */
export function cutsOf(spent: bigint, orders: { limit: bigint }[]): Cut[] {
  const cuts: Cut[] = []
  let end = spent
  for (const [i, { limit }] of orders.entries()) {
    if (limit > end) break
    end -= limit
    if (limit > 0n) cuts.unshift({ start: end, size: limit, color: colorOf(orders, i) })
  }
  // The contract keeps the last 20 orders: what older ones spent is a single piece.
  if (end > 0n) cuts.unshift({ start: 0n, size: end, color: colorOf(orders, -1) })
  return cuts
}
