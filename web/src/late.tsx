import { lazy, useState, type ComponentType } from 'react'

/** Asks for something once. What did not arrive is asked for again the next time somebody calls. */
export function once<T>(load: () => Promise<T>) {
  let asked: Promise<T> | undefined
  return () => (asked ??= load().catch((error: unknown) => { asked = undefined; throw error }))
}

const files: (() => Promise<unknown>)[] = []
/**
 * Brings the screens nobody opened yet, so going to one does not wait. One that fails is asked for again when somebody goes there.
 * They come one after another: a browser asks for programs before pictures, and all of them at once would hold up the pictures of the home.
 */
export async function warm() {
  for (const bring of files) await bring().catch(() => {})
}

/**
 * A screen in a file of its own, which arrives when somebody goes there and not with the page.
 * One that is already here is drawn at once. That is decided when the screen opens, so it never changes under the person.
 * A file that fails while somebody waits on its screen is not asked for again there: React keeps the failure,
 * and the way out is loading the page again, which is what both buttons of Safe do.
 */
export function late<P extends object>(load: () => Promise<ComponentType<P>>) {
  let here: ComponentType<P> | undefined
  const bring = once(() => load().then((screen) => (here = screen)))
  const Waited = lazy(() => bring().then((screen) => ({ default: screen })))
  files.push(bring)
  return function Late(props: P) {
    const [Shown] = useState<ComponentType<P>>(() => here ?? (Waited as ComponentType<P>))
    return <Shown {...props} />
  }
}
