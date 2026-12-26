import { expect, test } from 'vitest'
import { PURPOSES, USES } from './ideas'
import { MATERIALS } from './offers'
import { answer, clean, notSafe } from './wish'

const BIG = { w: 600, h: 400 }
const ask = (question: string, size = BIG, material = 'mdf') => {
  const { proposals, best, note } = answer(material, size, false, { question })
  return note?.why ?? (best ? proposals[0]!.idea.slug : 'nothing')
}

test.each([
  ['una caja para regalar', 'box'], ['Cajitas para mis aros', 'box'], ['a jewelry box', 'box'],
  ['algo para guardar lápices en mi escritorio', 'organizer'], ['algo para ordenar mis pinturas', 'organizer'], ['pencil holder', 'organizer'],
  ['base para la maqueta de Arquitectura', 'model-base'], ['architecture model base', 'model-base'],
  ['portarretratos', 'frame'], ['un marco de fotos para mi mamá', 'frame'], ['photo frame', 'frame'],
  ['soporte para el celu o el celular', 'phone-stand'], ['phone stand', 'phone-stand'],
  ['un relojito de pared', 'clock'], ['wall clock', 'clock'],
  ['llaveros para vender en la feria', 'tags'], ['souvenirs de cumpleaños', 'box'], ['earrings', 'tags'], ['adornos de Navidad', 'tags'],
  ['un rompecabezas para mi sobrino', 'tangram'], ['a puzzle for kids', 'tangram'], ['un juego para chicos', 'tangram'],
  ['posavasos', 'coasters'], ['un juego de posavasos', 'coasters'], ['coasters for the table', 'coasters'],
  ['cartel de precios para mi puesto', 'signs'], ['exhibidor para plantas', 'display'], ['a display stand for my candles', 'display'],
  ['un cuadro para mi pieza', 'panels'], ['algo para poner en la mesa', 'coasters'], ['algo para cuidar la mesa', 'coasters'],
])('%s: %s', (question, slug) => {
  expect(ask(question)).toBe(slug)
})

test.each([
  ['a shelf for my bags and chargers', 'weight'], ['una silla y un bolso', 'weight'], ['a stool cushion', 'weight'], ['cargador y lámpara', 'heat'],
])('what is only made of fabric does not hide a danger in wood: %s', (question, why) => {
  expect(ask(question)).toBe(why)
})

test.each(['babero', 'a bib', 'a bib for my son'])('a bib is for a baby: %s', (question) => {
  expect(ask(question, BIG, 'denim')).toBe('baby')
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

test.each(['¿Qué puedo hacer con esto?', 'What can I make with this?', 'algo útil con este sobrante', 'algo lindo', 'something pretty', 'no sé qué hacer', 'I don’t know what to make', '', '???'])('asking for nothing in particular is not a wrong question: %s', (question) => {
  const { proposals, best, note } = answer('mdf', BIG, false, { question })
  expect([note, best, proposals.length >= 3]).toEqual([undefined, 3, true])
})

test('without a wish, what comes first is what the text of the material says it is good for', () => {
  for (const { id } of MATERIALS) {
    const { proposals, best } = answer(id, { w: 1200, h: 900 }, false)
    expect([best, proposals.slice(0, 3).map(({ idea }) => idea.slug)], id).toEqual([3, USES[id]!.first.slice(0, 3)])
  }
})

test('a question about how it is worked is answered with our checked tools and not by the AI', () => {
  const { note, proposals } = answer('granite', BIG, false, { question: 'can I drill it?' })
  expect([note, notSafe(note), proposals.length >= 3]).toEqual([{ why: 'tools' }, true, true])
  // Naming a thing is asking for the thing, with its steps.
  expect(ask('how do I cut a clock')).toBe('clock')
})

test.each([['¿Qué puedo hacer con este vidrio?', 'glass'], ['What can I make with this glass?', 'glass'], ['algo con este mármol', 'marble'], ['algo de madera', 'mdf'],
  ['algo con esta chapa', 'aluminium'], ['¿Qué puedo hacer con esta chapa de aluminio?', 'aluminium'], ['something with this aluminum', 'aluminium'], ['this aluminium sheet', 'aluminium'], ['a piece of metal', 'aluminium'],
  ['algo con PVC espumado', 'pvc'], ['algo con foamex', 'pvc'], ['what can I make with this foam board', 'pvc'], ['this Sintra', 'pvc'], ['algo de plástico', 'pvc'], ['foamed PVC', 'pvc']])('naming the material asks for nothing in particular: %s', (question, material) => {
  const { best, note } = answer(material, BIG, false, { question })
  expect([note, best]).toEqual([undefined, 3])
})

test.each([
  ['una silla', 'weight'], ['una mesita', 'weight'], ['a shelf for books and tools', 'weight'], ['una repisa', 'weight'],
  ['una tabla de picar', 'food'], ['bandeja para el desayuno', 'food'], ['cutting board', 'food'],
  ['una lámpara', 'heat'], ['portavelas o velas', 'heat'], ['a candle holder', 'heat'],
  ['un sonajero para mi bebé', 'baby'], ['a toy for my baby', 'baby'],
  ['¿cuánto cuesta?', 'price'], ['how much does it cost', 'price'],
  ['¿cómo lo corto?', 'tools'], ['how do I cut it?', 'tools'], ['¿con qué lo pego?', 'tools'], ['can I paint it?', 'tools'], ['¿lo puedo pintar?', 'tools'], ['¿cómo se pinta?', 'tools'], ['a box, can I paint it red?', 'box'], ['what tools do I need', 'tools'],
  ['una luz para mi escritorio', 'heat'], ['a light for my desk', 'heat'], ['una casita para el perro', 'unknown'], ['a room divider', 'unknown'], ['algo para mi gato', 'unknown'],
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
  ['something for my notebooks', 'organizer'], ['un cuaderno', 'unknown'], ['a notebook', 'unknown'], ['un molde para galletas', 'food'],
])('on a board, what paper can be does not get in the way: %s: %s', (question, why) => {
  expect(ask(question)).toBe(why)
})

test.each([
  ['un elevador para la notebook', 'plywood', 'riser'], ['a laptop riser', 'melamine', 'riser'], ['algo para mi notebook', 'osb', 'riser'],
  ['una caja para mis macetas', 'plywood', 'planter'], ['a planter', 'osb', 'planter'], ['sujetalibros', 'plywood', 'bookends'], ['una caja', 'plywood', 'material'],
  ['una silla', 'plywood', 'weight'], ['un estante', 'melamine', 'weight'],
  ['una pizarra', 'glass', 'memo-board'], ['un portarretrato', 'glass', 'glass-frame'], ['algo para proteger la mesita', 'glass', 'glass-top'], ['posavasos', 'glass', 'glass-coasters'], ['una mesa', 'glass', 'weight'],
  ['posavasos', 'granite', 'stone-coasters'], ['posavasos', 'fibercement', 'material'], ['house number', 'fibercement', 'house-number'],
  // "Glass" and "to protect" say what it is made of and what it is for, and none of them makes the thing safe.
  ['una mesa de vidrio', 'glass', 'weight'], ['un estante de vidrio', 'glass', 'weight'], ['una tabla de picar de vidrio', 'glass', 'food'], ['a glass cutting board', 'glass', 'food'],
  ['un protector de cuna', 'glass', 'baby'], ['something to protect my baby', 'glass', 'baby'], ['something to protect the table', 'glass', 'glass-top'],
  ['algo para proteger la mesa', 'mdf', 'coasters'], ['something to protect the table', 'mdf', 'coasters'], ['algo para proteger la mesa', 'marble', 'stone-coasters'],
  ['una tabla para cortar', 'glass', 'food'], ['una tabla de vidrio para cortar', 'glass', 'food'], ['tablita para cortar pan', 'mdf', 'food'], ['tabla de cortar', 'plywood', 'food'], ['bread board', 'plywood', 'food'], ['a chopping board', 'glass', 'food'],
  ['una tabla sin cortar', 'mdf', 'relief'], ['una caja con una tabla para cortar', 'mdf', 'food'],
  ['una mesa de vidrio', 'mdf', 'weight'], ['una tabla de picar', 'plywood', 'food'], ['something to protect my baby', 'mdf', 'baby'],
  ['un cajón para el bebé', 'plywood', 'baby'], ['a laptop table', 'plywood', 'weight'],
  // Aluminium and PVC: what they are for, and the refusals still work when the material is named.
  ['número para mi casa', 'aluminium', 'house-number'], ['a house number', 'aluminium', 'house-number'], ['un cartel de chapa', 'aluminium', 'painted-sign'], ['an aluminum sign', 'aluminium', 'painted-sign'], ['llaveros', 'aluminium', 'tags'], ['una chapita para mi perro', 'aluminium', 'tags'], ['una caja de aluminio', 'aluminium', 'material'],
  ['una maqueta', 'pvc', 'model-base'], ['a foam board model', 'pvc', 'model-base'], ['carteles de PVC', 'pvc', 'signs'], ['a sintra sign', 'pvc', 'signs'], ['una caja de foamex', 'pvc', 'box'], ['portarretratos', 'pvc', 'frame'], ['posavasos', 'pvc', 'material'],
  ['una mesa de aluminio', 'aluminium', 'weight'], ['an aluminum shelf', 'aluminium', 'weight'], ['una bandeja de aluminio', 'aluminium', 'food'], ['an aluminum tray', 'aluminium', 'food'], ['un sonajero de chapa', 'aluminium', 'baby'], ['un cenicero de aluminio', 'aluminium', 'heat'],
  ['un estante de PVC', 'pvc', 'weight'], ['a foam board chair', 'pvc', 'weight'], ['una tabla de picar de PVC', 'pvc', 'food'], ['a PVC plate', 'pvc', 'food'], ['una cuna de foamex', 'pvc', 'baby'], ['a sintra crib', 'pvc', 'baby'], ['una lámpara de PVC', 'pvc', 'heat'],
  // A laser and PVC never go together, not even when another material is chosen. On MDF it is a tool like any other.
  ['¿lo puedo cortar con láser?', 'pvc', 'laser'], ['carteles cortados con láser', 'pvc', 'laser'], ['laser cut signs', 'pvc', 'laser'], ['cortar PVC con láser', 'mdf', 'laser'], ['laser cut sintra', 'acrylic', 'laser'], ['una caja cortada con láser', 'mdf', 'box'],
  ['laser cutting', 'pvc', 'laser'], ['cutting it with a laser', 'pvc', 'laser'], ['is laser cutting ok?', 'pvc', 'laser'], ['laser cutting PVC', 'mdf', 'laser'], ['laser cutting a box', 'mdf', 'box'],
  // As people write it, and by the other names of the board.
  ['can I use a CO2 lazer', 'pvc', 'laser'], ['corte lasser', 'pvc', 'laser'], ['use my Glowforge', 'pvc', 'laser'], ['laser cut foam board', 'mdf', 'laser'], ['laser cut foamboard', 'mdf', 'laser'], ['cartel de foam board con láser', 'mdf', 'laser'],
  // Nor PVC and heat. Another material is not told off for it.
  ['¿lo puedo doblar con calor?', 'pvc', 'hot'], ['con una pistola de calor', 'pvc', 'hot'], ['cortarlo con hilo caliente', 'pvc', 'hot'], ['can I bend it with a heat gun?', 'pvc', 'hot'], ['a hot wire', 'pvc', 'hot'], ['doblar PVC con calor', 'mdf', 'hot'], ['bend it with heat', 'eucalyptus', 'unknown'],
  // The words of the new ideas do not take anything from the boards we had.
  ['a notebook', 'mdf', 'unknown'], ['exhibidor para plantas', 'eucalyptus', 'display'], ['a photo frame', 'mdf', 'frame'],
  // What each of the new ones is called, and what is closest to them.
  ['un ta-te-ti', 'marble', 'tic-tac-toe'], ['ta te ti', 'fibercement', 'tic-tac-toe'], ['tic tac toe', 'ceramic', 'tic-tac-toe'], ['un juego de mesa', 'granite', 'tic-tac-toe'], ['un juego de mesa', 'mdf', 'tangram'], ['un tatetí', 'mdf', 'material'], ['¿Te sirve para una caja?', 'mdf', 'box'],
  ['una base para el jabón', 'ceramic', 'soap-base'], ['algo para el baño', 'glass', 'soap-base'], ['something next to the sink', 'marble', 'soap-base'], ['algo para mis cremas', 'granite', 'soap-base'], ['exhibidor para jabones', 'marble', 'show-base'], ['algo con este mármol crema', 'marble', 'unknown'],
  ['sujetalibros', 'marble', 'bookends'], ['bookends', 'granite', 'bookends'], ['sujetalibros', 'ceramic', 'material'],
  ['etiquetas para la huerta', 'aluminium', 'garden-labels'], ['garden labels', 'pvc', 'garden-labels'], ['algo para mi jardín', 'pvc', 'garden-labels'], ['algo para mi jardín', 'plywood', 'planter'], ['plant markers', 'mdf', 'material'], ['a plant pot', 'aluminium', 'material'], ['etiquetas', 'pvc', 'tags'],
  ['a terrarium', 'glass', 'terrarium'], ['algo para mis plantas', 'glass', 'terrarium'], ['a terrarium', 'acrylic', 'material'],
  ['un portallaves', 'osb', 'key-rack'], ['algo para colgar las llaves', 'melamine', 'key-rack'], ['a key holder', 'eucalyptus', 'key-rack'], ['llaveros', 'mdf', 'tags'], ['llaveros', 'plywood', 'material'], ['a key ring', 'mdf', 'tags'], ['a key chain', 'plywood', 'material'],
  ['un cajón', 'melamine', 'crate'], ['a toy box', 'melamine', 'crate'], ['una caja', 'melamine', 'crate'], ['a toy box', 'mdf', 'box'], ['un cajón', 'plywood', 'planter'], ['un cajón para mis plantas', 'osb', 'planter'],
  ['algo para la puerta', 'aluminium', 'door-plate'], ['protector para puerta', 'aluminium', 'door-plate'], ['a kick plate', 'aluminium', 'door-plate'], ['número para la puerta', 'aluminium', 'house-number'], ['un cartel para la puerta', 'aluminium', 'painted-sign'],
  ['una bolsa', 'mdf', 'material'],
  ['un cartel', 'fibercement', 'painted-sign'], ['un cuadro', 'fibercement', 'panels'], ['algo para proteger la mesa', 'granite', 'stone-coasters'],
])('%s, of %s: %s', (question, material, why) => {
  expect(ask(question, BIG, material)).toBe(why)
})

// The word for the thing does not make it safe: a box for cookies is one of our boxes.
test.each([
  ['una caja para guardar comida', 'pvc', 'food'], ['caja para galletas', 'pvc', 'food'], ['a lunch box', 'pvc', 'food'], ['a box for cookies', 'pvc', 'food'], ['a food box', 'mdf', 'food'], ['una vianda', 'aluminium', 'food'], ['exhibidor para tortas', 'mdf', 'food'], ['una caja con etiqueta para galletas', 'mdf', 'food'],
  ['una caja para el bebé', 'pvc', 'baby'], ['a baby frame', 'pvc', 'baby'], ['un dije para bebé', 'aluminium', 'baby'], ['chapita para el chupete', 'aluminium', 'baby'], ['a tag for the pacifier', 'aluminium', 'baby'], ['baby earrings', 'aluminium', 'baby'], ['toys for babies', 'mdf', 'baby'],
  // What goes near food without touching it, and what only sounds like it.
  ['un cartel para la cocina', 'aluminium', 'painted-sign'], ['cartel para mi puesto de comida', 'pvc', 'signs'], ['a sign for my food truck', 'pvc', 'signs'], ['etiquetas para frascos de galletas', 'pvc', 'tags'], ['labels for cookie jars', 'pvc', 'signs'], ['posavasos para mis vasos', 'mdf', 'coasters'],
  ['una caja plateada', 'pvc', 'box'], ['una caja color chocolate', 'mdf', 'box'], ['a chocolate brown box', 'mdf', 'box'], ['una caja para chocolates', 'mdf', 'food'], ['¿los bordes quedan cortantes?', 'aluminium', 'unknown'], ['una caja con pan de oro', 'mdf', 'box'], ['una fuente de agua', 'aluminium', 'unknown'],
  ['un portarretrato para la foto de mi bebé', 'pvc', 'frame'], ['a frame for a photo of my baby', 'pvc', 'frame'], ['souvenirs para un baby shower', 'aluminium', 'tags'],
  // A sheet of metal: what people ask of it, and its plates that are not dishes.
  ['a license plate', 'aluminium', 'painted-sign'], ['una chapa patente', 'aluminium', 'painted-sign'], ['identification plate', 'aluminium', 'painted-sign'], ['una chapa de identificación', 'aluminium', 'painted-sign'], ['a number plate', 'aluminium', 'house-number'], ['a door plate', 'aluminium', 'house-number'], ['a dinner plate', 'aluminium', 'food'],
  ['without cutting', 'aluminium', 'painted-sign'], ['sin cortar', 'aluminium', 'painted-sign'], ['without cutting', 'mdf', 'relief'], ['without cutting', 'pvc', 'cuts'],
  ['una asadera para el horno', 'aluminium', 'food'], ['una budinera', 'aluminium', 'food'], ['un molde para torta', 'aluminium', 'food'], ['una fuente', 'aluminium', 'food'], ['a baking pan', 'aluminium', 'food'], ['a baking sheet', 'aluminium', 'food'], ['a cake mold', 'aluminium', 'food'],
  ['protección para la cocina atrás de la hornalla', 'aluminium', 'heat'], ['un salpicadero para la cocina', 'aluminium', 'heat'], ['un panel para atrás del anafe', 'aluminium', 'heat'], ['a heat shield for my stove', 'aluminium', 'heat'], ['a backsplash for my kitchen', 'aluminium', 'heat'], ['a wall panel behind the stove', 'aluminium', 'heat'], ['un cartel para la parrilla', 'aluminium', 'painted-sign'],
  ['rampa para el auto', 'aluminium', 'weight'], ['un escalón para la puerta', 'aluminium', 'weight'], ['a ramp', 'aluminium', 'weight'], ['a step for the door', 'aluminium', 'weight'], ['escalones para exhibir', 'mdf', 'display'], ['a step by step box', 'mdf', 'box'],
  // The plants are where they go, and a label is what was asked for.
  ['etiquetas para mis plantas', 'pvc', 'garden-labels'], ['etiquetas para plantas', 'pvc', 'garden-labels'], ['plant labels', 'pvc', 'garden-labels'], ['algo para mis plantas', 'plywood', 'planter'],
  // Something of ours next to it, or its place in the house, does not make a shelf or a lamp safe.
  ['un perchero con portallaves', 'plywood', 'weight'], ['un perchero para llaves', 'eucalyptus', 'weight'], ['a shelf with key hooks', 'plywood', 'weight'], ['a key hook shelf', 'plywood', 'weight'], ['una mesa con cajones', 'melamine', 'weight'], ['a storage bench', 'melamine', 'weight'], ['un estante de jabones', 'marble', 'weight'],
  ['a bathroom shelf', 'glass', 'weight'], ['un estante para el baño', 'glass', 'weight'], ['a garden bench', 'plywood', 'weight'], ['una silla de jardín', 'pvc', 'weight'], ['a door ramp', 'aluminium', 'weight'], ['a terrarium table', 'glass', 'weight'],
  ['a bathroom candle holder', 'marble', 'heat'], ['un portavelas', 'marble', 'heat'], ['una lámpara con cajón', 'melamine', 'heat'], ['un terrario con lámpara', 'glass', 'heat'], ['a stove protector', 'aluminium', 'heat'], ['un protector de hornalla', 'aluminium', 'heat'],
  // Unlike what only has the name of one of them.
  ['un reloj de mesa', 'mdf', 'clock'], ['a table clock', 'mdf', 'clock'], ['a box under my bed', 'mdf', 'box'], ['un portarretrato al lado de la cama', 'mdf', 'frame'],
  // A bag, a crate and a glass box hold things, so a label on them does not make them safe for food.
  ['un cajón con cartel para verduras', 'melamine', 'food'], ['a crate with a label for bread', 'melamine', 'food'], ['un juguetero con etiqueta para galletas', 'melamine', 'food'], ['a terrarium with a sign for fruit', 'glass', 'food'], ['un vaso de vidrio', 'glass', 'food'],
])('what is refused and what is not: %s, of %s: %s', (question, material, why) => {
  expect(ask(question, BIG, material)).toBe(why)
})

// Questions as people write them. Each one had a wrong answer once.
test.each([
  // A slab to put the soap on is not for food, whatever it is called. With food on it, it is.
  ['bandeja para el baño', 'marble', 'soap-base'], ['a soap tray', 'marble', 'soap-base'], ['a bathroom tray', 'granite', 'soap-base'], ['a tray for my perfumes', 'glass', 'soap-base'], ['una base para el jabón', 'mdf', 'material'], ['a soap tray for cookies', 'marble', 'food'], ['a tray for food', 'marble', 'food'], ['a serving tray', 'granite', 'food'],
  ['posa vasos', 'marble', 'stone-coasters'], ['un portavasos', 'glass', 'glass-coasters'], ['bandeja para macetas', 'fibercement', 'plant-base'], ['a plant tray', 'granite', 'plant-base'], ['bandeja para anillos', 'marble', 'show-base'], ['a ring dish', 'ceramic', 'show-base'],
  // A name beside a plant goes in the soil. A sign for the garden and a tag for a jar are other things.
  ['herb markers', 'pvc', 'garden-labels'], ['plant stakes', 'aluminium', 'garden-labels'], ['etiquetas para macetas', 'aluminium', 'garden-labels'], ['carteles para la huerta', 'pvc', 'garden-labels'], ['marcadores para la huerta', 'pvc', 'garden-labels'], ['name tags for my seedlings', 'pvc', 'garden-labels'], ['etiquetas para mis plantas', 'marble', 'material'], ['un cartel para la huerta', 'aluminium', 'painted-sign'], ['etiquetas para frascos de hierbas', 'pvc', 'tags'],
  // Common glass can crack with a hot mug, and its box is not for animals.
  ['a glass coaster for hot coffee', 'glass', 'crack'], ['posavasos para el té', 'glass', 'crack'], ['coasters for my mugs', 'glass', 'crack'], ['a coaster for iced tea', 'glass', 'glass-coasters'], ['posavasos para vasos de agua fría', 'glass', 'glass-coasters'], ['¿Te sirve para posavasos?', 'glass', 'glass-coasters'], ['posavasos para tazas', 'marble', 'stone-coasters'],
  ['un terrario para mi tortuga', 'glass', 'unknown'], ['a terrarium for my lizard', 'glass', 'unknown'], ['a fish tank', 'glass', 'unknown'], ['un terrario para suculentas', 'glass', 'terrarium'],
  // A pot that comes from the stove, and what burns with a flame or without one.
  ['un apoya pava caliente', 'ceramic', 'heat'], ['un apoya ollas', 'granite', 'heat'], ['a trivet', 'marble', 'heat'], ['a coaster for a hot pan', 'granite', 'heat'], ['posavasos para la pava', 'marble', 'heat'], ['un candelabro', 'marble', 'heat'], ['portasahumerios', 'granite', 'heat'], ['an incense holder', 'ceramic', 'heat'], ['una chapa para atrás de la cocina', 'aluminium', 'heat'],
  // Keys are light. Coats, bags, books on the wall and people are not.
  ['un llavero de pared', 'eucalyptus', 'key-rack'], ['a keychain holder', 'plywood', 'key-rack'], ['un colgador de llaves', 'osb', 'key-rack'], ['una llave', 'osb', 'key-rack'], ['a keychain', 'aluminium', 'tags'], ['a coat rack', 'eucalyptus', 'weight'], ['hooks for bags', 'melamine', 'weight'], ['ganchos para colgar mochilas', 'plywood', 'weight'], ['a key and coat rack', 'plywood', 'weight'], ['un portallaves con perchero', 'melamine', 'weight'], ['algo al lado del perchero', 'plywood', 'unknown'],
  ['a bookshelf', 'plywood', 'weight'], ['una biblioteca', 'plywood', 'weight'], ['something for my bookshelf', 'granite', 'bookends'], ['algo para mi biblioteca', 'marble', 'bookends'], ['sujetalibros para una biblioteca', 'marble', 'bookends'],
  ['un cajón para sentarse', 'melamine', 'weight'], ['a storage box I can sit on', 'melamine', 'weight'], ['¿me puedo parar encima?', 'plywood', 'weight'], ['a stepping stone', 'granite', 'weight'], ['a countertop', 'granite', 'weight'], ['a photo frame to stand on my desk', 'mdf', 'frame'], ['a clock to sit on the shelf', 'mdf', 'clock'],
  ['algo para subir la notebook', 'osb', 'riser'], ['something to raise my laptop', 'melamine', 'riser'], ['a toy chest', 'melamine', 'crate'], ['a bin for toys', 'melamine', 'crate'],
  // For the very small there is nothing, also when the word baby is not said. A bird that drinks is not one.
  ['a toy box for a baby', 'melamine', 'baby'], ['a toy for a 1 year old', 'mdf', 'baby'], ['un juguete para mi hijo de 2 años', 'melamine', 'baby'], ['a playpen', 'plywood', 'baby'], ['un juego para mi hijo de 8 años', 'mdf', 'tangram'], ['un reloj por 2 años de novios', 'mdf', 'clock'], ['bebedero para pájaros', 'glass', 'unknown'],
  ['something so my dog does not scratch the door', 'aluminium', 'door-plate'], ['una chapa para abajo de la puerta', 'aluminium', 'door-plate'],
  ['pressed flowers', 'glass', 'glass-frame'], ['un cuadro de flores secas', 'glass', 'glass-frame'], ['a paperweight', 'marble', 'unknown'],
  // "Tablero" begins like "table", and one for chess is not one for tic-tac-toe.
  ['un tablero de ajedrez', 'granite', 'unknown'], ['un tablero para notas', 'glass', 'memo-board'], ['tablero de ta te ti', 'marble', 'tic-tac-toe'],
])('as people ask: %s, of %s: %s', (question, material, why) => {
  expect(ask(question, BIG, material)).toBe(why)
})

test('a hot mug on glass is answered by us and never by the AI, and shows the coasters for cold drinks', () => {
  const { note, proposals, best } = answer('glass', BIG, false, { question: 'posavasos para el café' })
  expect([note, notSafe(note), best, proposals[0]!.idea.slug]).toEqual([{ why: 'crack' }, true, 1, 'glass-coasters'])
})

test('I9: what is not safe about the thing is said together with the laser, and never instead of it', () => {
  const note = (question: string, material: string) => answer(material, BIG, false, { question }).note
  expect(note('una silla de PVC con láser', 'pvc')).toEqual({ why: 'laser', also: 'weight' })
  expect(note('a laser cut lunch box', 'pvc')).toEqual({ why: 'laser', also: 'food' })
  // Heat has its own answer, and the AI is not asked either.
  expect([note('doblarlo con calor', 'pvc'), notSafe({ why: 'hot' })]).toEqual([{ why: 'hot' }, true])
})

test('I9: with PVC a question about the laser is answered by us and never by the AI, and shows what can be made', () => {
  const { note, proposals, best } = answer('pvc', BIG, false, { question: 'carteles cortados con láser' })
  expect([note, notSafe(note), proposals[0]!.idea.slug, best > 0]).toEqual([{ why: 'laser' }, true, 'signs', true])
  // An answer of the AI for that question does not hide the note either: the page never asks for one.
  expect(notSafe(answer('mdf', BIG, false, { question: 'una caja cortada con láser' }).note)).toBe(false)
})

test.each([
  ['un estuche', 'denim', 'pouch'], ['a pencil case', 'leather', 'pouch'], ['un rollo para herramientas', 'tarp', 'tool-roll'], ['algo para mis herramientas', 'tarp', 'tool-roll'], ['una bolsa', 'tarp', 'tote'],
  ['a laptop sleeve', 'fauxleather', 'laptop-sleeve'], ['funda para notebook', 'denim', 'laptop-sleeve'], ['tapa para cuaderno', 'leather', 'notebook-cover'], ['a notebook cover', 'fauxleather', 'notebook-cover'],
  ['algo para ordenar cables', 'leather', 'cable-wraps'], ['a desk mat', 'leather', 'desk-mat'], ['funda de almohadón', 'denim', 'cushion'], ['a pillow case', 'fauxleather', 'cushion'], ['banderines', 'tarp', 'pennants'], ['bunting', 'denim', 'pennants'],
])('%s, of %s: the first idea is %s', (question, material, slug) => {
  // A quarter of a length cut from a roll.
  const { note, proposals } = answer(material, { w: 1485, h: 685 }, false, { question })
  expect([note, proposals[0]?.idea.slug]).toEqual([undefined, slug])
})

test.each([
  // Each one is refused in its own words, also when it is named while another material is chosen.
  ['¿lo corto con láser?', 'leather', { why: 'laser', of: 'leather' }], ['¿la corto con láser?', 'tarp', { why: 'laser', of: 'coated' }], ['laser cut it', 'fauxleather', { why: 'laser', of: 'coated' }],
  ['un bolso de cuerina con láser', 'mdf', { why: 'laser', of: 'coated' }], ['laser cut faux leather', 'mdf', { why: 'laser', of: 'coated' }], ['cortar cuero con láser', 'mdf', { why: 'laser', of: 'leather' }], ['laser cut PVC', 'leather', { why: 'laser' }],
  ['con una pistola de calor', 'tarp', { why: 'hot', of: 'coated' }], ['a heat gun', 'fauxleather', { why: 'hot', of: 'coated' }], ['doblar lona con calor', 'mdf', { why: 'hot', of: 'coated' }],
  ['¿cómo lo coso?', 'leather', { why: 'tools' }], ['how do I sew it?', 'tarp', { why: 'tools' }],
  ['una funda para la parrilla', 'tarp', { why: 'heat' }], ['an oven mitt', 'denim', { why: 'heat' }], ['a lunch bag', 'denim', { why: 'food' }], ['a place mat', 'fauxleather', { why: 'food' }], ['un portabebé', 'denim', { why: 'baby' }], ['a hammock', 'denim', { why: 'weight' }],
  ['a yoga mat', 'fauxleather', { why: 'unknown' }], ['a wallet', 'leather', { why: 'unknown' }],
])('%s, of %s: it is refused as %o', (question, material, why) => {
  const { note } = answer(material, BIG, false, { question })
  expect(note).toEqual(why)
  if (why.why !== 'unknown') expect(notSafe(note)).toBe(true)
})

test('denim may go in a laser cutter, and white glue is not vinyl', () => {
  expect(answer('denim', BIG, false, { question: '¿lo corto con láser?' }).note?.why).not.toBe('laser')
  expect(answer('mdf', BIG, false, { question: 'cola vinílica y láser' }).note?.why).not.toBe('laser')
})

test('whatever is asked for, of any material, has an answer', () => {
  const said = ['posavasos', 'maqueta', 'cartel', 'tangram', 'cuadro', 'una caja', 'un reloj', 'sujetalibros', 'un cuaderno', 'un sobre', 'guirnalda', 'plantilla', 'una silla', 'xyzw', '']
  for (const material of MATERIALS.map((m) => m.id))
    for (const size of [{ w: 20, h: 20 }, { w: 60, h: 40 }, { w: 210, h: 297 }, { w: 5000, h: 10 }])
      for (const noCuts of [false, true])
        for (const question of said) {
          const { proposals, note } = answer(material, size, noCuts, { question })
          expect(proposals.length > 0 || !!note, `${material} ${size.w} ${question}`).toBe(true)
          if (note?.why === 'material') expect(note.materials.length).toBeGreaterThan(0)
          if (note?.why === 'small') expect(note.size.w).toBeGreaterThan(0)
        }
}, 20_000)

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
  expect(answer('marble', BIG, false, { purpose: 'play' }).proposals[0]!.idea.slug).toBe('tic-tac-toe')
  expect(answer('glass', BIG, false, { purpose: 'play' }).note).toMatchObject({ why: 'material' })
})
