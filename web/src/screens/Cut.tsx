import { useMemo, useState } from 'react'
import { fromInside } from '../address'
import type { Go } from '../App'
import { CutView } from '../components/CutView'
import { Line, MaterialField, NoLaser, NumberField, Page, sizeText, useMaterialName, useSheetText } from '../components/Basics'
import { Guide } from '../components/Guide'
import { OwnSheet } from '../components/OwnSheet'
import { Passes, useCuttingCost } from '../components/Passes'
import { SEARCH } from '../components/StackArt'
import { Tabs } from '../components/Tabs'
import { useLanguage } from '../i18n'
import type { TextKey } from '../i18n/texts'
import { fewest, passes } from '../layout/cuts'
import { coverage, pack, SHEET, type Piece, type Size } from '../layout/pack'
import { FIT_START } from '../data/fit'
import { searchWord } from '../data/guide'
import { cutByShop, TOOLS } from '../data/ideas'
import { sampleOf } from '../data/offers'
import { allPieces, carry, labelsOf, LETTERS, readPlan, SPARE, writePlan } from '../data/plan'
import { formatFor, formatOf, FORMATS, LONGEST, OTHER, sheetWrong, SIDE } from '../data/sheets'
import { keptOwn } from '../ownStore'
import { PIECES } from '../purchase/demo'
import { network } from '../stellar/network'
import { useStore } from '../store'

const DEMO = { material: 'mdf', pieces: PIECES.map(({ w, h }): Piece => ({ w, h, count: 1 })), turn: false }
const area = (p: Piece) => p.w * p.h * p.count
/** With more pieces than these, trying other orders would make the page wait. */
const MOST_TO_REORDER = 40
type Part = 'pieces' | 'costs' | 'share'

/** `from` is the plan somebody shared in a link. */
export function Cut({ from, go }: { from?: string; go: Go }) {
  const { t, pick, percent, amount, english, link } = useLanguage()
  const { list, update } = useStore()
  const name = useMaterialName()
  const [shared] = useState(() => (from ? readPlan(from) : undefined))
  /** Somebody else made it, so it is not theirs until they say so. The plans of the page itself need no notice. */
  const [sent] = useState(() => !!shared && !fromInside() && ![writePlan(DEMO), FIT_START].includes(writePlan(shared)))
  const [material, setMaterial] = useState((shared ?? DEMO).material)
  const say = useSheetText(material)
  const [pieces, setPieces] = useState((shared ?? DEMO).pieces)
  const [turn, setTurn] = useState((shared ?? DEMO).turn)
  const [sheet, setSheet] = useState<Size>(shared?.sheet ?? SHEET)
  /** One more piece in case a cut goes wrong. Nobody has one until they ask for it. */
  const [spare, setSpare] = useState<Size | undefined>(shared?.spare)
  const cost = useCuttingCost()
  /** Whoever has a sheet open in the contract comes back to it. */
  const [part, show] = useState<Part>(() => (network && keptOwn(network.nestra) ? 'share' : 'pieces'))
  /** The piece they are looking at. The spare one goes after the others. */
  const [looked, look] = useState(0)
  const [format, setFormat] = useState(() => formatOf(sheet, material))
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
  const cutting = cost.of(cuts?.mine)
  const labels = labelsOf(placed ?? [], { pieces, spare })
  const letter = (piece: number) => (spare && piece === pieces.length ? SPARE : LETTERS[piece]!)
  const chosen = Math.min(looked, all.length - 1)
  const units = all.reduce((sum, { count }) => sum + count, 0)
  // "Another size" starts from the sheet on screen.
  // A size published for a product we list brings that material, so the two never disagree.
  const choose = (id: string) => {
    const chosen = FORMATS.find((f) => f.id === id)
    setFormat(id)
    setSheet(chosen?.size ?? sheet)
    if (chosen?.materials && !chosen.materials.includes(material)) setMaterial(chosen.materials[0]!)
  }
  // Two materials can come in the same size, each from its own shop. The format follows the material.
  const use = (id: string) => {
    setMaterial(id)
    if (listed) setFormat(formatFor(sheet, id)?.id ?? format)
  }
  const total = all.reduce((sum, p) => sum + area(p), 0)
  const change = (index: number, part: Partial<Piece>) => setPieces(pieces.map((p, i) => (i === index ? { ...p, ...part } : p)))
  const save = () => {
    const on = listed?.id === 'demo' ? '' : ` · ${say('onSheet', { size: sizeText(sheet) })}`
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
  const share = () => {
    const drawing = link(`#/cut/${plan}`)
    void navigator.clipboard.writeText(drawing).then(() => setNote({ text: 'linkCopied', plan }), () => prompt(t('copyLink'), drawing))
  }
  const start = () => { setMaterial(DEMO.material); setPieces(DEMO.pieces); setTurn(DEMO.turn); setSheet(SHEET); setFormat('demo'); setSpare(undefined); look(0) }
  /** The letter of a row. It says which piece the drawing has marked, and a tap marks another. */
  const mark = (piece: number) => <button className="letter" aria-label={t('lookAt', { piece: letter(piece) })} aria-pressed={piece === chosen} onClick={() => look(piece)}>{letter(piece)}</button>
  const pieceFields = (
    <>
      {sent && <p className="box from-link" data-testid="from-link">{t('planFromLink')}</p>}
      <div className="with-sample"><img src={sampleOf(material)} alt="" width={72} height={48} /><MaterialField value={material} onChange={use} /></div>
      <NoLaser material={material} />
      {/* Who cuts it, when it is not cut at home, and what its edges are like. */}
      {cutByShop(material) && <small className="sheet-from" data-testid="cut-by-shop">{pick(TOOLS[material]!)}</small>}
      <label className="sheet-field">{say('sheetSize')}
        <select value={format} aria-describedby="sheet-from" onChange={(e) => choose(e.target.value)}>
          {FORMATS.map(({ id, name, size }) => <option key={id} value={id}>{say(name)} · {sizeText(size)}</option>)}
          <option value={OTHER}>{t('sheetOther')}</option>
        </select>
      </label>
      {!listed && (
        <div className="line piece-row" role="group" aria-label={t('sheetOther')}>
          <NumberField label={say('sheetWidth')} value={sheet.w} {...SIDE} describedBy={about} invalid={!real} onChange={(w) => setSheet({ ...sheet, w })} />
          <NumberField label={say('sheetHeight')} value={sheet.h} {...SIDE} describedBy={about} invalid={!real} onChange={(h) => setSheet({ ...sheet, h })} />
        </div>
      )}
      {/* What is wrong is said next to the fields. The panel announces that there is no plan. */}
      {wrong && <small className="sheet-from wrong" id="sheet-wrong">{say(wrong, { ...SIDE, n: LONGEST })}</small>}
      <small className="sheet-from" id="sheet-from">
        {!listed ? t('sheetOwn', SIDE) : listed.shop ? t('sheetFromShop', { shop: listed.shop, name: t(listed.name) }) : say('sheetFromDemo')}
        {listed?.shop && !listed.materials?.includes(material) && ` ${t('sheetOtherMaterial')}`}
      </small>
      <h2>{t('yourPieces')}</h2>
      {plan === FIT_START && <small className="sheet-from">{t('fitStartPiece')}</small>}
      {pieces.map((p, i) => (
        <div className={`line piece-row ${i === chosen ? 'chosen' : ''}`} role="group" aria-label={t('pieceName', { piece: LETTERS[i]! })} key={i} onFocus={() => look(i)}>
          {mark(i)}
          <NumberField label={t('width')} value={p.w} onChange={(w) => change(i, { w })} />
          <NumberField label={t('height')} value={p.h} onChange={(h) => change(i, { h })} />
          <NumberField label={t('count')} value={p.count} max={10} onChange={(count) => change(i, { count })} />
          {pieces.length > 1 && <button className="off" aria-label={t('removePiece', { piece: LETTERS[i]! })} onClick={() => { setPieces(pieces.filter((_, j) => j !== i)); look(0) }}>×</button>}
        </div>
      ))}
      <div className="line">
        {pieces.length < LETTERS.length ? <button className="text" onClick={() => { setPieces([...pieces, { w: 150, h: 100, count: 1 }]); look(pieces.length) }}>{t('addPiece')}</button> : <span />}
        {plan !== writePlan(DEMO) && <button className="text" onClick={start}>{t('startPlan')}</button>}
      </div>
      <label className="check"><input type="checkbox" checked={turn} onChange={(e) => setTurn(e.target.checked)} /> {t('allowTurn')}</label>
      <label className="check"><input type="checkbox" checked={!!spare} onChange={(e) => setSpare(e.target.checked ? { w: pieces[0]!.w, h: pieces[0]!.h } : undefined)} /> {t('spareAdd')}</label>
      {spare && (
        <>
          <div className={`line piece-row ${pieces.length === chosen ? 'chosen' : ''}`} role="group" aria-label={t('spareName')} onFocus={() => look(pieces.length)}>
            {mark(pieces.length)}
            <NumberField label={t('width')} value={spare.w} describedBy="spare-start" onChange={(w) => setSpare({ ...spare, w })} />
            <NumberField label={t('height')} value={spare.h} describedBy="spare-start" onChange={(h) => setSpare({ ...spare, h })} />
          </div>
          <small className="sheet-from" id="spare-start">{t('spareStart')}</small>
        </>
      )}
      <Guide onSearch={find} onUse={use} />
    </>
  )
  const costs = !placed || !cuts ? <p>{t('costsNone')}</p> : (
    <>
      <div className="shares">
        <h2>{say('costShare')}</h2>
        {pieces.map((p, i) => <Line key={i} label={LETTERS[i]}>{percent((area(p) / total) * 100)}</Line>)}
        {spare && <Line label={t('spareName')}>{percent(((spare.w * spare.h) / total) * 100)}</Line>}
      </div>
      <Passes material={material} cuts={cuts} used={coverage(placed, sheet)} usedWithout={spare && base ? coverage(base, sheet) : undefined} sheet={sheet} cost={cost} onUse={setPieces} />
    </>
  )
  const sharing = (
    <>
      <OwnSheet plan={plan} material={material} sheet={sheet} placed={placed} labels={labels} cutting={cutting} />
      <button className="outline wide" disabled={!placed} onClick={share}>{t('sharePlan')}</button>
      <button className="outline wide" disabled={!placed} aria-describedby={plan === writePlan(DEMO) ? 'fit-demo' : undefined} onClick={findSheet}>{say('fitFind')}</button>
      {plan === writePlan(DEMO) && <small id="fit-demo">{t('fitDemoPieces')}</small>}
      {plan === writePlan(DEMO) && <button className="outline wide" onClick={() => go('last-spot')}>{t('seeLastSpot')}</button>}
    </>
  )
  return (
    <div className="cut-screen">
      <Page title={t('cutTitle')} back={() => go('home')}>
        <div className="cut-parts">
          <div>
            <Tabs label={t('cutTitle')} now={part} onChange={show} tabs={[['pieces', t('partPieces'), pieceFields], ['costs', t('partCosts'), costs], ['share', say('partShare'), sharing]]} />
          </div>
          <div className="preview">
            <CutView placed={placed ?? []} sheet={real ? sheet : SHEET} material={material} label={letter} chosen={chosen} onChoose={look} />
            <div aria-live="polite">
              {placed ? (
                <>
                  <dl className="sums">
                    <div><dt>{t('sumUsed')}</dt><dd className="big">{percent(coverage(placed, sheet))}</dd></div>
                    <div><dt>{t('sumPlaced')}</dt><dd>{placed.length} / {units}</dd></div>
                    <div><dt>{t('sumCutting')}</dt><dd>{cutting > 0n ? amount(cutting) : t('sumNoCutting')}</dd></div>
                  </dl>
                  {spare && base && <p className="spare-use">{t('spareUse', { with: percent(coverage(placed, sheet)), without: percent(coverage(base, sheet)) })}</p>}
                </>
              ) : <p className="box no">{!real ? say('sheetFix') : t(pack(all, true, sheet) ? 'fitsTurned' : spare && base ? 'spareNoFit' : 'noFit')}</p>}
            </div>
            <div className="line view-end">
              <small>{t('cutApprove')}</small>
              <div className="actions">
                <button className="outline" disabled={!placed} onClick={save}>{t('save')}</button>
                {part !== 'share' && <button className="cta" disabled={!placed} onClick={() => show('share')}>{say('partShareGo')}</button>}
              </div>
            </div>
            <small role="status">{note?.plan === plan && t(note.text)}</small>
          </div>
        </div>
      </Page>
    </div>
  )
}
