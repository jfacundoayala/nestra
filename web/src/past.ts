import { useEffect, useState } from 'react'

/** A timer of the browser cannot wait longer than this, about 24 days. */
const LONGEST = 2 ** 31 - 1

/** `until` is in seconds, as the contract gives its dates. What has no date never ends. At that very second it is already over. */
export const isPast = (until?: number, now = Date.now()) => until !== undefined && now >= until * 1000

/** The same, and the screen changes by itself if the moment comes with the page open. */
export function usePast(until?: number): boolean {
  const [, draw] = useState(0)
  const over = isPast(until)
  useEffect(() => {
    if (until === undefined || over) return
    let timer: ReturnType<typeof setTimeout>
    const wait = () => { timer = setTimeout(() => (isPast(until) ? draw((n) => n + 1) : wait()), Math.min(until * 1000 - Date.now(), LONGEST)) }
    wait()
    return () => clearTimeout(timer)
  }, [until, over])
  return over
}
