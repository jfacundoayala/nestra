import { useEffect, useState } from 'react'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { network } from '../stellar/network'
import type { Problem } from '../useRun'

const TEXT: Record<Exclude<Problem, 'failed'>, TextKey> = { refused: 'refused', unknown: 'noAccount', cancelled: 'cancelled', elsewhere: 'elsewhere' }
/** Most steps take less than half of this. */
const SLOW = 10_000

/**
 * What went wrong, or that the test network is slow. It is not ours and it can
 * be down, so there is always a way to see the same thing without it.
 */
export function Trouble({ problem, busy, failed = 'notSent', patience = SLOW }: { problem?: Problem; busy: boolean; failed?: TextKey; patience?: number }) {
  const { t, link } = useLanguage()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (!busy) return
    const timer = setTimeout(() => setSlow(true), patience)
    return () => clearTimeout(timer)
  }, [busy])
  if (!problem && !slow) return null
  // The other screens need something from the network that a simulation does not have.
  const same = ['#/what-if', '#/judge'].includes(location.hash) ? location.hash.slice(2) : location.hash.startsWith('#/cut') ? 'cut' : 'last-spot'
  return (
    <p role="alert">
      {t(!problem ? 'slow' : problem === 'failed' ? failed : TEXT[problem])}
      {network && (!problem || problem === 'failed') && <> <a href={link(`#/${same}`, true)}>{t('seeSimulation')}</a></>}
    </p>
  )
}
