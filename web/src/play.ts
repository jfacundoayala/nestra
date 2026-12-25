import type { TextKey } from './i18n/texts'
import type { Say, Values } from './purchase/doing'

/** A story that one tap starts: the lines that happened and, on Stellar, the operation under way for the next one. `purchase`: what it gives at the end. */
export interface Play<Told> { told: Told[]; now?: { what: TextKey; values?: Values }; failed?: boolean; purchase?: number }

/** It lives here and not in the screen. Whoever leaves and comes back finds it where it is, and there are never two at once. */
export function player<Told>(lines: number) {
  let play: Play<Told> | undefined
  const screens = new Set<() => void>()
  const show = (next: Play<Told>) => {
    play = next
    screens.forEach((draw) => draw())
  }
  const going = () => !!play && !play.failed && play.told.length < lines
  return {
    now: () => play,
    going,
    listen: (draw: () => void) => {
      screens.add(draw)
      return () => { screens.delete(draw) }
    },
    async start(work: (tell: (one: Told) => void, say: Say) => Promise<number | void>) {
      // Two taps in the same instant arrive before the button knows that it is busy.
      if (going()) return
      let mine: Play<Told> = { told: [] }
      show(mine)
      // The end can arrive after the last line, and by then another one may be on the screen.
      const add = (more: Partial<Play<Told>>) => { if (play === mine) show(mine = { ...mine, ...more }) }
      try {
        const purchase = await work((one) => add({ told: [...mine.told, one], now: undefined }), (what, values) => add({ now: { what, values } }))
        if (purchase !== undefined) add({ purchase })
      } catch (error) {
        console.error(error)
        add({ failed: true })
      }
    },
  }
}
