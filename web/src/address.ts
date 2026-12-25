/** When the address changes. Back may also change what comes before the `#`, and then only `popstate` tells. */
export function onMove(moved: () => void) {
  const events = ['hashchange', 'popstate']
  events.forEach((event) => addEventListener(event, moved))
  return () => events.forEach((event) => removeEventListener(event, moved))
}

/** Goes to a screen, and counts the screens of ours behind it, so "back" knows if there is one to go back to. */
export function move(next: string) {
  if (location.hash === `#/${next}`) return
  const behind = ((history.state as { behind?: number } | null)?.behind ?? 0) + 1
  location.hash = `/${next}`
  history.replaceState({ behind }, '')
}

/** They came from another screen of ours, and not from a link or a reload of one. */
export const fromInside = () => !!(history.state as { behind?: number } | null)?.behind

/** Back to where the person was. On a direct link there is nowhere to go back to, so it goes `otherwise`. */
export const back = (otherwise: () => void) => (fromInside() ? history.back() : otherwise())
