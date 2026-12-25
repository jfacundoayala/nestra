import { useLanguage } from '../i18n'
import { useVisit } from '../visit'
import { Progress } from './Progress'
import { Trouble } from './Trouble'

/** Before another account takes the place of an unfinished purchase, the person decides. */
export function useLeave() {
  const { t } = useLanguage()
  const { unfinished } = useVisit()
  return () => !unfinished || confirm(t('leaveAsk'))
}

/**
 * For who made their account on another device, or cleared this browser (rule W7).
 * `join`: and go on with this purchase. `alone`: the screen does not say on its own how it goes.
 */
export function OpenKnown({ join, alone }: { join?: boolean; alone?: boolean }) {
  const { t } = useLanguage()
  const { real, account, fingerprint, busy, doing, problem, openKnown } = useVisit()
  const leave = useLeave()
  if (!real || account || !fingerprint) return null
  return (
    <>
      {alone && <Trouble problem={problem} busy={busy} failed="notPrepared" />}
      {alone && <Progress doing={doing} />}
      <div className="known">
        <button className="small" disabled={busy} onClick={() => { if (leave()) openKnown(join) }}>{t(alone && busy ? 'opening' : 'openKnown')}</button>
        <small>{t('openKnownHelp')}</small>
      </div>
    </>
  )
}
