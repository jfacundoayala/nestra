/** When the address changes. Back may also change what comes before the `#`, and then only `popstate` tells. */
export function onMove(moved: () => void) {
  const events = ['hashchange', 'popstate']
  events.forEach((event) => addEventListener(event, moved))
  return () => events.forEach((event) => removeEventListener(event, moved))
}
