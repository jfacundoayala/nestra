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
  let began = false
  try {
    await locks.request('nestra', { signal: asking.signal }, () => {
      clearTimeout(late)
      began = true
      return work()
    })
  } catch (error) {
    clearTimeout(late)
    if (began || !denied(error)) throw error
    await work()
  }
}

/** With site data blocked the browser refuses the lock itself. It keeps nothing either, so no tab shares a purchase with another. */
const denied = (error: unknown) => (error as Error | undefined)?.name === 'SecurityError'

/** Tells once that nobody is acting, in this tab or in another. Until then it only waits, and it keeps nobody waiting. What it gives stops it. */
export function whenFree(tell: () => void): () => void {
  const locks = globalThis.navigator?.locks
  if (!locks) { tell(); return () => {} }
  const asking = new AbortController()
  void locks.request('nestra', { signal: asking.signal, mode: 'shared' }, () => { if (!asking.signal.aborted) tell() }).catch((error) => { if (!asking.signal.aborted && denied(error)) tell() }) // otherwise it was stopped
  return () => asking.abort()
}
