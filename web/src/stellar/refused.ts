import { NoAnswer } from './client'

/**
 * What to think when a contract says no. If it was the network that failed we know
 * nothing, so that error goes on: somebody who already paid must never read "nothing was charged".
 */
export const refused = <T>(instead: T) => (error: unknown): T => {
  if (error instanceof NoAnswer) return instead
  throw error
}
