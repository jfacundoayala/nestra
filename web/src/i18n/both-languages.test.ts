import { expect, test } from 'vitest'
import { CARE, FAMILIES } from '../data/care'
import { forMaterial, suits, TOOLS, USES, WRITTEN } from '../data/ideas'
import { MATERIALS } from '../data/offers'
import { SHOPS } from '../data/shops'
import { TELL } from '../data/tell'
import { WORDS } from '../data/words'
import { TEXTS } from './texts'

type Told = [where: string, spanish: string, english: string]
const told: Told[] = [
  ...Object.entries(TEXTS).map(([key, [spanish, english]]): Told => [key, spanish, english]),
  ...WORDS.flatMap(({ title, words }) => [title, ...words.flatMap(({ word, means }) => [word, means])]).map(([spanish, english]): Told => ['word', spanish, english]),
  ...MATERIALS.map(({ id, name: [spanish, english] }): Told => [id, spanish, english]),
  ...SHOPS.map(({ id, sells: [spanish, english] }): Told => [id, spanish, english]),
  ...Object.entries(TOOLS).map(([id, [spanish, english]]): Told => [`tools ${id}`, spanish, english]),
  ...Object.entries(USES).flatMap(([id, { good, care }]) => [good, care].map(([spanish, english]): Told => [`uses ${id}`, spanish, english])),
  ...FAMILIES.map(({ name: [spanish, english] }): Told => ['family', spanish, english]),
  ...Object.entries(CARE).flatMap(([id, { like, safe, keep }]) => [like, ...safe, keep].map(([spanish, english]): Told => [`care ${id}`, spanish, english])),
  ...Object.entries(TELL).flatMap(([id, { face, edge, other }]) => [face, edge, other].map(([spanish, english]): Told => [`tell ${id}`, spanish, english])),
  ...WRITTEN.flatMap(({ slug, title, how, steps, own }) => [title, how, ...[steps, ...Object.values(own ?? {})].flatMap((one) => one[0].map((step, i) => [step, one[1][i] ?? '']))].map(([spanish, english]): Told => [slug, spanish!, english!])),
]
/** Words that only one of the two languages has. */
const SPANISH = /[áéíóúñ¿¡]|\b(el|los|las|una|con|para|que|del|cortá|placa)\b/i
const ENGLISH = /\b(the|and|with|your|for|of|cut|sheet)\b/i
/** Without the names that are the same in both languages and without the figures to fill in. */
const named = (text: string) => text.replace(/\bCut\b|Lucía|VÉRTICE|Olavarría|\{\w+\}/g, '')
/** It names the other language on purpose. */
const IN_THE_OTHER = ['otherLanguage', 'otherLanguageLabel']

test('every material has its uses, its tools and its example in both languages', () => {
  for (const id of MATERIALS.map((one) => one.id)) {
    expect(TOOLS[id], id).toHaveLength(2)
    expect(USES[id], id).toBeDefined()
    expect(WRITTEN.some(({ only }) => only.includes(id)), id).toBe(true)
  }
})

test('every idea has the same steps in both languages', () => {
  for (const { slug, steps, own } of WRITTEN) for (const [spanish, english] of [steps, ...Object.values(own ?? {})]) expect(english.length, slug).toBe(spanish.length)
})

test('I9: the laser warning of PVC says the same in both languages: never, why and what to use', () => {
  const both = [
    [TEXTS.noLaserTitle, /^Nunca cortes PVC con láser$/, /^Never cut PVC with a laser$/],
    [TEXTS.noLaser, /gases tóxicos como cloro y cloruro de hidrógeno.+trincheta y regla de metal/, /toxic gases such as chlorine and hydrogen chloride.+craft knife and a metal ruler/],
    [TEXTS.noLaserShort, /trincheta y nunca con láser/, /craft knife and never with a laser/],
    [TEXTS.wishLaser, /Con láser no.+gases tóxicos.+trincheta y regla de metal/, /Not with a laser.+toxic gases.+craft knife and a metal ruler/],
    [TEXTS.wishHot, /^No lo calientes\..+PVC.+gases tóxicos\.$/, /^Do not heat it\..+PVC.+toxic gases\.$/],
    [TOOLS.pvc!, /^Nunca lo cortes con láser porque suelta gases tóxicos.+Trincheta/, /^Never cut it with a laser because it gives off toxic gases.+Craft knife/],
    [USES.pvc!.care, /Nunca lo cortes con láser porque suelta gases tóxicos/, /Never cut it with a laser because it gives off toxic gases/],
  ] as const
  for (const [[spanish, english], es, en] of both) {
    expect(spanish).toMatch(es)
    expect(english).toMatch(en)
  }
  // Nothing else about it offers a laser as a tool.
  for (const idea of WRITTEN.filter((one) => suits(one, 'pvc'))) expect(JSON.stringify(forMaterial(idea, 'pvc')), idea.slug).not.toMatch(/l[aá]ser/i)
})

test('I9: the warnings of faux leather, tarpaulin and leather say the same in both languages: never, why and what to use', () => {
  const both = [
    [TEXTS.noLaserCoatedTitle, /^Nunca la cortes con láser$/, /^Never cut it with a laser$/],
    [TEXTS.noLaserCoated, /PVC.+gases tóxicos.+tijera.+trincheta y regla de metal.+Tampoco la calientes/, /PVC.+toxic gases.+scissors.+craft knife and a metal ruler.+Do not heat it either/],
    [TEXTS.noLaserLeatherTitle, /^Nunca cortes este cuero con láser$/, /^Never cut this leather with a laser$/],
    [TEXTS.noLaserLeather, /cromo.+a simple vista no se nota.+trincheta y regla de metal/, /chromium.+cannot tell by looking.+craft knife and a metal ruler/],
    [TEXTS.wishLaserCoated, /^Con láser no\..+gases tóxicos.+tijera/, /^Not with a laser\..+toxic gases.+scissors/],
    [TEXTS.wishLaserLeather, /^Con láser no\..+gases tóxicos.+trincheta/, /^Not with a laser\..+toxic gases.+craft knife/],
    [TEXTS.wishHotCoated, /^No las calientes\..+gases tóxicos\.$/, /^Do not heat them\..+toxic gases\.$/],
  ] as const
  for (const [[spanish, english], es, en] of both) {
    expect(spanish).toMatch(es)
    expect(english).toMatch(en)
  }
})

test('what a person reads of the ideas and the materials follows the same rules as the rest', () => {
  for (const [where, ...texts] of told) for (const text of texts) expect(text, where).not.toMatch(/[;—]|\bhueco|\bgratis\b|\bfree\b|entrenad|\btrained\b|\baquí\b/i)
})

test('no text is missing in a language or left in the other one', () => {
  const wrong = told.filter(([where, spanish, english]) => !spanish.trim() || !english.trim()
    || (!IN_THE_OTHER.includes(where) && (SPANISH.test(named(english)) || ENGLISH.test(named(spanish)))))
  expect(wrong).toEqual([])
})
