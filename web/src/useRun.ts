import { useRef, useState } from 'react'
import { Elsewhere } from './alone'
import type { TextKey } from './i18n/texts'
import { follow, type Doing } from './purchase/doing'

/** 'refused': the approval was not what they tapped, so nothing was signed. 'unknown': no account behind that fingerprint. 'cancelled': they said no. 'elsewhere': another tab is acting. */
export type Problem = 'failed' | 'refused' | 'unknown' | 'cancelled' | 'elsewhere'
const WHY: Record<string, Problem> = { NotWhatWasTapped: 'refused', NoAccount: 'unknown', NotAllowedError: 'cancelled', Elsewhere: 'elsewhere' }
/** Libraries wrap the error of the browser in their own. */
export function whyOf(error: unknown): Problem {
  for (let one = error as Error | undefined; one; one = one.cause as Error | undefined) if (WHY[one.name]) return WHY[one.name]!
  return 'failed'
}

/** One thing at a time on a screen, with what it is doing and what went wrong in the last one. */
export function useRun() {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem>()
  const [doing, setDoing] = useState<Doing>()
  const running = useRef(false)

  /** `asked`: the person asked for it. If they did not, they are not told that another tab is acting. */
  async function run(work: () => Promise<void>, asked = true) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setProblem(undefined)
    try {
      await work()
    } catch (error) {
      if (asked || !(error instanceof Elsewhere)) {
        console.error(error)
        setProblem(whyOf(error))
      }
    }
    running.current = false
    setBusy(false)
    setDoing(undefined)
  }
  /** `steps`: the ones of what is about to run, for the count (purchase/doing.ts). */
  const saying = (steps: TextKey[] = []) => follow(steps, setDoing)
  return { run, busy, problem, doing, saying, forgive: () => setProblem(undefined), running }
}
