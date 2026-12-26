import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { cutByShop, examples, fitIn, forMaterial, goodFor, needs, noHeat, noLaser, pictureFile, suits, TOOLS, USES, WRITTEN } from './ideas'
import { allOffers, MATERIALS, pieceOf } from './offers'
import { answer } from './wish'

const materials = MATERIALS.map((m) => m.id)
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
  const planter = WRITTEN.find((idea) => idea.slug === 'planter')!
  // 180 mm wide, with a long side of 18 or 9 mm on each side.
  expect(['plywood', 'osb'].map((material) => forMaterial(planter, material).versions[0])).toEqual([144, 162].map((w) => [{ w: 400, h: 180, count: 1 }, { w: 400, h: 140, count: 2 }, { w, h: 140, count: 2 }]))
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

test('I8: every material has six ideas or more, and six or more fit in every piece the market publishes of it', () => {
  for (const material of materials) {
    const slugs = ideas(material).map(({ slug }) => slug)
    expect(new Set(slugs).size, material).toBe(slugs.length)
    expect(slugs.length, material).toBeGreaterThanOrEqual(6)
    const published = allOffers([]).filter((offer) => offer.material === material)
    expect(published.length, material).toBeGreaterThan(0)
    const found = published.map((offer) => examples(material, pieceOf(offer), WRITTEN.length))
    for (const [i, shown] of found.entries()) {
      expect(shown.length, `${material} ${published[i]!.id}`).toBeGreaterThanOrEqual(6)
      // Not only what the code says: the parts are all inside the piece.
      const { w, h } = pieceOf(published[i]!)
      for (const { pieces, placed } of shown) {
        expect(placed).toHaveLength(pieces.reduce((sum, piece) => sum + piece.count, 0))
        expect(placed.every((part) => part.x + part.w <= w && part.y + part.h <= h)).toBe(true)
      }
    }
    // In the biggest one there is room for everything.
    expect(Math.max(...found.map((shown) => shown.length)), material).toBe(slugs.length)
  }
})

test('I8: everything in the market says what it is for and shows three finished things that fit', () => {
  const small = MATERIALS.map((m) => ({ id: m.id, material: m.id, w: 60, h: 40, sale: false, price: '1', place: 'x' }))
  for (const offer of allOffers(small)) {
    const { good, care, first } = USES[offer.material]!
    expect([...good, ...care].every(Boolean)).toBe(true)
    const shown = examples(offer.material, pieceOf(offer), 3)
    // Of a tiny piece there is only what uses it whole: one thing of most of these, two of fiber cement, and none of glass, PVC and what is sewn.
    const tiny = offer.size?.w === 60
    expect(shown, offer.id).toHaveLength(!tiny || ['mdf', 'eucalyptus', 'greyboard', 'acrylic'].includes(offer.material) ? 3 : ({ glass: 0, pvc: 0, fibercement: 2, denim: 0, fauxleather: 0, tarp: 0, leather: 0 } as Record<string, number>)[offer.material] ?? 1)
    for (const { idea } of shown) expect(existsSync(`public${pictureFile(idea, offer.material)}`)).toBe(true)
    // On what is published today, what the text names is what they see.
    if (!small.some((one) => one.id === offer.id)) expect(shown.map(({ idea }) => idea.slug)).toEqual(first.slice(0, 3))
    for (const slug of first) expect(suits(WRITTEN.find((idea) => idea.slug === slug)!, offer.material), `${slug} ${offer.material}`).toBe(true)
  }
})

test('each material has its own ideas, and no other', () => {
  const slugs = (material: string) => ideas(material).map(({ slug }) => slug).sort()
  expect(slugs('plywood')).toEqual(['bookends', 'coasters', 'display', 'key-rack', 'painted-sign', 'planter', 'riser', 'tangram'])
  expect(slugs('melamine')).toEqual(['crate', 'display', 'key-rack', 'model-base', 'photos', 'riser'])
  expect(slugs('osb')).toEqual(['display', 'key-rack', 'painted-sign', 'panels', 'planter', 'riser'])
  expect(slugs('fibercement')).toEqual(['house-number', 'painted-sign', 'panels', 'plant-base', 'show-base', 'tic-tac-toe'])
  expect(slugs('granite')).toEqual(['bookends', 'house-number', 'plant-base', 'show-base', 'soap-base', 'stone-coasters', 'tic-tac-toe'])
  expect(slugs('glass')).toEqual(['glass-coasters', 'glass-frame', 'glass-top', 'memo-board', 'soap-base', 'terrarium'])
  expect(slugs('aluminium')).toEqual(['door-plate', 'garden-labels', 'house-number', 'painted-sign', 'panels', 'tags'])
  expect(slugs('pvc')).toEqual(['box', 'frame', 'garden-labels', 'model-base', 'organizer', 'panels', 'signs', 'tags'])
  // Tile is thinner and lighter than a slab: it does not hold books.
  expect(slugs('ceramic')).toEqual(slugs('granite').filter((slug) => slug !== 'bookends'))
  expect(slugs('marble')).toEqual(slugs('granite'))
  // Six ideas or more for every material.
  for (const { id } of MATERIALS) expect(slugs(id).length, id).toBeGreaterThanOrEqual(6)
  expect(slugs('eucalyptus')).toEqual(['bookends', 'coasters', 'display', 'key-rack', 'model-base', 'painted-sign', 'panels', 'photos', 'relief', 'signs', 'tangram'])
  for (const material of ['mdf', 'greyboard', 'acrylic'])
    expect(slugs(material), material).toEqual(['box', 'clock', 'coasters', 'display', 'frame', 'model-base', 'organizer', 'painted-sign', 'panels', 'phone-stand', 'photos', 'relief', 'signs', 'tags', 'tangram'])
  const sewn = ['cable-wraps', 'laptop-sleeve', 'notebook-cover', 'pouch', 'tool-roll', 'tote']
  expect(slugs('denim')).toEqual([...sewn, 'cushion', 'pennants'].sort())
  expect(slugs('fauxleather')).toEqual([...sewn, 'cushion', 'desk-mat'].sort())
  expect(slugs('tarp')).toEqual([...sewn, 'desk-mat', 'pennants'].sort())
  expect(slugs('leather')).toEqual([...sewn, 'desk-mat'].sort())
  expect(WRITTEN).toHaveLength(42)
  // What a box suits does not name the boards for building.
  const note = answer('eucalyptus', { w: 300, h: 200 }, false, { question: 'una caja' }).note
  expect(note?.why === 'material' && note.materials).toEqual(['mdf', 'greyboard', 'acrylic', 'pvc'])
})

test('nobody cuts glass at home: every idea starts at the glass shop, and without cutting there is none', () => {
  for (const { steps } of ideas('glass')) expect([steps![0][0], steps![1][0]]).toEqual([expect.stringMatching(/^Pedí en la vidriería que corten .+ y pulan los bordes\.$/), expect.stringMatching(/^Ask the glass shop to cut .+ and polish the edges\.$/)])
  expect(answer('glass', { w: 485, h: 285 }, true)).toMatchObject({ proposals: [], note: { why: 'cuts', idea: { slug: 'soap-base' } } })
  // A piece too small for all of them says how big it has to be.
  expect(answer('glass', { w: 60, h: 40 }, false)).toMatchObject({ proposals: [], note: { why: 'small', idea: { slug: 'soap-base' }, size: { w: 170, h: 110 } } })
  expect(goodFor('glass', examples('glass', { w: 60, h: 40 }, 3))).toEqual(['No alcanza para nuestras ideas.', 'It is not big enough for our ideas.'])
})

test('aluminium is cut at the workshop with a guillotine, and nobody handles its edges before filing them', () => {
  expect(cutByShop('aluminium')).toBe(true)
  for (const { slug, versions, steps } of ideas('aluminium')) {
    const [spanish, english] = steps!
    // What takes the piece whole has nothing to ask the workshop for.
    if (versions.length) expect([spanish[0], english[0]], slug).toEqual([expect.stringMatching(/^Pedí en el taller que corten .+ con guillotina\.$/), expect.stringMatching(/^Ask the workshop to cut .+ with a guillotine\.$/)])
    expect([spanish.join(' '), english.join(' ')], slug).toEqual([expect.stringMatching(/guantes.+lim/), expect.stringMatching(/gloves.+file/)])
    // Paint does not hold on bare metal, and nothing of wood is said of it. The plate for a door is left bare.
    if (slug === 'door-plate') expect(`${spanish} ${english}`).not.toMatch(/pint|paint|esmalte|enamel/i)
    else expect([spanish.join(' '), english.join(' ')], slug).toEqual([expect.stringContaining('primer para aluminio'), expect.stringContaining('aluminium primer')])
    expect(`${spanish} ${english}`, slug).not.toMatch(/laca|varnish|cola |white glue|Cortá|Cut the/)
  }
  // The same preparation everywhere, in its order: primer does not hold on filing dust or on grease.
  const told = [...ideas('aluminium').filter(({ slug }) => slug !== 'door-plate').map(({ steps }) => steps!.map((one) => one.join(' '))), TOOLS.aluminium!]
  expect(told).toHaveLength(6)
  for (const [spanish, english] of told) {
    expect(spanish).toMatch(/lij(á|alos) suave.+alcohol.+primer para aluminio/i)
    expect(english).toMatch(/sand (it |them )?lightly.+alcohol.+aluminium primer/i)
  }
  expect(answer('aluminium', { w: 60, h: 40 }, true).proposals.map(({ idea }) => idea.slug)).toEqual(['painted-sign'])
})

test('nobody drills aluminium with gloves on or holding the piece by hand', () => {
  const drills = ideas('aluminium').flatMap(({ steps }) => [steps![0].filter((step) => /mecha|agujere/.test(step)), steps![1].filter((step) => /drill/i.test(step))]).filter((steps) => steps.length)
  expect(drills).toEqual([[expect.stringMatching(/^Sacate los guantes para agujerear\. Sujetá la pieza con una prensa .+ anteojos de seguridad\.$/)], [expect.stringMatching(/^Take the gloves off to drill\. Clamp the piece .+ safety glasses\.$/)]])
})

test('I9: PVC is cut with a craft knife, glued with its own adhesive and never cut with a laser', () => {
  expect(MATERIALS.map(({ id }) => id as string).filter(noLaser)).toEqual(['pvc', 'fauxleather', 'tarp', 'leather'])
  // It is cut at home, so it is not one of those the shop always cuts.
  expect(cutByShop('pvc')).toBe(false)
  for (const { slug, steps } of ideas('pvc')) {
    const [spanish, english] = steps!
    expect([spanish[0], english[0]], slug).toEqual([expect.stringMatching(/^Cortá .+ con trincheta y regla de metal\./), expect.stringMatching(/^Cut .+ with a craft knife and a metal ruler\./)])
    expect(`${spanish} ${english}`, slug).not.toMatch(/l[aá]ser|cola |white glue|laca|varnish/i)
    // What is glued says with what.
    if (['box', 'organizer', 'frame', 'model-base'].includes(slug!)) expect([spanish.join(' '), english.join(' ')], slug).toEqual([expect.stringMatching(/adhesivo (que sirva )?para PVC/), expect.stringMatching(/PVC adhesive|adhesive that works on PVC/)])
  }
  // Wherever its tools or how it behaves are told, the laser is refused. The sentence that offers one is only for others.
  for (const text of [...TOOLS.pvc!, ...USES.pvc!.care]) expect(text).toMatch(/Nunca lo cortes con láser porque suelta gases tóxicos|Never cut it with a laser because it gives off toxic gases/)
  expect(MATERIALS.map(({ id }) => id as string).filter((id) => /^Láser|Se corta con láser/.test(`${TOOLS[id]![0]}`) || /Se corta con láser/.test(USES[id]!.care[0]))).toEqual(['mdf', 'acrylic'])
})

test('I9: fabric and leather are cut with scissors or a craft knife, sewn, and never put near a laser or heat', () => {
  expect(['pvc', 'fauxleather', 'tarp', 'leather', 'denim', 'mdf'].filter(noHeat)).toEqual(['pvc', 'fauxleather', 'tarp'])
  for (const material of ['denim', 'fauxleather', 'tarp', 'leather']) {
    expect(cutByShop(material)).toBe(false)
    for (const { slug, steps } of ideas(material)) {
      const [spanish, english] = steps!.map((one) => one.join(' ')) as [string, string]
      const what = `${slug} ${material}`
      expect(`${spanish} ${english}`, what).not.toMatch(/l[aá]ser|planch|\biron|calor|\bheat|lij|\bsand|cola |white glue/i)
      // The holes of a needle stay in leather and in plastic, so those are held with clips or glue.
      if (material !== 'denim') expect(`${spanish} ${english}`, what).not.toMatch(/sujetá con alfileres|\bpin it/i)
      if (material === 'leather') expect([spanish, english], what).toEqual([expect.stringMatching(/trincheta y regla de metal/), expect.stringMatching(/craft knife and a metal ruler/)])
    }
  }
  for (const material of ['fauxleather', 'tarp', 'leather']) for (const text of [TOOLS[material]!, USES[material]!.care]) expect(text, material).toEqual([expect.stringMatching(/Nunca l[oa] cortes con láser/), expect.stringMatching(/Never cut it with a laser/)])
  // Denim frays, so every idea deals with its edges.
  for (const { slug, steps } of ideas('denim')) expect(steps!.map((one) => one.join(' ')), slug).toEqual([expect.stringMatching(/zigzag|costura recta/), expect.stringMatching(/zigzag|straight line/i)])
})

test('what is sewn closes: the parts leave room for the seams', () => {
  const parts = (slug: string, material = 'fauxleather') => forMaterial(WRITTEN.find((idea) => idea.slug === slug)!, material).versions
  // The two parts of the back of a cushion cover overlap by 14 cm.
  for (const [front, back] of parts('cushion')) expect([front!.w, back!.w, back!.h * 2 - front!.h, back!.count]).toEqual([front!.h, front!.w, 140, 2])
  // The open notebook, two flaps of 5 cm or more, and room for a seam at the top and the bottom. A4, A5 and A6.
  for (const [i, [cover]] of parts('notebook-cover').entries()) {
    const [w, h] = [[210, 297], [148, 210], [105, 148]][i]! as [number, number]
    expect(cover!.w - 2 * w).toBeGreaterThanOrEqual(110)
    expect(cover!.h - h).toBeGreaterThanOrEqual(20)
  }
  // The pocket is as wide as the roll, and not as tall. A strap of leather is one layer, and the others are folded in two.
  for (const [main, pocket] of parts('tool-roll')) expect([pocket!.w === main!.w, pocket!.h < main!.h]).toEqual([true, true])
  expect(['denim', 'leather'].map((material) => parts('tote', material)[0]![1]!.h)).toEqual([60, 30])
})

test('acrylic is scored or cut with a laser, painted without its film, glued with its own adhesive and never drilled near an edge at home', () => {
  for (const { slug, steps } of ideas('acrylic')) {
    const [spanish, english] = steps!.map((one) => one.join(' ')) as [string, string]
    expect(`${spanish} ${english}`, slug).not.toMatch(/laca|varnish|cola |white glue/i)
    if (/pint/i.test(spanish)) expect([spanish, english], slug).toEqual([expect.stringMatching(/sac(á|ales).+papel/i), expect.stringMatching(/peel off/i)])
    if (['box', 'organizer', 'frame', 'display', 'phone-stand'].includes(slug!)) expect([spanish, english], slug).toEqual([expect.stringContaining('adhesivo para acrílico'), expect.stringContaining('acrylic adhesive')])
  }
  const of = (slug: string) => ideas('acrylic').find((idea) => idea.slug === slug)!.steps!
  expect(of('tags').map(([first]) => first)).toEqual([expect.stringMatching(/^Pedí en un taller con láser/), expect.stringMatching(/^Ask a workshop with a laser/)])
  expect(of('clock').map(([first]) => first)).toEqual([expect.stringMatching(/prensa sobre una madera y hacé despacio el agujero/), expect.stringMatching(/Clamp it onto a scrap of wood and slowly drill/)])
})

test('a sign that water ruins says to keep it dry, and what is screwed has its thin hole first', () => {
  for (const material of ['mdf', 'eucalyptus', 'greyboard', 'acrylic', 'plywood', 'osb']) {
    const [spanish, english] = ideas(material).find(({ slug }) => slug === 'painted-sign')!.steps!
    expect([spanish.at(-1), english.at(-1)], material).toEqual([expect.stringMatching(/bajo techo/), expect.stringMatching(/under a roof/)])
  }
  for (const material of ['eucalyptus', 'plywood', 'melamine', 'osb']) for (const { slug, steps } of ideas(material)) {
    if (/atornill|tornillos\./i.test(steps![0].join(' ')) && slug !== 'display') expect([steps![0].join(' '), steps![1].join(' ')], `${slug} ${material}`).toEqual([expect.stringMatching(/agujero/), expect.stringMatching(/[Dd]rill a (thin )?hole/)])
  }
})

test('each material has its own steps only where it is worked in another way, and the others keep the common ones', () => {
  const apart = ['pvc', 'acrylic', 'aluminium']
  // Every idea of these is told for them. The common steps are the ones of faux leather and tarpaulin.
  const sewn = ['denim', 'leather']
  for (const idea of WRITTEN) for (const material of idea.only) {
    const own = idea.own?.[material]
    expect(forMaterial(idea, material).steps, `${idea.slug} ${material}`).toBe(own ?? idea.steps)
    // Metal and plastic never fall back to the steps of wood, only to those of an idea that is made of nothing else.
    if (apart.includes(material) && !idea.only.every((one) => apart.includes(one))) expect(own, `${idea.slug} ${material}`).toBeDefined()
  }
  for (const { slug, only, own } of WRITTEN) for (const material of Object.keys(own ?? {})) expect(only, slug).toContain(material)
  // The other ones with steps of their own, so that nobody gives them to wood by mistake.
  const rest = WRITTEN.flatMap(({ slug, own }) => Object.keys(own ?? {}).filter((material) => ![...apart, ...sewn].includes(material)).map((material) => `${slug} ${material}`))
  expect(rest.sort()).toEqual(['bookends granite', 'bookends marble', 'painted-sign fibercement', 'panels fibercement', 'soap-base glass', 'tic-tac-toe fibercement'])
  const common = WRITTEN.flatMap(({ slug, only, own }) => sewn.filter((material) => only.includes(material) && !own?.[material]).map((material) => `${slug} ${material}`))
  expect(common).toEqual(['cable-wraps leather'])
})

test('nobody cuts or drills stone, tile or fiber cement at home, and nobody sands it dry', () => {
  for (const material of ['ceramic', 'marble', 'granite', 'fibercement'])
    for (const { slug, versions, steps } of ideas(material)) {
      const [spanish, english] = steps!.map((one) => one.join(' ')) as [string, string]
      const what = `${slug} ${material}`
      expect(`${spanish} ${english}`, what).not.toMatch(/Cortá|Hacé un agujero|Cut |Drill |cola |white glue|\blaca|varnish/)
      // What has parts starts at the workshop.
      if (versions.length) expect([steps![0][0], steps![1][0]], what).toEqual([expect.stringMatching(/^Pedí en el taller que corten /), expect.stringMatching(/^Ask the workshop to cut /)])
      // Tile and stone are sanded with water. Fiber cement is not sanded, and where it is named it is to say so.
      const [dry, sands] = material === 'fibercement' ? [/(?<!no l[oa] )lij/i, /(?<!do not )\bsand/i] : [/lij(?!a al agua mojada)/i, /(?<!wet )\bsand/i]
      expect(spanish, what).not.toMatch(dry)
      expect(english, what).not.toMatch(sands)
    }
})

test('I8: a small piece only promises what fits in it', () => {
  const text = (material: string, size: { w: number; h: number }) => goodFor(material, examples(material, size, 3))
  expect(text('eucalyptus', { w: 300, h: 200 })).toEqual(USES.eucalyptus!.good)
  expect(text('eucalyptus', { w: 60, h: 40 })[0]).toMatch(/^Alcanza para cartel pintado, .+ y .+\.$/)
  expect(examples('mdf', { w: 5000, h: 10 }, 3)).toEqual([])
  expect(text('mdf', { w: 5000, h: 10 })[1]).toBe('It is not big enough for our ideas.')
  expect(answer('mdf', { w: 5000, h: 10 }, false).note).toMatchObject({ why: 'small', size: { w: 40, h: 40 } })
})
