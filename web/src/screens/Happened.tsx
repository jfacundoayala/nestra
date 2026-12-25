import { useEffect, useState } from 'react'
import { back } from '../address'
import type { Go } from '../App'
import { Line, Page } from '../components/Basics'
import { useLanguage } from '../i18n'
import { TEXTS, type TextKey } from '../i18n/texts'
import { TIERS } from '../purchase/demo'
import { played } from '../purchase/judge'
import { txLink } from '../purchase/proof'
import { dayText, demoCast, finished, fromTheStart, SIMULATED_CAST, simulatedStory, storyLines, storyTotals, whenText, type Role, type StoryLine, type Told, type Who } from '../purchase/story'
import { network, realToo } from '../stellar/network'
import { useStore } from '../store'

/**
 * What happened in a purchase, one line for each record the contract wrote.
 * On Stellar the lines are read from the network, or from the copy saved on a
 * day that the screen names. Without a network they are a simulation, and it says so.
 */

const NAMES: Record<Role, TextKey> = { sarah: 'storyWhoSarah', mike: 'storyWhoMike', emily: 'storyWhoEmily', last: 'storyWhoLast', signShop: 'storyWhoSignShop', maker: 'storyWhoMaker' }

type Read = { state: 'reading' } | { state: 'failed' } | { state: 'done'; events: Told[]; live: boolean; saved?: string }

/** The same line said to the person who did it, when there is one. */
const toYou = (text: TextKey) => (`${text}You` in TEXTS ? `${text}You` as TextKey : text)

/** `mine`: the person reading plays Emily, so what she did is told as theirs. */
function Lines({ lines, explorer, mine }: { lines: StoryLine[]; explorer?: string; mine?: boolean }) {
  const { t, amount, english } = useLanguage()
  const name = (who?: Who) => (!who ? '' : 'role' in who ? t(NAMES[who.role]) : t('storyWhoAddress', { address: `${who.address.slice(0, 4)}…${who.address.slice(-4)}` }))
  return (
    <ol className="story" data-testid="story">
      {lines.map((line, i) => {
        const money = Object.fromEntries(Object.entries(line.money ?? {}).map(([key, value]) => [key, amount(value)]))
        const text = t(mine && line.who && 'role' in line.who && line.who.role === 'emily' ? toYou(line.text) : line.text, { who: name(line.who), n: line.n ?? '', before: line.before ?? '', ...money })
        const link = txLink(explorer, line.hash)
        return (
          <li key={i}>
            <span>{text.charAt(0).toUpperCase() + text.slice(1)}</span>
            {line.at && <small><time dateTime={line.at}>{whenText(line.at, english)}</time></small>}
            {link && <a href={link} target="_blank" rel="noreferrer" aria-label={t('storySeeTxStep', { n: i + 1 })}>{t('storySeeTx')} ↗</a>}
          </li>
        )
      })}
    </ol>
  )
}

function Totals({ events }: { events: Told[] }) {
  const { t, amount } = useLanguage()
  const sums = storyTotals(events)
  return (
    <div className="box split" data-testid="story-totals">
      <b>{t('storyTotals')}</b>
      <Line label={t('storyDeposited')}>{amount(sums.deposited)}</Line>
      <Line label={t('storyBack')}>{amount(sums.back)}</Line>
      <Line label={t('storyToShop')}>{amount(sums.shop)}</Line>
      <Line label={t('storyToWorkshop')}>{amount(sums.workshop)}</Line>
      <Line label={t('storyService')}>{amount(sums.service)}</Line>
      <Line label={t('storyHeld')}>{amount(sums.held)}</Line>
      <small>{t(finished(events) ? 'storyAddsUp' : 'storyStillOpen')}</small>
    </div>
  )
}

export function Happened({ which, go }: { which?: string; go: Go }) {
  const { t, english, link } = useLanguage()
  const { step, visit } = useStore()
  // On this deployment her purchase has a number. Any other number is somebody else's.
  const mine = network && visit?.nestra === network.nestra ? visit.id : undefined
  const asked = which !== undefined && /^\d{1,9}$/.test(which) ? Number(which) : undefined
  const invalid = which !== undefined && which !== 'reference' && asked === undefined
  const target: number | 'reference' = !network ? 'reference' : which === 'reference' ? 'reference' : asked ?? mine ?? 'reference'
  const [read, setRead] = useState<Read>({ state: 'reading' })
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!network || invalid) return
    let here = true
    setRead({ state: 'reading' })
    void (async () => {
      const { readPurchase, readReference } = await import('../stellar/happened')
      if (target === 'reference') {
        const reference = await readReference()
        const { REFERENCE } = await import('../stellar/reference')
        return { state: 'done' as const, events: reference?.events ?? [], live: reference?.live ?? true, saved: REFERENCE.saved }
      }
      // Only the first transaction of the purchase is a safe place to start. From a later one the first records would be skipped.
      const known = target === mine && visit!.opened ? [visit!.opened] : []
      return { state: 'done' as const, events: await readPurchase(target, known), live: true }
    })().then((done) => { if (here) setRead(done) }, (error) => { console.error(error); if (here) setRead({ state: 'failed' }) })
    return () => { here = false }
  }, [target, tries, invalid])

  const leave = () => back(() => go(step === 'none' ? 'project' : 'purchase'))
  if (invalid) {
    return (
      <Page title={t('happenedTitle')} back={leave}>
        <p className="box lost" role="status">{t('storyBad')}</p>
        <button className="outline" onClick={() => go('happened/reference')}>{t('storySeeReference')}</button>
      </Page>
    )
  }
  if (!network) {
    const events = simulatedStory(step)
    return (
      <Page title={t('happenedTitle')} back={leave}>
        <p data-testid="whose">{which === 'reference' ? `${t('storyNotReference')} ` : asked !== undefined && `${t('storyNotOther', { n: asked })} `}{t(step === 'none' ? 'storyNoneSim' : 'storyMineSim')}</p>
        {realToo && which === 'reference' && <p><a className="link" href={link('#/happened/reference', false)}>{t('storySeeReference')}</a></p>}
        {realToo && asked !== undefined && <p><a className="link" href={link(location.hash, false)}>{t('storySeeOther', { n: asked })}</a></p>}
        <div className="box told-how" data-testid="story-simulated">
          <small className="state">{t('storySimulated')}</small>
          <small>{t('storySimulatedNote')}</small>
          <small>{t('storyAutomatic')}</small>
          <small>{t('storyNotSaving')}</small>
        </div>
        <Totals events={events} />
        <h2>{t('storySteps')}</h2>
        <Lines lines={storyLines(events, SIMULATED_CAST, TIERS)} mine />
      </Page>
    )
  }

  const events = read.state === 'done' ? read.events : []
  // The saved purchase was made with the demo, whichever contract plays it today.
  const shop = target === 'reference' ? events.flatMap((one) => (one.kind === 'created' ? [one.supplier] : []))[0] : network.demo
  const cast = demoCast(events, shop, target === 'reference' || target === mine || played.has(target) ? 'emily' : 'last')
  return (
    <Page title={t('happenedTitle')} back={leave}>
      <p>{target === 'reference' ? t('storyReference') : target === mine ? t('storyMine') : t('storyOther', { n: target })}</p>
      <div className="told-how" aria-live="polite">
        {read.state === 'reading' && <p role="status">{t('storyReading')}</p>}
        {read.state === 'failed' && <>
          <p role="alert">{t('storyFailed')}</p>
          <button className="outline" onClick={() => setTries(tries + 1)}>{t('retry')}</button>
        </>}
        {read.state === 'done' && !events.length && <p data-testid="story-none">{t('storyNone')}</p>}
        {read.state === 'done' && events.length > 0 && (
          <div className="box told-how" data-testid="story-source">
            <small>{read.live ? t('storyLive') : t('storyRecorded', { date: dayText(read.saved!, english) })}</small>
            {cast.size > 0 && <small>{t('storyAutomatic')}</small>}
            <small>{t('storyNotSaving')}</small>
          </div>
        )}
      </div>
      {events.length > 0 && <>
        {/* First whether it adds up, and then the records it comes from. */}
        {fromTheStart(events) && <Totals events={events} />}
        <h2>{t('storySteps')}</h2>
        {!fromTheStart(events) && <p data-testid="story-partial">{t('storyPartial')}</p>}
        <Lines lines={storyLines(events, cast, cast.size ? TIERS : undefined)} explorer={network.explorer} mine={target === mine} />
      </>}
      {/* After the answer, so the foot does not jump when it arrives. */}
      {read.state !== 'reading' && <>
        <div className="actions">
          {target !== 'reference' && <button className="outline" onClick={() => go('happened/reference')}>{t('storySeeReference')}</button>}
          {target !== mine && mine !== undefined && <button className="outline" onClick={() => go('happened')}>{t('storySeeMine')}</button>}
        </div>
        <small className="notice">{t('onStellar')}.</small>
      </>}
    </Page>
  )
}
