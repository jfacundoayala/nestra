import { expect, test } from 'vitest'
import { TEXTS } from '../i18n/texts'
import { admitted, QUESTIONS, recommend, searchWord, whyNone, type Answers } from './guide'
import { suits, USES, WRITTEN } from './ideas'
import { allOffers, MATERIALS } from './offers'
import { plain } from './wish'

const ids = MATERIALS.map((m) => m.id) as string[]
/** Every way of answering the four questions. */
const ALL = QUESTIONS.reduce<Partial<Answers>[]>((list, { id, options }) => list.flatMap((one) => options.map(([value]) => ({ ...one, [id]: value }))), [{}]) as Answers[]
const picked = (answers: Answers) => recommend(answers).map(({ material }) => material)
const easy: Answers = { make: 'other', place: 'inside', weight: 'light', finish: 'any' }

test('every answer is one or two of our materials, each with a sentence the page already says', () => {
  expect(ALL).toHaveLength(5 * 2 * 3 * 3)
  for (const answers of ALL) {
    const picks = recommend(answers)
    expect(picks.length, JSON.stringify(answers)).toBeLessThanOrEqual(2)
    expect(new Set(picks.map(({ material }) => material)).size).toBe(picks.length)
    for (const { material, why } of picks) {
      // Never paint or paper: they are not in the list of materials to cut.
      expect(ids).toContain(material)
      const { good, care } = USES[material]!
      for (const n of [0, 1] as const) {
        expect(why[n]).toMatch(/^\p{Lu}[^.]+\.$/u)
        expect(`${good[n]} ${care[n]}`).toContain(why[n])
      }
    }
  }
})

test('what the page says a material cannot take, it is never recommended for', () => {
  for (const answers of ALL) {
    const got = picked(answers)
    const about = JSON.stringify(answers)
    // Water swells MDF and ruins cardboard.
    // Outside or with water, only what the page says takes water. No sentence says so of wood or acrylic.
    if (answers.place === 'outside') expect(got.every((one) => one === 'ceramic'), about).toBe(true)
    if (answers.finish === 'clear') expect(got.every((one) => one === 'acrylic'), about).toBe(true)
    if (answers.finish === 'paint') expect(got.every((one) => one === 'mdf' || one === 'eucalyptus'), about).toBe(true)
    if (answers.weight === 'some') expect(got.every((one) => ['eucalyptus', 'marble', 'ceramic'].includes(one)), about).toBe(true)
    // Tiles and marble are for coasters and bases, nothing else.
    if (answers.make !== 'base') expect(got.some((one) => one === 'ceramic' || one === 'marble'), about).toBe(false)
  }
})

test('each material is recommended only for things we have an idea for in that material', () => {
  const IDEAS: Record<Exclude<Answers['make'], 'other'>, string[]> = {
    model: ['model-base'], box: ['box', 'organizer'], sign: ['signs', 'painted-sign'], base: ['coasters', 'stone-coasters', 'plant-base', 'show-base'],
  }
  for (const answers of ALL) {
    if (answers.make === 'other') continue
    const ours = WRITTEN.filter(({ slug }) => IDEAS[answers.make as keyof typeof IDEAS].includes(slug))
    for (const material of picked(answers)) expect(ours.some((idea) => suits(idea, material)), `${answers.make} ${material}`).toBe(true)
  }
})

test('the usual answers', () => {
  expect(picked({ ...easy, make: 'model' })).toEqual(['greyboard', 'mdf'])
  expect(picked({ ...easy, make: 'box' })).toEqual(['mdf', 'greyboard'])
  expect(picked({ ...easy, make: 'sign' })).toEqual(['acrylic', 'eucalyptus'])
  expect(picked({ ...easy, make: 'base' })).toEqual(['eucalyptus', 'marble'])
  expect(recommend({ ...easy, make: 'model' })[0]!.why).toEqual(['Para maquetas, cajas y portarretratos.', 'For scale models, boxes and photo frames.'])
  expect(recommend({ ...easy, make: 'box', finish: 'clear' })).toEqual([{ material: 'acrylic', why: ['Deja pasar la luz y se limpia con un paño húmedo.', 'It lets light through and you can clean it with a damp cloth.'] }])
  expect(recommend({ ...easy, make: 'box', finish: 'paint' })).toEqual([{ material: 'mdf', why: ['Se corta con láser y se pinta bien.', 'You can cut it with a laser and it is easy to paint.'] }])
  // A plant pot outside: a tile, the only one the page says water does nothing to.
  expect(recommend({ make: 'base', place: 'outside', weight: 'some', finish: 'any' })).toEqual([{ material: 'ceramic', why: ['No le hace nada el agua.', 'Water does it no harm.'] }])
  expect(recommend({ ...easy, make: 'base', weight: 'some' })[0]).toEqual({ material: 'eucalyptus', why: ['Es firme y se puede atornillar.', 'It is strong and you can use screws in it.'] })
})

test('when nothing fits it says so, and never for what has to hold a person', () => {
  for (const answers of ALL.filter(({ weight }) => weight === 'lots')) {
    expect(recommend(answers)).toEqual([])
    expect(whyNone(answers)).toBe('wishWeight')
  }
  // Something else, with nothing asked of it: we do not guess.
  expect(recommend(easy)).toEqual([])
  expect(whyNone(easy)).toBe('guideNone')
  expect(picked({ ...easy, finish: 'paint' })).toEqual(['mdf', 'eucalyptus'])
  expect(picked({ ...easy, weight: 'some' })).toEqual(['eucalyptus'])
  // A sign outside, a model outside and a box for heavy things: none of ours.
  for (const finish of ['clear', 'paint', 'any'] as const) expect(picked({ ...easy, make: 'sign', place: 'outside', finish })).toEqual([])
  expect(picked({ ...easy, make: 'model', place: 'outside', finish: 'paint' })).toEqual([])
  expect(picked({ ...easy, make: 'box', weight: 'some' })).toEqual([])
})

test('every question and answer has its text, and the search word finds the material in Explore', () => {
  for (const { ask, options } of QUESTIONS) for (const key of [ask, ...options.map(([, text]) => text)]) expect(TEXTS[key]).toHaveLength(2)
  for (const { id, name } of MATERIALS) {
    expect(allOffers([]).some((offer) => offer.material === id), id).toBe(true)
    for (const english of [false, true]) {
      const word = searchWord(id, english)
      expect(word).not.toContain('mm')
      expect(plain(name[english ? 1 : 0])).toContain(plain(word))
    }
  }
})

test('N1: the materials admitted for a use are all that pass the same rules, and the recommended ones are the first two', () => {
  for (const answers of ALL) {
    const all = admitted(answers)
    expect(new Set(all).size).toBe(all.length)
    expect(all.slice(0, 2), JSON.stringify(answers)).toEqual(picked(answers))
    for (const material of all) expect(ids).toContain(material)
    if (answers.weight === 'lots') expect(all).toEqual([])
    if (answers.place === 'outside') expect(all.every((one) => one === 'ceramic')).toBe(true)
    if (answers.finish === 'clear') expect(all.every((one) => one === 'acrylic')).toBe(true)
  }
  expect(admitted({ make: 'base', place: 'inside', weight: 'light', finish: 'any' })).toEqual(['eucalyptus', 'marble', 'ceramic', 'mdf', 'acrylic'])
})
