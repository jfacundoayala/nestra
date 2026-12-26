import { mayForget, type KeptSheet } from './purchase/own'

/** The sheet this browser opened from Cut or joined from a link. It has its own place in the browser: starting over does not erase it while a deposit has to come back. */

const KEY = 'nestra-own-sheet'
/** The sheet in a browser that saves nothing: it lasts as long as the page. */
let unsaved: KeptSheet | undefined

export function keptOwn(nestra: string): KeptSheet | undefined {
  if (unsaved) return unsaved.nestra === nestra ? unsaved : undefined
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as KeptSheet | null
    return kept && kept.nestra === nestra && Array.isArray(kept.pieces) && Array.isArray(kept.done) && typeof kept.links === 'object' ? kept : undefined
  } catch {
    return undefined
  }
}

/** Whether the browser refused to keep the sheet, as a full one does. */
export const ownLoose = () => !!unsaved

export function keepOwn(sheet: KeptSheet | undefined) {
  unsaved = undefined
  try {
    if (sheet) localStorage.setItem(KEY, JSON.stringify(sheet))
    else localStorage.removeItem(KEY)
  } catch {
    unsaved = sheet
  }
  watching.forEach((look) => look())
}

const watching = new Set<() => void>()
/** Hears of each change to the sheet, from this tab or another. Leaving Cut does not stop a sheet that is being opened. */
export function watchOwn(look: () => void) {
  const fromAnother = ({ key }: StorageEvent) => { if (key === null || key === KEY) look() }
  watching.add(look)
  addEventListener('storage', fromAnother)
  return () => { watching.delete(look); removeEventListener('storage', fromAnother) }
}

/** A deposit may still have to come back from a sheet opened in this contract. */
export function ownPending(nestra: string): boolean {
  const own = keptOwn(nestra)
  return !!own && !mayForget(own)
}
/** Forgets the sheet, unless a deposit may still have to come back. */
export function forgetOwn(nestra: string) {
  if (!ownPending(nestra)) keepOwn(undefined)
}
