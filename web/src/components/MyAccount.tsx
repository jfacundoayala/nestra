import { useKeepFocus } from '../focus'
import { useLanguage } from '../i18n'
import { network } from '../stellar/network'
import { useVisit } from '../visit'
import { OpenKnown, useLeave } from './OpenKnown'
import { Progress } from './Progress'
import { Trouble } from './Trouble'

/** The public page of their account. Nothing in the simulation, or until they have one. */
export function AccountLink() {
  const { t } = useLanguage()
  const { account } = useVisit()
  if (!network || !account) return null
  return <a data-testid="account" href={`${network.explorer}/contract/${account}`} target="_blank" rel="noreferrer">{t('myAccount')} {account.slice(0, 4)}…{account.slice(-4)} ↗</a>
}

/** Where somebody makes or opens their account without being in a purchase. */
export function MyAccount() {
  const { t } = useLanguage()
  const { real, account, fingerprint, busy, doing, problem, openAccount } = useVisit()
  const leave = useLeave()
  // The button goes away when the account is open, so the keyboard is taken to what says so.
  const told = useKeepFocus<HTMLDivElement>(`${busy} ${account}`)
  if (!real || (!account && !fingerprint)) return null
  return (
    <>
      <h2>{t('myAccount')}</h2>
      <div className="panel account" data-testid="my-account">
        <div className="told" aria-live="polite" ref={told} tabIndex={-1}>{account && <span>{t('accountOpen')}</span>}</div>
        {account ? <AccountLink /> : (
          <>
            <Trouble problem={problem} busy={busy} failed="notPrepared" />
            <Progress doing={doing} />
            <button className="outline" disabled={busy} onClick={() => { if (leave()) openAccount() }}>{t('enterStellarAccount')}</button>
            <small className="notice">{t('fingerprintHelp')}</small>
            <OpenKnown />
          </>
        )}
      </div>
    </>
  )
}
