/** Another tab of this browser is in the middle of something, or has just changed what the person was looking at. */
export class Elsewhere extends Error { override name = 'Elsewhere' }

/**
 * Every tab shares one account and one purchase, so only one of them acts at a
 * time (rule W8). The browser lets go by itself if that tab is closed.
 */
export async function alone(work: () => Promise<void>, patience = 2000): Promise<void> {
  const locks = globalThis.navigator?.locks
  if (!locks) return work() // a browser from before 2022
  const asking = new AbortController()
  const late = setTimeout(() => asking.abort(new Elsewhere('another tab is acting')), patience)
  await locks.request('nestra', { signal: asking.signal }, () => {
    clearTimeout(late)
    return work()
  })
}
