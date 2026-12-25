import { useMemo, useState } from 'react'
import type { Go } from '../App'
import { Line, MaterialField, NumberField, Page, sizeText, useMaterialName } from '../components/Basics'
import { Guide } from '../components/Guide'
import { OwnSheet } from '../components/OwnSheet'
import { SheetPlan } from '../components/SheetPlan'
import { SEARCH } from '../components/StackArt'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { fewest, PASS_EXAMPLE, PASS_MAX, passCost, passes, passPrice } from '../layout/cuts'
import { coverage, GAP, pack, SHEET, type Piece, type Size } from '../layout/pack'
import { TRIP_MAX, tripOf } from '../data/compare'
import { FIT_START } from '../data/fit'
import { searchWord } from '../data/guide'
import { allPieces, carry, LETTERS, readPlan, SPARE, writePlan } from '../data/plan'
import { formatOf, FORMATS, LONGEST, OTHER, sheetWrong, SIDE } from '../data/sheets'
import { PIECES } from '../purchase/demo'
import { money } from '../purchase/money'
import { useStore } from '../store'

const DEMO = { material: 'mdf', pieces: PIECES.map(({ w, h }): Piece => ({ w, h, count: 1 })), turn: false }
const area = (p: Piece) => p.w * p.h * p.count
/** With more pieces than these, trying other orders would make the page wait. */
const MOST_TO_REORDER = 40

/** `from` is the plan somebody shared in a link. */
export function Cut({ from, go }: { from?: string; go: Go }) {
  const { t, percent, amount, english } = useLanguage()
  const { list, update } = useStore()
  const name = useMaterialName()
  const [shared] = useState(() => (from ? readPlan(from) : undefined))
  const [material, setMaterial] = useState((shared ?? DEMO).material)
  const [pieces, setPieces] = useState((shared ?? DEMO).pieces)
  const [turn, setTurn] = useState((shared ?? DEMO).turn)
  const [sheet, setSheet] = useState<Size>(shared?.sheet ?? SHEET)
  /** One more piece in case a cut goes wrong. Nobody has one until they ask for it. */
  const [spare, setSpare] = useState<Size | undefined>(shared?.spare)
  /** What the shop charges for one pass of the saw, as typed. */
  const [price, setPrice] = useState(PASS_EXAMPLE)
  /** What the workshop charges once for the job, as typed. Empty until somebody has one. */
  const [fixed, setFixed] = useState('')
  const [format, setFormat] = useState(() => formatOf(sheet))
  const plan = writePlan({ material, pieces, turn, sheet, spare })
  /** What was done with a plan. It says nothing about the next one. */
  const [note, setNote] = useState<{ text: TextKey; plan: string } | undefined>(from && !shared ? { text: 'planGone', plan } : undefined)

  const listed = FORMATS.find(({ id }) => id === format)
  /** While somebody types another size, it can be one no sheet has. */
  const wrong = sheetWrong(sheet)
  const real = !wrong
  const about = `sheet-from${wrong ? ' sheet-wrong' : ''}`
  /** Everything to cut: the spare piece goes last, so the plan without it is the same plan minus one piece. */
  const all = useMemo(() => allPieces({ pieces, spare }), [pieces, spare])
  const placed = useMemo(() => (real ? pack(all, turn, sheet) : null), [real, all, turn, sheet])
  const base = useMemo(() => (spare && real ? pack(pieces, turn, sheet) : placed), [spare, real, pieces, turn, sheet, placed])
  /** The passes of this plan and of the one next to it: without the spare, or with the pieces in another order. */
  const cuts = useMemo(() => {
    if (!placed) return
    const mine = passes(placed, sheet)
    if (spare) return { mine, without: base ? passes(base, sheet) : null, tried: false }
    const tried = placed.length <= MOST_TO_REORDER
    const found = tried ? fewest(pieces, turn, sheet) : undefined
    return { mine, without: null, tried, other: found && (mine === null || found.passes < mine) ? found : undefined }
  }, [placed, base, spare, pieces, turn, sheet])
  const rate = passPrice(price)
  // Any sum, read like the other optional one of the page.
  const once = tripOf(fixed)
  /** What the workshop would charge for this plan before the service, when the page can tell. */
  const cutting = rate !== undefined && once !== 'bad' && cuts && cuts.mine !== null ? rate * BigInt(cuts.mine) + (once ?? 0n) : 0n
  /** Each piece on the sheet by its letter. Copies of one piece are numbered. */
  const labels = (placed ?? []).map(({ piece }, index, list) => {
    const letter = spare && piece === pieces.length ? SPARE : LETTERS[piece]!
    return list.filter((one) => one.piece === piece).length > 1 ? `${letter}${list.slice(0, index).filter((one) => one.piece === piece).length + 1}` : letter
  })
  // "Another size" starts from the sheet on screen.
  // A size published for a product we list brings that material, so the two never disagree.
  const choose = (id: string) => {
    const chosen = FORMATS.find((f) => f.id === id)
    setFormat(id)
    setSheet(chosen?.size ?? sheet)
    if (chosen?.material) setMaterial(chosen.material)
  }
  const total = all.reduce((sum, p) => sum + area(p), 0)
  const change = (index: number, part: Partial<Piece>) => setPieces(pieces.map((p, i) => (i === index ? { ...p, ...part } : p)))
  const save = () => {
    const on = listed?.id === 'demo' ? '' : ` · ${t('onSheet', { size: sizeText(sheet) })}`
    update({ list: [`Cut · ${name(material)} · ${pieces.map((p) => `${sizeText(p)} × ${p.count}`).join(', ')}${spare ? ` · ${t('spareName')} ${sizeText(spare)}` : ''}${on}`, ...list] })
    setNote({ text: 'saved', plan })
  }
  /** The material the guide found, looked for in Explore. */
  const find = (word: string) => {
    try { sessionStorage.setItem(SEARCH, word) } catch { /* then Explore opens without the search */ }
    go('explore')
  }
  /** The pieces go along to Explore, where each open sheet of this material says whether they fit. */
  const findSheet = () => {
    carry({ material, pieces, turn, sheet, spare })
    find(searchWord(material, english))
  }
  /** One plan and what cutting it would cost. Without a number of passes there is no amount. */
  const way = (label: string, n: number | null, used: number) => (
    <div className="pass-plan">
      <b>{label}</b>
      {n === null ? <span>{t('passesNone')}</span>
        : rate === undefined || once === 'bad' ? <span>{t(n === 1 ? 'passesOne' : 'passesLine', { n, used: percent(used) })}</span>
        : <Line label={t(n === 1 ? 'passesOne' : 'passesLine', { n, used: percent(used) })}>{amount(passCost(rate, n, once))}</Line>}
    </div>
  )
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
          <Guide onSearch={find} onUse={setMaterial} />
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
          {plan === FIT_START && <small className="sheet-from">{t('fitStartPiece')}</small>}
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
          <label className="check"><input type="checkbox" checked={!!spare} onChange={(e) => setSpare(e.target.checked ? { w: pieces[0]!.w, h: pieces[0]!.h } : undefined)} /> {t('spareAdd')}</label>
          {spare && (
            <>
              <div className="line piece-row" role="group" aria-label={t('spareName')}>
                <b aria-hidden="true">{SPARE}</b>
                <NumberField label={t('width')} value={spare.w} describedBy="spare-start" onChange={(w) => setSpare({ ...spare, w })} />
                <NumberField label={t('height')} value={spare.h} describedBy="spare-start" onChange={(h) => setSpare({ ...spare, h })} />
              </div>
              <small className="sheet-from" id="spare-start">{t('spareStart')}</small>
            </>
          )}
        </div>
        <div className="panel">
          <SheetPlan placed={placed ?? []} sheet={real ? sheet : SHEET} tall={real && sheet.h > sheet.w ? 450 : undefined} label={({ piece }) => (spare && piece === pieces.length ? SPARE : LETTERS[piece])} />
          <div aria-live="polite">
            {placed ? (
              <>
                <div className="big">{percent(coverage(placed, sheet))}</div>{t('covered')}
                {spare && base && <p className="spare-use">{t('spareUse', { with: percent(coverage(placed, sheet)), without: percent(coverage(base, sheet)) })}</p>}
                <div className="box shares">
                  <small>{t('costShare')}</small>
                  {pieces.map((p, i) => <Line key={i} label={LETTERS[i]}>{percent((area(p) / total) * 100)}</Line>)}
                  {spare && <Line label={t('spareName')}>{percent(((spare.w * spare.h) / total) * 100)}</Line>}
                </div>
              </>
            ) : !real ? t('sheetFix') : t(pack(all, true, sheet) ? 'fitsTurned' : spare && base ? 'spareNoFit' : 'noFit')}
          </div>
          {placed && cuts && (
            <div className="box passes" data-testid="passes">
              <b>{t('passesTitle')}</b>
              <small>{t('passWhat')}</small>
              <label>{t('passPrice')}
                <input
                  type="number" inputMode="decimal" min={0} max={PASS_MAX} step="0.01" value={price}
                  aria-invalid={rate === undefined || undefined} aria-describedby="pass-told pass-example"
                  onChange={(e) => setPrice(e.target.value)}
                />
              </label>
              <small id="pass-example">{t('passExample', { price: amount(money(PASS_EXAMPLE)) })}</small>
              <label>{t('passFixed')}
                <input
                  type="number" inputMode="decimal" min={0} max={TRIP_MAX} step="0.01" value={fixed}
                  aria-invalid={once === 'bad' || undefined} aria-describedby="pass-told pass-fixed"
                  onChange={(e) => setFixed(e.target.value)}
                />
              </label>
              <small id="pass-fixed">{t('passFixedNote')}</small>
              <div className="told" aria-live="polite" id="pass-told">
                {rate === undefined && <p className="warn">{t('passBad', { max: PASS_MAX })}</p>}
                {once === 'bad' && <p className="warn">{t('tripBad', { max: TRIP_MAX })}</p>}
                {way(t('planNow'), cuts.mine, coverage(placed, sheet))}
                {spare && base && way(t('planNoSpare'), cuts.without, coverage(base, sheet))}
                {cuts.other && way(t('planOther'), cuts.other.passes, coverage(cuts.other.placed, sheet))}
                {cuts.tried && !cuts.other && cuts.mine !== null && <small>{t('passesSame')}</small>}
              </div>
              {cuts.other && <button className="small" onClick={() => setPieces(cuts.other!.pieces)}>{t('useOrder')}</button>}
              <small>{t('passesNote')}</small>
            </div>
          )}
          <OwnSheet plan={plan} sheet={sheet} placed={placed} labels={labels} cutting={cutting} />
          <button className="cta" disabled={!placed} onClick={save}>{t('save')}</button>
          <button className="outline" disabled={!placed} onClick={share}>{t('sharePlan')}</button>
          <button className="outline" disabled={!placed} aria-describedby={plan === writePlan(DEMO) ? 'fit-demo' : undefined} onClick={findSheet}>{t('fitFind')}</button>
          {plan === writePlan(DEMO) && <small id="fit-demo">{t('fitDemoPieces')}</small>}
          {plan === writePlan(DEMO) && <button className="outline" onClick={() => go('last-spot')}>{t('seeLastSpot')}</button>}
          <small role="status">{note?.plan === plan && t(note.text)}</small>
        </div>
      </div>
    </Page>
  )
}
