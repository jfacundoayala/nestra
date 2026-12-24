import { useState } from 'react'
import type { Go } from '../App'
import { Line, MaterialField, NumberField, Page, sizeText, useMaterialName } from '../components/Basics'
import { SheetPlan } from '../components/SheetPlan'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { coverage, GAP, pack, SHEET, type Piece, type Size } from '../layout/pack'
import { LETTERS, readPlan, writePlan } from '../data/plan'
import { formatOf, FORMATS, LONGEST, OTHER, sheetWrong, SIDE } from '../data/sheets'
import { PIECES } from '../purchase/demo'
import { useStore } from '../store'

const DEMO = { material: 'mdf', pieces: PIECES.map(({ w, h }): Piece => ({ w, h, count: 1 })), turn: false }
const area = (p: Piece) => p.w * p.h * p.count

/** `from` is the plan somebody shared in a link. */
export function Cut({ from, go }: { from?: string; go: Go }) {
  const { t, percent } = useLanguage()
  const { list, update } = useStore()
  const name = useMaterialName()
  const [shared] = useState(() => (from ? readPlan(from) : undefined))
  const [material, setMaterial] = useState((shared ?? DEMO).material)
  const [pieces, setPieces] = useState((shared ?? DEMO).pieces)
  const [turn, setTurn] = useState((shared ?? DEMO).turn)
  const [sheet, setSheet] = useState<Size>(shared?.sheet ?? SHEET)
  const [format, setFormat] = useState(() => formatOf(sheet))
  const plan = writePlan({ material, pieces, turn, sheet })
  /** What was done with a plan. It says nothing about the next one. */
  const [note, setNote] = useState<{ text: TextKey; plan: string } | undefined>(from && !shared ? { text: 'planGone', plan } : undefined)

  const listed = FORMATS.find(({ id }) => id === format)
  /** While somebody types another size, it can be one no sheet has. */
  const wrong = sheetWrong(sheet)
  const real = !wrong
  const about = `sheet-from${wrong ? ' sheet-wrong' : ''}`
  const placed = real ? pack(pieces, turn, sheet) : null
  // "Another size" starts from the sheet on screen.
  // A size published for a product we list brings that material, so the two never disagree.
  const choose = (id: string) => {
    const chosen = FORMATS.find((f) => f.id === id)
    setFormat(id)
    setSheet(chosen?.size ?? sheet)
    if (chosen?.material) setMaterial(chosen.material)
  }
  const total = pieces.reduce((sum, p) => sum + area(p), 0)
  const change = (index: number, part: Partial<Piece>) => setPieces(pieces.map((p, i) => (i === index ? { ...p, ...part } : p)))
  const save = () => {
    const on = listed?.id === 'demo' ? '' : ` · ${t('onSheet', { size: sizeText(sheet) })}`
    update({ list: [`Cut · ${name(material)} · ${pieces.map((p) => `${sizeText(p)} × ${p.count}`).join(', ')}${on}`, ...list] })
    setNote({ text: 'saved', plan })
  }
  const share = () => {
    const link = `${location.origin}/#/cut/${plan}`
    void navigator.clipboard.writeText(link).then(() => setNote({ text: 'linkCopied', plan }), () => prompt(t('copyLink'), link))
  }
  return (
    <Page title={t('cutTitle')} back={() => go('home')}>
      <p>{t('cutLead')} {t('sawGap', { gap: GAP })}</p>
      <div className="two">
        <div>
          <MaterialField value={material} onChange={setMaterial} />
          <label className="sheet-field">{t('sheetSize')}
            <select value={format} aria-describedby="sheet-from" onChange={(e) => choose(e.target.value)}>
              {FORMATS.map(({ id, name, size }) => <option key={id} value={id}>{t(name)} · {sizeText(size)}</option>)}
              <option value={OTHER}>{t('sheetOther')}</option>
            </select>
          </label>
          {!listed && (
            <div className="line piece-row" role="group" aria-label={t('sheetOther')}>
              <NumberField label={t('sheetWidth')} value={sheet.w} {...SIDE} describedBy={about} invalid={!real} onChange={(w) => setSheet({ ...sheet, w })} />
              <NumberField label={t('sheetHeight')} value={sheet.h} {...SIDE} describedBy={about} invalid={!real} onChange={(h) => setSheet({ ...sheet, h })} />
            </div>
          )}
          {/* What is wrong is said next to the fields. The panel announces that there is no plan. */}
          {wrong && <small className="sheet-from wrong" id="sheet-wrong">{t(wrong, { ...SIDE, n: LONGEST })}</small>}
          <small className="sheet-from" id="sheet-from">
            {!listed ? t('sheetOwn', SIDE) : listed.shop ? t('sheetFromShop', { shop: listed.shop, name: t(listed.name) }) : t('sheetFromDemo')}
            {listed?.shop && listed.material !== material && ` ${t('sheetOtherMaterial')}`}
          </small>
          {pieces.map((p, i) => (
            <div className="line piece-row" role="group" aria-label={t('pieceName', { piece: LETTERS[i]! })} key={i}>
              <b aria-hidden="true">{LETTERS[i]}</b>
              <NumberField label={t('width')} value={p.w} onChange={(w) => change(i, { w })} />
              <NumberField label={t('height')} value={p.h} onChange={(h) => change(i, { h })} />
              <NumberField label={t('count')} value={p.count} max={10} onChange={(count) => change(i, { count })} />
              {pieces.length > 1 && <button aria-label={t('removePiece', { piece: LETTERS[i]! })} onClick={() => setPieces(pieces.filter((_, j) => j !== i))}>×</button>}
            </div>
          ))}
          {pieces.length < LETTERS.length && <button className="small" onClick={() => setPieces([...pieces, { w: 150, h: 100, count: 1 }])}>{t('addPiece')}</button>}
          <label className="check"><input type="checkbox" checked={turn} onChange={(e) => setTurn(e.target.checked)} /> {t('allowTurn')}</label>
        </div>
        <div className="panel">
          <SheetPlan placed={placed ?? []} sheet={real ? sheet : SHEET} tall={real && sheet.h > sheet.w ? 450 : undefined} label={({ piece }) => LETTERS[piece]} />
          <div aria-live="polite">
            {placed ? (
              <>
                <div className="big">{percent(coverage(placed, sheet))}</div>{t('covered')}
                <div className="box shares">
                  <small>{t('costShare')}</small>
                  {pieces.map((p, i) => <Line key={i} label={LETTERS[i]}>{percent((area(p) / total) * 100)}</Line>)}
                </div>
              </>
            ) : !real ? t('sheetFix') : t(pack(pieces, true, sheet) ? 'fitsTurned' : 'noFit')}
          </div>
          <button className="cta" disabled={!placed} onClick={save}>{t('save')}</button>
          <button className="outline" disabled={!placed} onClick={share}>{t('sharePlan')}</button>
          {plan === writePlan(DEMO) && <button className="outline" onClick={() => go('last-spot')}>{t('seeLastSpot')}</button>}
          <small role="status">{note?.plan === plan && t(note.text)}</small>
        </div>
      </div>
    </Page>
  )
}
