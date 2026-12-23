import { useState } from 'react'
import type { Go } from '../App'
import { Line, MaterialField, NumberField, Page, sizeText, useMaterialName } from '../components/Basics'
import { SheetPlan } from '../components/SheetPlan'
import { useLanguage } from '../i18n'
import { coverage, pack, type Piece } from '../layout/pack'
import { PIECES } from '../purchase/demo'
import { useStore } from '../store'

const LETTERS = 'ABCDEFGH'
const DEMO: Piece[] = PIECES.map(({ w, h }) => ({ w, h, count: 1 }))
const area = (p: Piece) => p.w * p.h * p.count

export function Cut({ go }: { go: Go }) {
  const { t, percent } = useLanguage()
  const { list, update } = useStore()
  const name = useMaterialName()
  const [material, setMaterial] = useState('mdf')
  const [pieces, setPieces] = useState(DEMO)
  const [turn, setTurn] = useState(false)
  const [note, setNote] = useState('')

  const placed = pack(pieces, turn)
  const total = pieces.reduce((sum, p) => sum + area(p), 0)
  const change = (index: number, part: Partial<Piece>) => {
    setNote('')
    setPieces(pieces.map((p, i) => (i === index ? { ...p, ...part } : p)))
  }
  const save = (title: string) => {
    update({ list: [`${title} · ${name(material)} · ${pieces.map((p) => `${sizeText(p)} × ${p.count}`).join(', ')}`, ...list] })
    setNote(t('saved'))
  }
  const share = () => {
    if (material === 'mdf' && JSON.stringify(pieces) === JSON.stringify(DEMO)) go('last-spot')
    else save(t('quotePending'))
  }
  return (
    <Page title={t('cutTitle')} back={() => go('home')}>
      <p>{t('cutLead')}</p>
      <div className="two">
        <div>
          <MaterialField value={material} onChange={setMaterial} />
          {pieces.map((p, i) => (
            <div className="line piece-row" key={i}>
              <b>{LETTERS[i]}</b>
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
          <SheetPlan placed={placed ?? []} label={({ piece }) => LETTERS[piece]} />
          <div aria-live="polite">
            {placed ? (
              <>
                <div className="big">{percent(coverage(placed))}</div>{t('covered')}
                <div className="box shares">
                  <small>{t('costShare')}</small>
                  {pieces.map((p, i) => <Line key={i} label={LETTERS[i]}>{percent((area(p) / total) * 100)}</Line>)}
                </div>
              </>
            ) : t(pack(pieces, true) ? 'fitsTurned' : 'noFit')}
          </div>
          <button className="cta" disabled={!placed} onClick={() => save('Cut')}>{t('save')}</button>
          <button className="outline" disabled={!placed} onClick={share}>{t('shareSheet')}</button>
          <small role="status">{note}</small>
        </div>
      </div>
    </Page>
  )
}
