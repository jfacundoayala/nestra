import { useEffect, useRef } from 'react'

/**
 * When a button does its work it may be switched off or gone, and then the
 * keyboard and a screen reader are left nowhere. This takes them to what
 * changed. The element needs `tabIndex={-1}`.
 */
export function useKeepFocus<T extends HTMLElement>(changed: unknown) {
  const place = useRef<T>(null)
  const seen = useRef(changed)
  useEffect(() => {
    if (seen.current === changed) return
    seen.current = changed
    if (document.activeElement === document.body) place.current?.focus({ preventScroll: true })
  }, [changed])
  return place
}
