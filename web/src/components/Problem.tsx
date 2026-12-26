import { LESS_THAN_BARE, LESS_THAN_FIFTH, LESS_THAN_LOOSE, LESS_THAN_WHOLE, LOOSE, SHARED, SHEET_CM, STEP, UNUSED, WHOLE, WHOLE_BARE, WHOLE_FIFTH } from '../data/gain'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { GAP, SHEET } from '../layout/pack'
import { EMILY, PIECES } from '../purchase/demo'
import { SheetPlan, usePlanText } from './SheetPlan'

const NAMES = ['Sarah', 'Mike']
/** Where the drawing says how much is left: the band of the sheet above her piece. */
const SPARE = { x: GAP, y: GAP, w: SHEET.w - 2 * GAP, h: PIECES[EMILY]!.y - 2 * GAP, piece: 0 }
const ALONE: TextKey[] = ['problemAlonePay', 'problemAloneLeft', 'problemAloneCarry']
const WITH: TextKey[] = ['problemWithPay', 'problemWithLeft', 'problemWithCarry']

/**
 * The problem and the answer in one look, with what she saves as its title, against the whole sheet and against the loose piece: the
 * same piece bought with the whole sheet or as a spot on a shared one. The part nobody uses is drawn as an area.
 * An example with the prices of the demo (data/gain.ts).
 */
export function Problem() {
  const { t, amount } = useLanguage()
  const planText = usePlanText()
  const values = { n: UNUSED, size: SHEET_CM }
  return (
    <div className="panel problem" data-testid="problem">
      <div className="saves">
        <h2>{t('problemTitle', { percent: LESS_THAN_WHOLE.percent })}</h2>
        <p>{t('problemLoose', { percent: LESS_THAN_LOOSE.percent })}</p>
      </div>
      <div className="sides">
        <div className="box" data-testid="problem-alone">
          <b>{t('problemAlone')}</b>
          <SheetPlan
            placed={[SPARE, PIECES[EMILY]!]} material="unused" says={`${planText('sheet', SHEET, [PIECES[EMILY]!], () => t('you'))} ${t('problemSpare', values)}.`}
            label={({ piece }) => (piece === EMILY ? t('you') : t('problemSpare', values))}
            className={({ piece }) => (piece === EMILY ? 'mine' : 'spare')}
          />
          <b className="price">{amount(WHOLE)}</b>
          <ul>{ALONE.map((line) => <li key={line}>{t(line, values)}</li>)}</ul>
        </div>
        <div className="box" data-testid="problem-with">
          <b>{t('problemWith')}</b>
          <SheetPlan
            placed={PIECES} material="mdf"
            label={({ piece }) => (piece === EMILY ? t('you') : NAMES[piece])}
            className={({ piece }) => (piece === EMILY ? 'mine' : 'others')}
          />
          <b className="price">{amount(SHARED)}</b>
          <ul>{WITH.map((line) => <li key={line}>{t(line)}</li>)}</ul>
        </div>
      </div>
      <div className="why">
        <p>{t('problemSaved', { less: amount(LESS_THAN_WHOLE.amount), loose: amount(LOOSE) })}</p>
        <p>{t('problemWhy', { now: amount(STEP[0]), next: amount(STEP[1]) })}</p>
        <p>{t('safe')}</p>
      </div>
      <small><b>{t('example')}</b> · {t('problemNote')}</small>
      <details>
        <summary>{t('problemNoteHow')}</summary>
        <small>{t('problemNoteMore', { cost: amount(SHARED), loose: amount(LOOSE), whole: amount(WHOLE), bare: amount(WHOLE_BARE), lessBare: amount(LESS_THAN_BARE.amount), percentBare: LESS_THAN_BARE.percent, fifth: amount(WHOLE_FIFTH), lessFifth: amount(LESS_THAN_FIFTH.amount), percentFifth: LESS_THAN_FIFTH.percent })}</small>
      </details>
    </div>
  )
}
