import type { TextKey } from '../i18n/texts'
import { USES } from './ideas'
import { MATERIALS } from './offers'

type Both = [string, string]

/** What somebody who does not know which material to buy tells us. */
export interface Answers {
  make: 'model' | 'box' | 'sign' | 'base' | 'other'
  place: 'inside' | 'outside'
  weight: 'light' | 'some' | 'lots'
  finish: 'clear' | 'paint' | 'any'
}
type Question = { [K in keyof Answers]: { id: K; ask: TextKey; options: readonly (readonly [Answers[K], TextKey])[] } }[keyof Answers]
/** The questions in the order they are asked, each with its answers. */
export const QUESTIONS: readonly Question[] = [
  { id: 'make', ask: 'guideMake', options: [['model', 'guideModel'], ['box', 'guideBox'], ['sign', 'guideSign'], ['base', 'guideBase'], ['other', 'guideOther']] },
  { id: 'place', ask: 'guidePlace', options: [['inside', 'guideInside'], ['outside', 'guideOutside']] },
  { id: 'weight', ask: 'guideWeight', options: [['light', 'guideLight'], ['some', 'guideSome'], ['lots', 'guideLots']] },
  { id: 'finish', ask: 'guideFinish', options: [['clear', 'guideClear'], ['paint', 'guidePaint'], ['any', 'guideAny']] },
]

/** The answers somebody gave, kept while the tab is open, so the guide and the budget ask only once. */
const KEPT = 'nestra-guide'
export function keptAnswers(): Partial<Answers> {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEPT) ?? '{}') as Record<string, unknown>
    // Only what the questions themselves offer is taken.
    return Object.fromEntries(QUESTIONS.flatMap(({ id, options }) => (options.some(([value]) => value === saved[id]) ? [[id, saved[id]]] : [])))
  } catch { return {} }
}
export function keepAnswers(answers: Partial<Answers>) {
  try { sessionStorage.setItem(KEPT, JSON.stringify(answers)) } catch { /* then each screen asks again */ }
}

/** A sentence the page already says about a material (USES in ideas.ts): what it is for, or the first or second one about how it behaves. Nothing here is new. */
type Fact = 'good' | 0 | 1
const say = (material: string, fact: Fact): Both => {
  const { good, care } = USES[material]!
  return fact === 'good' ? good : (care.map((text) => text.match(/[^.]+\./g)![fact]!.trim()) as Both)
}

type Need = 'clear' | 'weight' | 'water' | 'paint'
const ASKED: Record<Need, (answers: Answers) => boolean> = {
  clear: ({ finish }) => finish === 'clear',
  weight: ({ weight }) => weight === 'some',
  water: ({ place }) => place === 'outside',
  paint: ({ finish }) => finish === 'paint',
}
/**
 * What each material can take, and the sentence that says so. Without one, it is not for that.
 * Outside or with water only the tile has one: no sentence of ours says that wood or acrylic take the weather.
 */
const TAKES: Record<string, Partial<Record<Need, Fact>>> = {
  mdf: { paint: 0 },
  eucalyptus: { weight: 0, paint: 'good' },
  greyboard: {},
  acrylic: { clear: 0 },
  ceramic: { water: 0, weight: 'good' },
  marble: { weight: 0 },
}
/**
 * What each thing is made of, the best first, with the sentence to say when nothing else was asked.
 * Each pair has an idea of ours behind it (guide.test.ts). Tiles and marble are only for coasters and bases,
 * and paper is never an answer.
 * The boards for building, fiber cement, granite, glass, aluminium, PVC, fabric and leather are not in these lists, so the guide never names them. For "something else" a material needs a sentence of its own.
 */
const MADE_OF: Record<Answers['make'], [material: string, otherwise?: Fact][]> = {
  model: [['greyboard', 'good'], ['mdf', 0], ['acrylic', 0]],
  box: [['mdf', 'good'], ['greyboard', 'good'], ['acrylic', 0]],
  sign: [['acrylic', 'good'], ['eucalyptus', 'good'], ['mdf', 0]],
  base: [['eucalyptus', 'good'], ['marble', 'good'], ['ceramic', 'good'], ['mdf', 0], ['acrylic', 0]],
  other: [['mdf'], ['eucalyptus'], ['acrylic']],
}

export interface Pick { material: string; why: Both }
/** Every material of ours that is for that, the best first, each with why. */
function picks(answers: Answers): Pick[] {
  // Chairs and shelves are what Inspire refuses too.
  if (answers.weight === 'lots') return []
  const needs = (Object.keys(ASKED) as Need[]).filter((need) => ASKED[need](answers))
  return MADE_OF[answers.make].flatMap(([material, otherwise]): Pick[] => {
    const takes = TAKES[material]!
    if (!needs.every((need) => need in takes)) return []
    // The sentence about what they asked for says more than the list of what it is for.
    const fact = needs.map((need) => takes[need]!).find((one) => one !== 'good') ?? (needs.length ? 'good' : otherwise)
    return fact === undefined ? [] : [{ material, why: say(material, fact) }]
  })
}
/** One or two of our materials, each with why. None when nothing we have is for that. A guide: the shop has the last word. */
export const recommend = (answers: Answers): Pick[] => picks(answers).slice(0, 2)
/** All the materials the guide admits for that use, not only the first two. Anything else is not for it, whatever it costs. */
export const admitted = (answers: Answers): string[] => picks(answers).map(({ material }) => material)

/** What to say when there is nothing to recommend. */
export const whyNone = ({ weight }: Answers): TextKey => (weight === 'lots' ? 'wishWeight' : 'guideNone')

/** The word that finds a material in Explore: its name without the thickness. */
export const searchWord = (material: string, english: boolean) => MATERIALS.find((m) => m.id === material)!.name[english ? 1 : 0].split(' · ')[0]!
