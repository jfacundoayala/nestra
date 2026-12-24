import { expect, test } from 'vitest'
import { PURPOSES } from './ideas'
import { MATERIALS, PAPER } from './offers'
import { answer, clean } from './wish'

const BIG = { w: 600, h: 400 }
const ask = (question: string, size = BIG, material = 'mdf') => {
  const { proposals, best, note } = answer(material, size, false, { question })
  return note?.why ?? (best ? proposals[0]!.idea.slug : 'nothing')
}

test.each([
  ['una caja para regalar', 'box'], ['Cajitas para mis aros', 'box'], ['a jewelry box', 'box'],
  ['algo para guardar lápices en mi escritorio', 'organizer'], ['pencil holder', 'organizer'],
  ['base para la maqueta de Arquitectura', 'model-base'], ['architecture model base', 'model-base'],
  ['portarretratos', 'frame'], ['un marco de fotos para mi mamá', 'frame'], ['photo frame', 'frame'],
  ['soporte para el celu o el celular', 'phone-stand'], ['phone stand', 'phone-stand'],
  ['un relojito de pared', 'clock'], ['wall clock', 'clock'],
  ['llaveros para vender en la feria', 'tags'], ['souvenirs de cumpleaños', 'box'], ['earrings', 'tags'], ['adornos de Navidad', 'tags'],
  ['un rompecabezas para mi sobrino', 'tangram'], ['a puzzle for kids', 'tangram'], ['un juego para chicos', 'tangram'],
  ['posavasos', 'coasters'], ['un juego de posavasos', 'coasters'], ['coasters for the table', 'coasters'],
  ['cartel de precios para mi puesto', 'signs'], ['exhibidor para plantas', 'display'], ['a display stand for my candles', 'display'],
  ['un cuadro para mi pieza', 'panels'], ['algo para poner en la mesa', 'coasters'],
])('%s: %s', (question, slug) => {
  expect(ask(question)).toBe(slug)
})

test.each(['algo para mi escritorio', 'something for my desk', 'something for the office'])('a place has more than one idea: %s', (question) => {
  expect(answer('mdf', { w: 460, h: 304 }, false, { question }).best).toBe(3)
})

test.each([
  ['algo para la facultad', 'model-base'], ['something for school', 'model-base'], ['un regalo para mi novia', 'coasters'], ['a birthday present', 'coasters'],
  ['algo para vender', 'coasters'], ['algo lindo para la casa', 'coasters'],
])('without naming a thing, what it is for: %s', (question, slug) => {
  expect(ask(question)).toBe(slug)
})

test.each(['¿Qué puedo hacer con esto?', 'What can I make with this?', 'algo útil con este sobrante', '', '???'])('asking for nothing in particular is not a wrong question: %s', (question) => {
  const { proposals, best, note } = answer('mdf', BIG, false, { question })
  expect([note, best, proposals.length >= 3]).toEqual([undefined, 3, true])
})

test.each([
  ['una silla', 'weight'], ['una mesita', 'weight'], ['a shelf for books and tools', 'weight'], ['una repisa', 'weight'],
  ['una tabla de picar', 'food'], ['bandeja para el desayuno', 'food'], ['cutting board', 'food'],
  ['una lámpara', 'heat'], ['portavelas o velas', 'heat'], ['a candle holder', 'heat'],
  ['un sonajero para mi bebé', 'baby'], ['a toy for my baby', 'baby'],
  ['¿cuánto cuesta?', 'price'], ['how much does it cost', 'price'],
  ['una nave espacial', 'unknown'], ['asdfgh', 'unknown'],
])('what we do not have or do not advise is said: %s: %s', (question, why) => {
  expect(ask(question)).toBe(why)
})

test('what does not fit says which size it needs, and what can be made instead', () => {
  const { note, proposals, best } = answer('mdf', { w: 150, h: 100 }, false, { question: 'una caja' })
  expect(note).toMatchObject({ why: 'small', idea: { slug: 'box' } })
  expect((note as { size: { w: number } }).size.w).toBeGreaterThan(150)
  expect(best).toBe(0)
  expect(proposals.length).toBeGreaterThanOrEqual(3)
  expect(ask('una caja', BIG, 'eucalyptus')).toBe('material')
  expect(ask('sujetalibros', BIG, 'eucalyptus')).toBe('bookends')
  expect(ask('sujetalibros')).toBe('material')
  expect(answer('mdf', BIG, true, { question: 'una caja' }).note).toMatchObject({ why: 'cuts' })
  expect(answer('mdf', BIG, false, { question: 'una caja sin cortar' }).note).toMatchObject({ why: 'cuts' })
  expect(answer('mdf', { w: 60, h: 60 }, false, { purpose: 'play' }).note).toMatchObject({ why: 'small', idea: { slug: 'tangram' } })
})

test.each([
  ['caja para cartas e invitaciones', 'box'], ['un organizador para mis cuadernos y apuntes', 'organizer'], ['algo para mis cuadernos', 'organizer'],
  ['something for my notebooks', 'organizer'], ['un cuaderno', 'material'], ['a notebook', 'material'], ['un molde para galletas', 'food'],
])('on a board, what paper can be does not get in the way: %s: %s', (question, why) => {
  expect(ask(question)).toBe(why)
})

test.each([
  ['un sobre', 'envelopes'], ['un sobre para un regalo', 'envelopes'], ['a letter', 'envelopes'], ['una caja para cartas', 'folded-box'], ['plantilla para una maqueta de edificio', 'templates'],
  ['un molde para galletas', 'food'], ['cookie stencil', 'food'], ['posavasos', 'material'], ['a tangram', 'material'],
])('on paper: %s: %s', (question, why) => {
  expect(ask(question, { w: 210, h: 297 }, PAPER)).toBe(why)
})

test('whatever is asked for, of any material, has an answer', () => {
  const said = ['posavasos', 'maqueta', 'cartel', 'tangram', 'cuadro', 'una caja', 'un reloj', 'sujetalibros', 'un cuaderno', 'un sobre', 'guirnalda', 'plantilla', 'una silla', 'xyzw', '']
  for (const material of [...MATERIALS.map((m) => m.id), PAPER])
    for (const size of [{ w: 20, h: 20 }, { w: 60, h: 40 }, { w: 210, h: 297 }, { w: 5000, h: 10 }])
      for (const noCuts of [false, true])
        for (const question of said) {
          const { proposals, note } = answer(material, size, noCuts, { question })
          expect(proposals.length > 0 || !!note, `${material} ${size.w} ${question}`).toBe(true)
          if (note?.why === 'material') expect(note.materials.length).toBeGreaterThan(0)
          if (note?.why === 'small') expect(note.size.w).toBeGreaterThan(0)
        }
})

test('a purpose puts its ideas first', () => {
  for (const purpose of ['study', 'gift', 'home', 'sell', 'play'] as const) {
    const { best, note } = answer('mdf', BIG, false, { purpose })
    expect([note, best > 0]).toEqual([undefined, true])
  }
  expect(answer('mdf', BIG, false, { purpose: 'sell', question: 'algo fácil' }).proposals[0]!.pieces.length).toBeLessThanOrEqual(1)
})

test('I4: e-mails, links and long numbers do not leave the page', () => {
  expect(clean('una caja, soy ana@mail.com, +54 9 362 412-3456 y www.ana.com')).toBe('una caja, soy y')
  expect(clean('<b>caja</b> de 20 × 10 cm "ya"')).toBe('b caja /b de 20 × 10 cm ya')
  expect(clean('x'.repeat(500))).toHaveLength(120)
})

test('every purpose has an answer for every material', () => {
  for (const { id } of MATERIALS)
    for (const purpose of PURPOSES)
      for (const size of [BIG, { w: 300, h: 300 }, { w: 60, h: 40 }]) {
        const { best, note } = answer(id, size, false, { purpose })
        expect(best > 0 || !!note, `${id} ${purpose}`).toBe(true)
      }
  expect(answer('marble', BIG, false, { purpose: 'play' }).note).toMatchObject({ why: 'material' })
})
