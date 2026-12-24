import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { examples, fitIn, forMaterial, goodFor, needs, pictureFile, suits, TOOLS, USES, WRITTEN } from './ideas'
import { allOffers, hasIdeas, MATERIALS, PAPER, pieceOf } from './offers'
import { answer } from './wish'

const materials = [...MATERIALS.map((m) => m.id), PAPER]
const ideas = (material: string) => WRITTEN.filter((idea) => suits(idea, material)).map((idea) => forMaterial(idea, material))

test('I1: every idea fits in the material, whatever its size', () => {
  for (const material of ['mdf', 'eucalyptus'])
    for (let w = 40; w <= 1300; w += 140)
      for (let h = 40; h <= 900; h += 70)
        for (const { pieces, placed } of answer(material, { w, h }, false).proposals) {
          expect(placed).toHaveLength(pieces.reduce((sum, p) => sum + p.count, 0))
          // Checked here on its own, without the code that places the parts.
          placed.forEach((a, i) => {
            expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h).toBe(true)
            for (const b of placed.slice(i + 1))
              expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true)
          })
        }
})

test('there are always three ideas, and none needs cuts when asked for none', () => {
  for (const size of [{ w: 60, h: 40 }, { w: 300, h: 200 }, { w: 1200, h: 800 }]) {
    expect(answer('mdf', size, false).proposals.length).toBeGreaterThanOrEqual(3)
    expect(answer('mdf', size, true).proposals.map((p) => p.pieces)).toEqual([[], [], []])
  }
})

test('a bigger material gets a bigger version', () => {
  const base = forMaterial(WRITTEN.find((idea) => idea.slug === 'model-base')!, 'mdf')
  expect(fitIn(base, { w: 460, h: 330 }, false)!.pieces[0]!.w).toBe(420)
  expect(fitIn(base, { w: 320, h: 240 }, false)!.pieces[0]!.w).toBe(297)
})

test('the parts between others are cut for the thickness of each material', () => {
  const box = WRITTEN.find((idea) => idea.slug === 'box')!
  const inside = (material: string) => forMaterial(box, material).versions[0]!.at(-1)!.w
  expect([inside('mdf'), inside('greyboard')]).toEqual([104, 106])
})

test.each(materials)('%s: every idea has its finished picture, its steps in both languages and its tools', (material) => {
  expect(TOOLS[material]).toBeTruthy()
  for (const idea of ideas(material)) {
    expect(existsSync(`public${pictureFile(idea, material)}`), pictureFile(idea, material)).toBe(true)
    expect(idea.steps![0].length).toBe(idea.steps![1].length)
  }
})

test('the size we say an idea needs is enough, and there is no picture for a material it does not suit', () => {
  for (const material of materials)
    for (const idea of ideas(material)) if (idea.versions.length) expect(fitIn(idea, needs(idea)!, false), `${idea.slug} ${material}`).toBeTruthy()
  expect(pictureFile({ slug: 'bookends' } as never, 'mdf')).toBeUndefined()
  expect(pictureFile({ slug: '../secret' } as never, 'mdf')).toBeUndefined()
})

test('I8: everything in the market says what it is for and shows three finished things that fit', () => {
  const small = MATERIALS.map((m) => ({ id: m.id, material: m.id, w: 60, h: 40, sale: false, price: '1', place: 'x' }))
  for (const offer of allOffers(small)) {
    const { good, care, first } = USES[offer.material]!
    expect([...good, ...care].every(Boolean)).toBe(true)
    const shown = examples(offer.material, pieceOf(offer), 3)
    // Paint says what it is for and shows nothing: there is nothing to cut.
    if (!hasIdeas(offer)) { expect(shown).toEqual([]); continue }
    // Of a tiny tile there is only one thing to make.
    expect(shown).toHaveLength(offer.size?.w === 60 && ['ceramic', 'marble'].includes(offer.material) ? 1 : 3)
    for (const { idea } of shown) expect(existsSync(`public${pictureFile(idea, offer.material)}`)).toBe(true)
    // On what is published today, what the text names is what they see.
    if (!small.some((one) => one.id === offer.id)) expect(shown.map(({ idea }) => idea.slug)).toEqual(first.slice(0, 3))
    for (const slug of first) expect(suits(WRITTEN.find((idea) => idea.slug === slug)!, offer.material), `${slug} ${offer.material}`).toBe(true)
  }
})

test('paper has its own ideas, and the ones for boards are not for paper', () => {
  expect(ideas(PAPER).map((idea) => idea.slug)).toEqual(['notebook', 'templates', 'envelopes', 'folded-box', 'pennants'])
  expect(answer('mdf', { w: 300, h: 200 }, false, { question: 'un cuaderno cosido' }).note).toMatchObject({ why: 'material', materials: [PAPER] })
  expect(answer(PAPER, { w: 210, h: 297 }, false, { question: 'una cajita' }).proposals[0]!.idea.slug).toBe('folded-box')
  // A template is drawn on a whole sheet, but it is for cutting.
  expect(answer(PAPER, { w: 210, h: 297 }, true).proposals.map(({ idea }) => idea.slug)).toEqual(['notebook', 'envelopes'])
})

test('I8: a small piece only promises what fits in it', () => {
  const text = (material: string, size: { w: number; h: number }) => goodFor(material, examples(material, size, 3))
  expect(text('eucalyptus', { w: 300, h: 200 })).toEqual(USES.eucalyptus!.good)
  expect(text('eucalyptus', { w: 60, h: 40 })[0]).toMatch(/^Alcanza para cartel pintado, .+ y .+\.$/)
  expect(examples('mdf', { w: 5000, h: 10 }, 3)).toEqual([])
  expect(text('mdf', { w: 5000, h: 10 })[1]).toBe('It is too narrow for our ideas.')
  expect(answer('mdf', { w: 5000, h: 10 }, false).note).toMatchObject({ why: 'small', size: { w: 40, h: 40 } })
})
