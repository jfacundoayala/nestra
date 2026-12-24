import type { Size } from '../layout/pack'
import { MATERIALS } from './offers'
import { fitIn, forMaterial, needs, suits, suitsAlike, WRITTEN, type Idea, type Proposal, type Purpose } from './ideas'

type Unsafe = 'weight' | 'food' | 'heat' | 'baby'
/** What the person wants to make. Both are optional. */
export interface Wish { purpose?: Purpose; question?: string }
/** Why they do not get what they asked for. */
export type Note =
  | { why: 'small'; idea: Idea; size: Size }
  | { why: 'material'; idea: Idea; materials: string[] }
  | { why: 'cuts'; idea: Idea }
  | { why: Unsafe | 'price' | 'unknown' }
/** The first `best` proposals answer what they asked for. */
export interface Answer { proposals: Proposal[]; best: number; note?: Note }

export const LONGEST = 120
/** A question without what could say who the person is: e-mails, links and long numbers (rule I4). */
export const clean = (question: string) =>
  question.replace(/\S+@\S+|\b(?:https?:|www\.)\S+|\+?\d[\d\s().-]{5,}\d/gi, ' ').replace(/[^\p{L}\p{N}\s.,;:¿?¡!'%×/-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, LONGEST)

/** Without capitals or accents, so "carton" finds "Cartón". */
export const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
/** Each word, and what it was before "-ito": "cajitas" is also "caja". */
const wordsOf = (text: string) => (plain(text).match(/[a-z0-9]+/g) ?? []).flatMap((word) => {
  const root = word.replace(/c?it[oa]s?$/, '')
  return root === word || root.length < 3 ? [word] : [word, root, `${root}a`, `${root}o`]
})
/** A word counts when it starts as one of the list, and the short ones only whole. */
const hits = (words: string[], list: string) => list.split(' ').filter((start) => words.some((word) => (start.length < 4 ? word === start || word === `${start}s` : word.startsWith(start)))).length
const has = (words: string[], list: string) => hits(words, list) > 0

const FOR: Record<Purpose, string> = {
  study: 'facultad facu escuela colegio universidad estudi clase tarea entrega college university school student homework',
  gift: 'regal cumple aniversario navidad mama papa novi amig abuel madre padre boda casamiento gift present birthday wedding christmas mother father mom dad friend',
  home: 'casa hogar cocina living dormitorio cuarto pared mesa home house kitchen room bedroom wall table',
  sell: 'vend negocio local tienda feria puesto cliente emprend marca sell shop store business stall market customer',
  play: 'jugar juego jugue nene nena nino nina hijo hija sobrin play game toy kid child',
}
/** What we do not propose, and why. Only for what none of our ideas is. */
const NOT_SAFE: [Unsafe, string][] = [
  ['baby', 'bebe cuna sonajero chupete baby crib rattle'],
  ['food', 'picar plato bandeja vaso cubierto cuchar tenedor comida cortante galleta cutting plate tray spoon fork food cookie'],
  ['heat', 'lampara vela velador fuego parrilla horno estufa cenicero lamp candle fire oven grill ashtray'],
  ['weight', 'silla sillon banco banqueta mesa escalera repisa estante cama hamaca columpio perchero mueble chair stool bench table ladder shelf shelves bed swing furniture'],
]
const PRICE = 'precio cuesta cuanto price cost'
const EASY = 'facil rapido simple sencill easy quick fast'
const WHOLE = /sin (hacer )?cort|no (puedo|quiero|se) cort|(no|without) cut/

/**
 * Ideas for this material, what was asked for first. One that needs cuts only
 * appears if its parts really fit (rule I1), and what cannot be made is said.
 */
export function answer(material: string, sheet: Size, noCuts: boolean, { purpose, question = '' }: Wish = {}, first: Idea[] = []): Answer {
  // "Un sobre" is an envelope; "sobre la mesa" is only where it goes.
  const said = plain(question).replace(/\b(un|el|mi|cada) sobre\b/g, '$1 sobres')
  const words = wordsOf(said)
  // "Something for the table" is not a table.
  const things = wordsOf(said.replace(/\b(para|en|sobre|for|on|in)\s+((el|la|los|las|mi|mis|un|una|the|my|a)\s+)?\w+/g, ' '))
  const whole = noCuts || WHOLE.test(said)
  // "Phone stand" is closer to the stand for the phone than to any other stand.
  const closest = (ideas: typeof WRITTEN) => {
    const most = Math.max(...ideas.map((idea) => hits(words, idea.words)))
    return most ? ideas.filter((idea) => hits(words, idea.words) === most) : []
  }
  // Paper, tiles and boards have different ideas. First, what this material can be: on a board, a box for letters is a box.
  const alike = WRITTEN.filter((idea) => suitsAlike(idea, material))
  const keeps = alike.filter(({ holds = '' }) => has(words, holds) && !has(things, holds))
  const wanted = [closest(alike), keeps, closest(WRITTEN)].find((ideas) => ideas.length) ?? []
  // "A house for my cat" is not something for the house.
  const aHouse = /\b(una|a) (\w+ )?(casa|casita|house)\b/.test(said)
  const purposes = (Object.keys(FOR) as Purpose[]).filter((one) => one === purpose || (has(words, FOR[one]) && !(one === 'home' && aHouse)))
  // In "a box for letters", the box goes before the letters.
  const score = (idea: (typeof WRITTEN)[number]) => (wanted.includes(idea) ? (has(things, idea.words) ? 2.5 : 2) : 0) + (idea.purposes.some((one) => purposes.includes(one)) ? 1 : 0)
  const fitting = WRITTEN.filter((idea) => suits(idea, material))
    .map((idea) => ({ points: score(idea), found: fitIn(forMaterial(idea, material), sheet, whole) }))
    .filter((one): one is { points: number; found: Proposal } => !!one.found)
  const parts = ({ pieces }: Proposal) => pieces.reduce((sum, piece) => sum + piece.count, 0)
  fitting.sort((a, b) => b.points - a.points || (has(words, EASY) ? parts(a.found) - parts(b.found) : 0))
  const ofAi = first.flatMap((idea) => fitIn(idea, sheet, whole) ?? [])
  const least = wanted.length ? 2 : purposes.length ? 1 : 0
  const best = least ? ofAi.length + fitting.filter((one) => one.points >= least).length : 3
  return { proposals: [...ofAi, ...fitting.map((one) => one.found)], best, note: ofAi.length ? undefined : noteFor() }

  function noteFor(): Note | undefined {
    const named = WRITTEN.some((idea) => has(things, idea.words))
    const unsafe = NOT_SAFE.find(([why, list]) => (why === 'weight' || why === 'heat' ? !named && has(things, list) : wanted.every(({ slug }) => slug === 'templates') && has(words, list)))
    if (unsafe) return { why: unsafe[0] }
    if (!fitting.length && !wanted.length) return whyNot(WRITTEN.find((idea) => suits(idea, material) && !idea.versions(0).length)!)
    if (wanted.length) return best ? undefined : whyNot(wanted.find((idea) => suits(idea, material)) ?? wanted[0]!)
    if (has(words, PRICE)) return { why: 'price' }
    if (purposes.length) return best ? undefined : whyNot(WRITTEN.find((idea) => score(idea) && suits(idea, material)) ?? WRITTEN.find((idea) => score(idea))!)
    if (words.some((word) => word.length > 3 && !COMMON.test(word)) && !has(words, EASY) && !whole) return { why: 'unknown' }
  }

  function whyNot(written: (typeof WRITTEN)[number]): Note {
    const idea = forMaterial(written, material)
    if (!suits(written, material)) return { why: 'material', idea, materials: written.only ?? MATERIALS.map((m) => m.id).filter((id) => suits(written, id)) }
    return whole && (idea.versions.length || idea.cuts) ? { why: 'cuts', idea } : { why: 'small', idea, size: needs(idea)! }
  }
}
/** Words that ask for nothing in particular: "¿qué puedo hacer con esto?" */
const COMMON = /^(que|puedo|puede|podria|quiero|quisiera|hacer|hago|crear|armar|algo|alguna?|cosas?|ideas?|para|esto|este|esta|material|sobra|sobrante|pieza|chic[oa]|grande|lindo|linda|util|what|make|made|could|would|want|with|this|that|some|something|anything|thing|things|have|like|please|small|nice|useful|leftover|offcut|piece)$/

/** True when it is better not to ask the AI either. */
export const notSafe = (note?: Note) => NOT_SAFE.some(([why]) => why === note?.why)
