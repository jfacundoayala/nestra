import { expect, test } from 'vitest'
import { CARE, FAMILIES, SMALL } from './care'
import { cutByShop, examples, noLaser, TOOLS } from './ideas'
import { MATERIALS } from './offers'

const ids: string[] = MATERIALS.map(({ id }) => id)
const told = (id: string, n: 0 | 1) => [TOOLS[id]!, CARE[id]!.like, ...CARE[id]!.safe, CARE[id]!.keep].map((text) => text[n]).join(' ')

test('A23: every material is in one family and has its card, and nothing else does', () => {
  expect(FAMILIES.flatMap(({ of }) => of).sort()).toEqual([...ids].sort())
  expect(Object.keys(CARE).sort()).toEqual([...ids].sort())
  for (const id of ids) expect(CARE[id]!.safe.length, id).toBeGreaterThan(0)
})

test('A23: safety comes with each material', () => {
  for (const id of ids) {
    const [spanish, english] = [told(id, 0), told(id, 1)]
    // Whoever cuts wood or stone hears of the dust. A drill never goes with gloves.
    if (['mdf', 'eucalyptus', 'plywood', 'melamine', 'osb'].includes(id)) {
      expect(spanish, id).toMatch(/mascarilla/)
      expect(english, id).toMatch(/mask/)
      expect(spanish, id).toMatch(/No uses guantes con el taladro/)
      expect(english, id).toMatch(/Do not wear gloves with a drill/)
    }
    // Whoever saws or drills has the piece held by a clamp and not by a hand.
    if (['mdf', 'eucalyptus', 'plywood', 'melamine', 'osb', 'acrylic'].includes(id)) expect([spanish, english], id).toEqual([expect.stringContaining('con una prensa'), expect.stringContaining('Clamp the piece')])
    if (['marble', 'granite', 'ceramic', 'fibercement'].includes(id)) {
      expect(spanish, id).toMatch(/daña los pulmones/)
      expect(english, id).toMatch(/harms the lungs/)
    }
    // A laser is only named with its extractor, or to say no.
    if (/láser/i.test(spanish)) expect(spanish, id).toMatch(noLaser(id) ? /Nunca lo cortes con láser/ : /extractor/)
    if (/laser/i.test(english)) expect(english, id).toMatch(noLaser(id) ? /Never cut it with a laser/ : /extractor/)
    if (cutByShop(id)) expect(spanish, id).toMatch(/(taller|vidriería)/)
  }
  expect(told('pvc', 0)).toMatch(/Tampoco lo calientes/)
  expect(told('glass', 0)).toMatch(/No lo cortes en casa.+guantes/)
  expect(told('aluminium', 1)).toMatch(/Wear gloves.+gloves off to use a drill/)
})

test('A23: a small leftover of any material is still good for something of ours', () => {
  for (const id of ids) expect(examples(id, SMALL, 3).length, id).toBeGreaterThan(0)
})
