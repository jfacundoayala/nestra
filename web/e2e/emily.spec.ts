import { expect, test, type Locator, type Page } from '@playwright/test'
import jsQR from 'jsqr'

/** Cut has three parts, one at a time. */
const part = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click()

/** The demo, step by step, on the smallest phone (docs/test-guide.md). */
test('A1: Emily takes the last spot, the price drops for everyone and she picks up her piece', async ({ page }) => {
  await page.goto('/#/explore')
  const favourite = page.getByRole('button', { name: /^Favorito: / }).first()
  await favourite.click()
  await page.goto('/#/')
  await page.getByRole('button', { name: 'Probá la demo' }).click()
  await expect(page.getByTestId('units')).toHaveText('4')
  await expect(page.getByTestId('signShop')).toContainText('87,36')
  await expect(page.getByTestId('Sarah')).toContainText('espera que se complete')
  await expect(page.getByText('Depositás 20,00 USDC. Pagás 14,68 USDC y recuperás 5,32 USDC si la placa se completa.')).toBeVisible()

  // On a phone, the next step is always at hand.
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  await expect(page.getByRole('button', { name: 'Ver mi compra' })).toBeInViewport({ ratio: 1 })
  // The drop has to be seen without scrolling.
  for (const who of ['units', 'signShop', 'maker', 'Sarah', 'Mike', 'emily']) await expect(page.getByTestId(who)).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('signShop').locator('s')).toHaveText('87,36 USDC')
  await expect(page.getByTestId('signShop').locator('b')).toHaveText('81,12 USDC')
  // Together the three pieces cost more than a whole sheet, so the page says why.
  await expect(page.getByText('Las tres piezas ya incluyen el corte del taller.')).toBeVisible()

  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  await page.getByRole('button', { name: 'Cerrar la compra' }).click()
  await expect(page.getByText('Tu precio final es 14,68 USDC.')).toBeVisible()
  await page.getByRole('button', { name: 'Recuperar 5,32' }).click()
  await page.getByRole('button', { name: 'Simular aviso del comercio' }).click()
  await page.getByRole('button', { name: 'Ya lo retiré' }).click()
  for (const part of ['5,99', '7,56', '1,13']) await expect(page.getByText(part)).toBeVisible()
  // The buyer hears the same about the fee as the shop does.
  await expect(page.getByTestId('holds')).toContainText('En la versión que usa Stellar habrían salido del programa 13,56 USDC para el comercio y el taller. El servicio de NESTRA quedaría apartado en el programa.')
  // What would leave the program and what would stay in it, as the contract moves it.
  for (const label of ['Saldrían del programa en esta operación', 'Quedaría apartado en el programa']) await expect(page.getByText(label, { exact: true })).toBeVisible()
  await expect(page.getByTestId('paid-demo')).toHaveText('En esta simulación el comercio y el taller son inventados. Los importes están redondeados a dos decimales.')
  // Another purchase, and what she had saved is still there.
  await page.getByRole('button', { name: 'Empezar otra compra' }).click()
  await expect(page.getByTestId('units')).toHaveText('4')
  await page.goto('/#/explore')
  await expect(favourite).toHaveAttribute('aria-pressed', 'true')
})

test('A12: no screen is wider than a 360 px phone, in both languages', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  for (const language of ['es', 'en']) {
    for (const screen of ['home', 'cut', 'bulk', 'explore', 'inspire', 'last-spot', 'purchase', 'seller', 'project', 'post', 'what-if', 'judge', 'cheat', 'agent', 'glossary', 'compare', 'happened', 'offer/eucalyptus', 'shop/dos-tablas', 'sheet/tiles-three', 'sheet/fibercement-four', 'sheet/glass-four', 'sheet/aluminium-four', 'sheet/pvc-four', 'offer/pvc', 'inspire/pvc-four', 'cut/pvc/400x300x2/1220x2440']) {
      await page.evaluate((to) => { location.hash = `/${to}` }, screen)
      await expect(page.locator('main h1')).toBeVisible()
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(extra, `${screen} (${language})`).toBeLessThanOrEqual(0)
    }
    await page.getByRole('button', { name: /View in English|Ver en español/ }).click()
  }
  expect(errors).toEqual([])
})

test('A12: with the letters at twice the size, everything still fits', async ({ page }) => {
  await page.goto('/')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  for (const screen of ['home', 'cut', 'bulk', 'explore', 'inspire', 'last-spot', 'purchase', 'seller', 'project', 'post', 'what-if', 'judge', 'cheat', 'agent', 'glossary', 'compare', 'happened', 'offer/eucalyptus', 'shop/dos-tablas', 'sheet/tiles-three', 'sheet/fibercement-four', 'sheet/glass-four', 'sheet/aluminium-four', 'sheet/pvc-four', 'offer/pvc', 'inspire/pvc-four', 'cut/pvc/400x300x2/1220x2440']) {
    await page.evaluate((to) => { location.hash = `/${to}` }, screen)
    await expect(page.locator('main h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0)
  }
})

test('A12: with the letters at twice the size, titles, prices and options keep their words whole', async ({ page }) => {
  // Two purchases, so the profile has its filter.
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await page.goto('/#/sheet/mdf-three')
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  /** The words shown on two lines. A price with its currency is one word. */
  const cut = () => page.locator('main h1, main h2, .big, .motto, th, td b, td s, .line > b, .choice button, .minis button, .piece-row label, .steps li, .tile, .cta').evaluateAll((parts) => parts.flatMap((part) => {
    const found: string[] = []
    const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT)
    for (let text = texts.nextNode(); text; text = texts.nextNode()) {
      for (const word of text.textContent!.matchAll(/[^ \n]+/g)) {
        const range = document.createRange()
        range.setStart(text, word.index)
        range.setEnd(text, word.index + word[0].length)
        if (new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size > 1) found.push(word[0])
      }
    }
    return found
  }))
  const SEEN: [string, string, string][] = [
    ['home', '.motto', 'Más proyectos. Menos desperdicio.'], ['cut', 'main h1', 'Plan de corte'], ['explore', 'main h1', 'Explorá materiales'],
    ['bulk', 'main h1', 'Comprá en grupo'], ['inspire', '.families', 'Placa de cemento'], ['inspire/mdf-three', '.choice', 'Una publicada'], ['inspire/marble-two', '.library', 'Publicar en la Materialoteca'], ['purchase', '.steps', 'Depositado'],
    ['last-spot', '[data-testid=signShop] b', '81,12 USDC'], ['offer/eucalyptus', '.big', '2,00 USDC'], ['offer/eucalyptus', '.minis', 'Sujetalibros'],
    ['sheet/tiles-three', '.big', '9,36 USDC'], ['project', '.choice', 'Completadas'],
  ]
  for (const [screen, where, text] of SEEN) {
    await page.evaluate((to) => { location.hash = `/${to}` }, screen)
    await expect(page.locator(where).first()).toContainText(text)
    expect(await cut(), screen).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0)
  }
  // In Cut a measure is read whole in its field, also on a sheet of another size.
  await page.evaluate(() => { location.hash = '/cut' })
  await page.getByLabel('Medida de la placa').selectOption({ label: 'Otra medida' })
  await expect(page.getByLabel('Ancho de la placa')).toHaveValue('1200')
  expect(await cut()).toEqual([])
  expect(await page.locator('.piece-row input').evaluateAll((fields) => fields.filter((field) => field.scrollWidth > field.clientWidth).length)).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('A12: with the keyboard, the focus goes on where something changed', async ({ page }) => {
  const press = async (name: string) => { await page.getByRole('button', { name }).focus(); await page.keyboard.press('Enter') }
  const at = (what: string) => expect(page.locator(`${what}:focus`)).toHaveCount(1)
  await page.goto('/#/last-spot')
  await press('Depositar 20,00')
  await at('h1')
  await press('Ver mi compra')
  await at('h1')
  await press('Cerrar la compra')
  await press('Recuperar 5,32')
  await press('Simular aviso del comercio')
  page.on('dialog', (dialog) => dialog.accept())
  await press('Hay un problema')
  await expect(page.getByText('Avisaste un problema.')).toBeVisible()
  await press('Se resolvió y ya lo retiré')
  await at('.say')
  await page.goto('/#/what-if')
  await press('Que el comercio no entregue')
  await expect(page.getByText('Volvieron a vos 20,00 USDC.')).toBeVisible()
  await at('.story')
  await page.goto('/#/inspire')
  await press('MDF')
  await at('.picked:has(h2)')
  await press('Ver ideas')
  await expect(page.getByText('Ideas para este material · 3')).toBeAttached()
  await at('[aria-live]')
  await page.goto('/#/explore')
  await page.getByRole('searchbox').or(page.locator('main input:not([type=checkbox]):not([type=number])')).first().fill('zzz')
  await expect(page.getByRole('status')).toContainText('No encontramos nada así')
})

/** Inspire starts with one of our materials. */
const pick = (page: Page, name: string) => page.getByTestId('pick').filter({ hasText: name }).click()

test('A17 without an AI key: Inspire starts from a posted piece, a needed one or an offcut', async ({ page }) => {
  await page.goto('/#/inspire')
  await pick(page, 'MDF')
  await expect(page.getByTestId('idea')).toHaveCount(3) // without asking
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await expect(page.getByText('¡Último lugar!')).toBeVisible()

  await page.goto('/#/inspire')
  await pick(page, 'Acrílico')
  await page.getByRole('button', { name: 'La que necesito' }).click()
  await expect(page.getByTestId('idea').locator('.plan .piece').first()).toBeVisible()
  await expect(page.getByText(/Usa el \d+\s% del material/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Buscar este material' }).click()
  await expect(page.getByRole('heading', { name: 'Explorá materiales' })).toBeVisible()

  await page.goto('/#/inspire')
  await pick(page, 'Fenólico')
  await page.getByRole('button', { name: 'Un sobrante mío' }).click()
  await page.getByLabel('Ancho (mm)').fill('350')
  await expect(page.locator('.inspire')).toContainText('350 × 200 mm')
  await page.getByRole('button', { name: 'Publicar en la Materialoteca' }).click()
  await expect(page.getByLabel('Material')).toHaveValue('plywood')
  await expect(page.getByLabel('Ancho (mm)')).toHaveValue('350')
})

test('A23: Inspire starts with our materials, and each one tells its care, how not to waste it and where its leftovers go', async ({ page }) => {
  await page.goto('/#/inspire')
  await expect(page.locator('.families h2')).toHaveText(['Maderas', 'Plásticos', 'Vidrio', 'Metal', 'Cartón', 'Piedra, cerámica y cemento', 'Telas y cueros'])
  const materials = page.getByTestId('pick')
  await expect(materials).toHaveCount(18)
  await expect(page.getByTestId('idea')).toHaveCount(0)
  // Each one has the picture of its sample, its two cards and ideas of that very material.
  for (let i = 0; i < 18; i++) {
    const name = (await materials.nth(i).locator('b').textContent())!
    await expect.poll(() => materials.nth(i).locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth), name).toBeGreaterThan(0)
    await materials.nth(i).click()
    await expect(page.locator('.chosen-one h2')).toContainText(name)
    await expect(page.locator('.chosen-one')).toBeInViewport()
    await expect(page.getByTestId('safe').locator('li').first()).toBeVisible()
    await expect(page.getByTestId('save').locator('li')).toHaveCount(4)
    await expect(page.locator('.inspire')).toContainText(`La pieza es de ${name}`)
    await expect(page.getByTestId('idea').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBe(360)
    await page.getByRole('button', { name: 'Elegir otro material' }).click()
  }
  // Going back returns to the materials first, and then to the home.
  await pick(page, 'Vidrio')
  await expect(page.getByTestId('safe')).toContainText('No lo cortes en casa.')
  await expect(page.getByTestId('save')).toContainText('Pedí todos los cortes juntos')
  // What is left goes to somebody else, and it says who pays and what NESTRA keeps.
  const library = page.getByTestId('library')
  for (const text of ['otra persona lo pasa a buscar', '2,00 USDC', 'Va entero a NESTRA por conectarlos y organizar la entrega.']) await expect(library).toContainText(text)
  await page.getByRole('button', { name: '← Volver' }).click()
  await expect(materials).toHaveCount(18)
  await pick(page, 'Granito')
  await page.getByRole('button', { name: 'Publicar en la Materialoteca' }).click()
  await expect(page.getByLabel('Material')).toHaveValue('granite')
  await expect(page.locator('main')).toContainText('Tu sobrante queda en la Materialoteca')
  await page.getByLabel('Zona y estado').fill('Haedo, sin uso')
  await page.getByRole('button', { name: 'Publicar en esta demo' }).click()
  // It is found among the leftover pieces.
  await page.goto('/#/explore')
  await page.getByRole('button', { name: 'Sobrantes', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Materialoteca' })).toBeVisible()
  await expect(page.locator('.gallery')).toContainText('Haedo, sin uso')
})

test('A20: Inspire shows the thing finished, answers what the person asks and says what cannot be made', async ({ page }) => {
  await page.goto('/#/inspire')
  await pick(page, 'MDF')
  await page.getByRole('button', { name: 'Un sobrante mío' }).click()
  const wish = page.getByLabel('Escribí lo que tenés en mente')
  await wish.fill('una caja para regalar')
  await wish.press('Enter')
  const box = page.getByTestId('idea').filter({ hasText: 'Caja con tapa' })
  const picture = box.getByRole('img', { name: 'Caja con tapa · MDF · 3 mm' })
  await picture.scrollIntoViewIfNeeded()
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.getByTestId('idea')).toHaveCount(1) // only what they asked for
  await box.getByText('Cómo se hace').click()
  await expect(box).toContainText('Pegá las paredes largas')
  await expect(box).toContainText('Usá mascarilla')
  await page.getByRole('button', { name: 'Ver más ideas' }).click()
  expect(await page.getByTestId('idea').count()).toBeGreaterThan(8)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)

  for (const [question, says] of [['una silla', 'no es seguro'], ['un robot', 'Todavía no tenemos una idea'], ['sujetalibros', 'Va mejor en Eucalipto']] as const) {
    await wish.fill(question)
    await wish.press('Enter')
    await expect(page.getByTestId('note')).toContainText(says)
    await expect(page.getByTestId('idea')).toHaveCount(3) // and what can be made instead
  }
  await page.getByLabel('Ancho (mm)').fill('150')
  await wish.fill('una caja')
  await wish.press('Enter')
  await expect(page.getByTestId('note')).toContainText(/Necesitás una pieza de al menos \d+ × \d+ mm/)
  await page.getByRole('button', { name: 'Buscar otro material' }).click()
  await expect(page.getByRole('heading', { name: 'Explorá materiales' })).toBeVisible()
})

test('I9: faux leather, tarpaulin and leather say never with a laser, each with its own reason, in both languages', async ({ page }) => {
  const told = page.getByTestId('no-laser')
  const coated = [
    'Nunca la cortes con láser Suele tener PVC y suelta gases tóxicos. Se corta con tijera o con trincheta y regla de metal. Tampoco la calientes. Avisale también a quien te la corte.',
    'Never cut it with a laser It usually has PVC in it and gives off toxic gases. It is cut with scissors or with a craft knife and a metal ruler. Do not heat it either. Tell whoever cuts it for you too.',
  ]
  const leather = [
    'Nunca cortes este cuero con láser La mayoría del cuero se curte con cromo y a simple vista no se nota. Con láser puede soltar cromo tóxico. Se corta con trincheta y regla de metal. Avisale también a quien te lo corte.',
    'Never cut this leather with a laser Most leather is tanned with chromium and you cannot tell by looking. A laser can release toxic chromium. It is cut with a craft knife and a metal ruler. Tell whoever cuts it for you too.',
  ]
  for (const [n, language] of ['es', 'en'].entries())
    for (const [screen, says] of [['sheet/fauxleather-four', coated], ['bulk/bike-bags', coated], ['cut/tarp/400x300x2/1485x735', coated], ['sheet/leather-four', leather], ['inspire/leather-two', leather]] as const) {
      await page.goto(`/?lang=${language}#/${screen}`)
      await expect(told, `${language} ${screen}`).toHaveText(says[n]!)
    }
})

test('A22: in the made-up shops, people wait on open sheets, and taking a spot fills them', async ({ page }) => {
  await page.goto('/')
  // The home shows a few and leads to all of them.
  await expect(page.getByTestId('shop')).toHaveCount(3)
  await page.getByRole('button', { name: 'Ver los 8 comercios' }).click()
  await expect(page.getByTestId('shop')).toHaveCount(8)
  // The button names the shops, so it leads to them and not to the top of Explore.
  const shops = page.getByRole('heading', { name: 'Comercios con algo para compartir' })
  await expect(shops).toBeFocused()
  await expect(shops).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('Comercios, personas y precios inventados para esta demo.')).toBeVisible()
  await page.getByRole('button', { name: /^Taller Norte/ }).click()
  await page.getByTestId('row').filter({ hasText: 'MDF' }).getByRole('button').first().click()
  const queue = page.getByTestId('queue')
  await expect(queue).toContainText('Faltan 2 personas')
  await expect(page.getByText('59 % menos que comprar todo')).toBeVisible()
  await expect(page.getByTestId('pretend')).toHaveCount(0) // said once, on the first screen
  await expect(page.getByTestId('uses').locator('.minis img')).toHaveCount(3) // what to make with it, in small
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await expect(queue).toContainText('Falta 1 persona')
  await page.reload() // it is remembered
  await page.getByRole('button', { name: 'Que llegue otra persona' }).click()
  await expect(page.getByText('Todo encajó.')).toBeVisible()
  await expect(queue.getByRole('img', { name: '3 de 3 personas' })).toBeVisible()
  await page.getByRole('button', { name: 'Probar otra vez' }).click()
  await expect(queue).toContainText('Faltan 2 personas')
  // They are found by material too, and a link to a shop that does not exist has an answer.
  await page.goto('/#/explore')
  await page.getByRole('searchbox').fill('mármol')
  await expect(page.getByTestId('row')).toHaveCount(2)
  // The boards for building and the glass have their own ideas, finished and in that very material.
  for (const [id, material, good, first] of [
    ['plywood-four', 'plywood', 'Para elevadores de notebook, cajones para plantas y sujetalibros.', 'Elevador para la notebook'],
    ['glass-four', 'glass', 'Para terrarios, pizarras y portarretratos.', 'Terrario abierto'],
    ['aluminium-four', 'aluminium', 'Para números de casa, carteles y llaveros.', 'Número para la puerta'],
    ['pvc-four', 'pvc', 'Para carteles, maquetas y cajas.', 'Base para maqueta'],
    ['tarp-four', 'tarp', 'Para bolsos, rollos para herramientas y banderines.', 'Rollo para herramientas'],
    ['leather-four', 'leather', 'Para sujetacables, tapas de cuaderno y estuches.', 'Sujetacables'],
  ] as const) {
    await page.goto(`/#/sheet/${id}`)
    const uses = page.getByTestId('uses')
    await expect(uses).toContainText(good)
    const picture = uses.locator('.minis button').filter({ hasText: first }).locator('img')
    await picture.scrollIntoViewIfNeeded()
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => `${img.naturalWidth} ${img.currentSrc}`)).toMatch(new RegExp(`^[1-9]\\d* .*-${material}\\.webp$`))
    // The button says how many there are, and there they all are.
    const all = uses.getByRole('button', { name: /^Ver las \d+ ideas/ })
    const many = Number((await all.textContent())!.match(/\d+/))
    expect(many, material).toBeGreaterThanOrEqual(6)
    await all.click()
    await expect(page.getByTestId('idea')).toHaveCount(many)
  }
  // Of a tiny piece the three there are were already in view, so the button does not count them.
  await page.evaluate(() => localStorage.setItem('nestra-simulation', JSON.stringify({ posts: [{ id: 'own-1', material: 'mdf', w: 60, h: 40, sale: false, price: '1', place: 'x' }] })))
  await page.goto('/#/home')
  await page.reload()
  await page.goto('/#/offer/own-1')
  await expect(page.getByTestId('uses').locator('.minis img')).toHaveCount(3)
  await page.getByTestId('uses').getByRole('button', { name: 'Ver más ideas' }).click()
  await expect(page.getByTestId('idea')).toHaveCount(3)
  await page.goto('/#/shop/nobody')
  await expect(page.getByText('Ese comercio no está en la demo.')).toBeVisible()
})

test('I9: wherever PVC is cut, the page says never with a laser and why, in both languages', async ({ page }) => {
  const told = page.getByTestId('no-laser')
  const [spanish, english] = [
    'Nunca cortes PVC con láser Suelta gases tóxicos como cloro y cloruro de hidrógeno. Se corta con trincheta y regla de metal. Avisale también a quien te lo corte.',
    'Never cut PVC with a laser It gives off toxic gases such as chlorine and hydrogen chloride. It is cut with a craft knife and a metal ruler. Tell whoever cuts it for you too.',
  ]
  for (const [language, says, short] of [['es', spanish, 'Se corta con trincheta y nunca con láser.'], ['en', english, 'It is cut with a craft knife and never with a laser.']] as const) {
    // The cutting plan, a shared sheet with its cutting included, a leftover piece and Inspire.
    for (const screen of ['cut/pvc/400x300x2/1220x2440', 'sheet/pvc-four', 'offer/pvc', 'inspire/pvc-four']) {
      await page.goto(`/?lang=${language}#/${screen}`)
      await expect(told, screen).toHaveText(says)
      await expect(told, screen).toBeVisible()
    }
    // The shop that cuts it says so on each of its PVC orders and not on the cardboard one.
    await page.goto(`/?lang=${language}#/shop/papel-y-punto`)
    await expect(told).toHaveText([short, short])
    await expect(page.getByTestId('row')).toHaveCount(3)
    await page.goto(`/?lang=${language}#/compare`)
    // With them, the five of faux leather, tarpaulin and leather.
    await expect(told).toHaveText(Array(7).fill(short))
    // In Explore, its two orders and its leftover piece, and those five. With a search its group order comes too.
    await page.goto(`/?lang=${language}#/explore`)
    await expect(page.getByTestId('shop').filter({ hasText: 'Papel y Punto' }).getByTestId('no-laser')).toHaveText([short, short])
    await expect(told).toHaveText(Array(8).fill(short))
    await page.getByRole('searchbox').fill('PVC')
    await expect(told).toHaveText([short, short, short, short])
    // Nothing of the kind on another material.
    for (const screen of ['cut/acrylic/400x300x2/1220x2440', 'sheet/aluminium-four', 'sheet/acrylic-four', 'sheet/denim-four', 'inspire/aluminium-four']) {
      await page.goto(`/?lang=${language}#/${screen}`)
      await expect(page.locator('main h1')).toBeVisible()
      await expect(told, screen).toHaveCount(0)
    }
  }
  // It comes and goes with the material chosen, without loading the page again.
  await page.goto('/?lang=es#/cut')
  await expect(told).toHaveCount(0)
  await page.getByLabel('Material').selectOption('pvc')
  await expect(told).toHaveText(spanish)
  await page.getByLabel('Material').selectOption('mdf')
  await expect(told).toHaveCount(0)
})

test('I9: Inspire refuses the laser for PVC, and shows how to make each thing with a craft knife', async ({ page }) => {
  let asked = 0
  await page.route('**/api/inspire', (route) => { asked++; return route.fulfill({ json: [] }) })
  await page.goto('/?lang=es#/inspire/pvc-four')
  const wish = page.getByLabel('Escribí lo que tenés en mente')
  await wish.fill('carteles cortados con láser')
  await wish.press('Enter')
  await expect(page.getByTestId('note')).toContainText('Con láser no. El PVC suelta gases tóxicos. Cortalo con trincheta y regla de metal.')
  const sign = page.getByTestId('idea').filter({ hasText: 'Carteles para tu puesto' })
  await sign.getByText('Cómo se hace').click()
  await expect(sign.locator('ol li').first()).toHaveText('Cortá los carteles con trincheta y regla de metal.')
  await expect(sign).toContainText('Nunca lo cortes con láser porque suelta gases tóxicos.')
  // That question never reaches the AI.
  expect(asked).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  // Heat too, and a thing that is not safe gets both answers.
  for (const [asks, says] of [['¿lo puedo doblar con calor?', 'No lo calientes. El PVC puede soltar gases tóxicos.'], ['una silla cortada con láser', 'Con láser no. El PVC suelta gases tóxicos. Cortalo con trincheta y regla de metal. Eso tiene que aguantar peso y con estas piezas no es seguro.'], ['una caja para guardar comida', 'Eso toca comida y estos materiales no son aptos.']] as const) {
    await wish.fill(asks)
    await wish.press('Enter')
    await expect(page.getByTestId('note')).toContainText(says)
  }
  // The same in English, asked in the most common way.
  await page.goto('/?lang=en#/inspire/pvc-four')
  const inEnglish = page.getByLabel('Write what you have in mind')
  for (const [asks, says] of [['laser cutting', 'Not with a laser. PVC gives off toxic gases. Cut it with a craft knife and a metal ruler.'], ['can I bend it with a heat gun?', 'Do not heat it. PVC can give off toxic gases.'], ['a lunch box', 'That touches food and these materials are not safe for food.']] as const) {
    await inEnglish.fill(asks)
    await inEnglish.press('Enter')
    await expect(page.getByTestId('note')).toContainText(says)
  }
  expect(asked).toBe(0)
  // Aluminium says who cuts it and that its edges are sharp.
  await page.goto('/?lang=en#/inspire/aluminium-four')
  const number = page.getByTestId('idea').filter({ hasText: 'House number' })
  await number.getByText('How to make it').click()
  await expect(number.locator('ol li')).toHaveText([/^Ask the workshop to cut the plaque with a guillotine\.$/, /^Wear gloves and file the edges and the corners\./, /aluminium primer and outdoor enamel/])
  await expect(number).toContainText('The edges come out sharp. Wear gloves and file them.')
})

test('I9: an idea of the AI for PVC has no steps, and still says how it is cut', async ({ page }) => {
  await page.route('**/api/inspire', (route) => route.fulfill({ contentType: 'application/json', body: ideas([{ w: 200, h: 100, count: 1 }]) }))
  await page.goto('/?lang=es#/inspire/pvc-four')
  await page.getByRole('button', { name: 'Regalo' }).click()
  const card = page.getByTestId('idea').filter({ hasText: 'Idea de la IA' })
  await expect(card).toContainText('Nunca lo cortes con láser porque suelta gases tóxicos.')
  await expect(card).toContainText('Adhesivo para PVC con la ventana abierta.')
})

test('A20: a purpose no idea of this material is for still has an answer', async ({ page }) => {
  await page.goto('/#/inspire/tiles-three')
  await page.getByRole('button', { name: 'Facultad' }).click()
  await expect(page.getByTestId('note')).toContainText('Lo que sí podés hacer')
  await expect(page.getByTestId('idea')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Facultad' })).toBeEnabled()
  // Nor does common glass go with a hot mug.
  await page.goto('/#/inspire/glass-four')
  await page.getByLabel('Escribí lo que tenés en mente').fill('posavasos para el café')
  await page.getByLabel('Escribí lo que tenés en mente').press('Enter')
  await expect(page.getByTestId('note')).toContainText('Una taza muy caliente puede rajar un vidrio común.')
  await expect(page.getByTestId('idea')).toContainText('Posavasos de vidrio')
})

test('A20: Inspire is a chat that remembers what was said about this piece', async ({ page }) => {
  await page.goto('/#/inspire/tiles-three')
  await page.getByRole('button', { name: 'Regalo' }).click()
  await expect(page.locator('.says.mine')).toHaveText(['Regalo'])
  // While the first answer is on its way the send button is off, and then Enter sends nothing: wait for the answer.
  await expect(page.getByTestId('idea')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Ver ideas ✦' })).toBeEnabled()
  await page.getByLabel('Escribí lo que tenés en mente').fill('una base para mi planta')
  await page.keyboard.press('Enter')
  await expect(page.locator('.says.mine')).toHaveText(['Regalo', 'una base para mi planta'])
  await expect(page.getByTestId('idea')).toHaveCount(1)
  await expect(page.getByTestId('idea')).toContainText('Base para plantas')
  await expect(page.locator('.inspire')).toContainText('Te mostré posavasos, número para la puerta y base para plantas.')
  // Another material starts another chat.
  await page.getByRole('button', { name: 'Elegir otro material' }).click()
  await pick(page, 'Mármol')
  await expect(page.locator('.says.mine')).toHaveCount(0)
})

test('A21: a card says what is for sale and nothing else, and what to make with it is inside', async ({ page }) => {
  await page.goto('/#/explore')
  const cards = page.locator('.card')
  for (const card of await cards.all()) {
    // One picture at most, the material. What it is good for would be read as part of the sale.
    expect(await card.locator('img').count()).toBeLessThanOrEqual(1)
    await expect(card).not.toContainText(/Para (hacer )?(posavasos|organizadores|mesas|estantes)/)
  }
  for (const [name, material] of [['Eucalipto · 15 mm', 'eucalyptus'], ['Acrílico · 3 mm', 'acrylic'], ['MDF · 3 mm', 'mdf']] as const) {
    await page.goto('/#/explore')
    await cards.filter({ hasText: name }).getByRole('button').first().click()
    const uses = page.getByTestId('uses')
    const first = uses.locator('.minis button').first()
    await first.scrollIntoViewIfNeeded()
    await expect.poll(() => first.locator('img').evaluate((img: HTMLImageElement) => `${img.naturalWidth} ${img.currentSrc}`)).toMatch(new RegExp(`^[1-9]\\d* .*-${material}\\.webp$`))
    await expect(page.getByTestId('idea')).toHaveCount(0) // small until somebody asks
    await first.click()
    await uses.getByText('Cómo se hace').click()
    await expect(uses.locator('ol li')).toHaveCount(3)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await uses.getByRole('button', { name: /^Ver las \d+ ideas/ }).click()
    expect(await page.getByTestId('idea').count()).toBeGreaterThanOrEqual(6) // for that same material, without asking again
    await expect(page.locator('.inspire')).toContainText(name)
  }
  // Something glass cannot be, and a saved link to a post that was taken down: both have an answer.
  await page.goto('/#/inspire/glass-four')
  await page.getByLabel('Escribí lo que tenés en mente').fill('organizador')
  await page.getByRole('button', { name: 'Ver ideas' }).click()
  await expect(page.getByTestId('note')).toContainText('Va mejor en MDF')
  await page.goto('/#/inspire/own-1')
  await expect(page.getByText('Esa publicación ya no está.')).toBeVisible()
})

const ideas = (...pieces: { w: number; h: number; count: number }[][]) =>
  JSON.stringify({ ideas: pieces.map((p, i) => ({ titleEs: `Idea ${i}`, titleEn: `Idea ${i} en`, howEs: 'Lija.', howEn: 'Sand.', pieces: p })) })

test('A17 with an AI: its ideas appear first, and one that does not fit never does', async ({ page }) => {
  let asked: unknown
  await page.route('**/api/inspire', (route) => {
    asked = route.request().postDataJSON()
    return route.fulfill({ contentType: 'application/json', body: ideas([{ w: 5000, h: 700, count: 1 }], [{ w: 200, h: 100, count: 1 }], [{ w: 100, h: 80, count: 2 }], [{ w: 90, h: 90, count: 1 }]) })
  })
  await page.goto('/#/inspire')
  await pick(page, 'MDF')
  await page.getByRole('button', { name: 'Un sobrante mío' }).click()
  await page.getByRole('button', { name: 'Ver ideas' }).click()
  await expect(page.getByText('Idea de la IA')).toHaveCount(3)
  await expect(page.getByText('Idea 0')).toHaveCount(0)
  expect(asked).toEqual({ material: 'mdf', w: 300, h: 200, noCuts: false })
  // The ideas were for that size: with another one they go away and ours are there.
  await page.getByLabel('Ancho (mm)').fill('200')
  await expect(page.getByText('Idea de la IA')).toHaveCount(0)
  await expect(page.locator('.inspire')).toContainText('Son ideas de nuestra lista.')
})

test('I5: the picture of an idea is made only when asked, says it is a concept, and may fail', async ({ page }) => {
  const one = (name: string) => ({ ai: true, title: [name, `${name} en`], how: ['Lija.', 'Sand.'], versions: [], seal: name })
  let pictures = 0
  await page.route('**/api/inspire', (route) => route.fulfill({ json: [one('Buena'), one('Mala')] }))
  await page.route('**/api/picture?*', (route) => {
    pictures++
    return route.request().url().includes('Mala') ? route.fulfill({ status: 429 }) : route.fulfill({ path: 'public/preview.png' })
  })
  await page.goto('/#/inspire')
  await pick(page, 'MDF')
  await page.getByRole('button', { name: 'Un sobrante mío' }).click()
  await page.getByRole('button', { name: 'Ver ideas' }).click()
  await expect(page.getByTestId('idea')).toHaveCount(3)
  // The third is a written one: it has no picture to ask for.
  await expect(page.getByRole('button', { name: 'Ver cómo quedaría' })).toHaveCount(2)
  expect(pictures).toBe(0)
  await page.getByRole('button', { name: 'Ver cómo quedaría' }).first().click()
  await expect(page.getByRole('img', { name: 'Buena' })).toBeVisible()
  await expect(page.getByText('Idea conceptual hecha con IA')).toBeVisible()
  await page.getByRole('button', { name: 'Ver cómo quedaría' }).click()
  await expect(page.getByRole('alert')).toContainText('no pudimos hacer la imagen')
  expect(pictures).toBe(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.getByTestId('idea').first().screenshot({ path: 'test-results/picture.png' })
})

test('W1: the home compares a loose piece with a shared sheet and leads to the open spot', async ({ page }) => {
  await page.goto('/')
  const savings = page.getByTestId('savings')
  // The shared sheet, and what it gains by joining a larger order.
  for (const text of ['entre 4', '$ 36.278', '$ 29.534', '$ 27.016', '26 % menos']) await expect(savings).toContainText(text)
  await savings.getByRole('button', { name: 'MDF 18 mm' }).click()
  await expect(savings).toContainText('18 % menos')
  await savings.getByRole('button', { name: 'Tomar este lugar' }).click()
  await expect(page.getByTestId('units')).toHaveText('4')
})

test('W2: she always sees who has her money', async ({ page }) => {
  await page.goto('/#/last-spot')
  const holds = page.getByTestId('holds')
  await expect(holds).toContainText('La tenés vos. Todavía no pusiste nada.')
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  // Nothing is on Stellar here, so it says what the program would hold.
  await expect(holds).toContainText('En la versión que usa Stellar un programa tendría apartados tus 20,00 USDC.')
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  // Closing and getting the change back are two steps, and between them the page says why.
  const why = page.getByText('Son dos pasos porque cerrar fija el precio para todos y recuperar mueve solo tu plata.')
  await expect(why).toHaveCount(0)
  for (const [button, text] of [['Cerrar la compra', '5,32 USDC que ya podrías recuperar'], ['Recuperar 5,32', 'ya tendrías de vuelta tus 5,32'], ['Simular aviso', 'guardaría 14,68'], ['Ya lo retiré', 'No quedaría nada tuyo']] as const) {
    await page.getByRole('button', { name: button }).click()
    await expect(holds).toContainText(text)
    await expect(why).toHaveCount(button === 'Cerrar la compra' ? 1 : 0)
  }
  await holds.getByText('¿Quién la puede mover?').click()
  await expect(holds).toContainText('el árbitro es el equipo de NESTRA')
  await expect(holds).toContainText('Estas son las reglas de la versión que usa Stellar.')
})

test('E5: she can report a problem instead of confirming, and then solve it', async ({ page }) => {
  await page.goto('/#/last-spot')
  for (const button of ['Depositar 20,00', 'Ver mi compra', 'Cerrar la compra', 'Recuperar 5,32', 'Simular aviso del comercio']) await page.getByRole('button', { name: button }).click()
  // Saying no to the question changes nothing.
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('button', { name: 'Hay un problema' }).click()
  await expect(page.getByRole('button', { name: 'Ya lo retiré', exact: true })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Hay un problema' }).click()
  await expect(page.getByText('Avisaste un problema.')).toBeVisible()
  await expect(page.getByTestId('holds')).toContainText('El árbitro solo podría pagarle al comercio o devolverte la plata')
  await page.getByRole('button', { name: 'Se resolvió y ya lo retiré' }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
})

test('W4: the sheet has a link, a WhatsApp message and a QR', async ({ page }) => {
  await page.goto('/#/last-spot')
  await page.getByText('Compartir esta placa').click()
  // It opens in the language of who sends it. Nobody asked for the simulation here, so it does not say so.
  const link = new URL('/?lang=es#/last-spot', page.url()).href
  const message = new URL((await page.getByRole('link', { name: 'WhatsApp' }).getAttribute('href'))!).searchParams.get('text')!
  expect(message.endsWith(link)).toBe(true)
  for (const part of ['14,68', '22,00', '43,68', '40,56', 'Falta 1 persona']) expect(message).toContain(part)
  await expect(page.locator('.qr')).toBeVisible()
  // Read from the picture itself, like the camera of a phone.
  const { pixels, side } = await page.locator('.qr').evaluate((qr: HTMLImageElement) => {
    const side = 300
    const paper = Object.assign(document.createElement('canvas'), { width: side, height: side }).getContext('2d')!
    paper.drawImage(qr, 0, 0, side, side)
    return { side, pixels: [...paper.getImageData(0, 0, side, side).data] }
  })
  expect(jsQR(new Uint8ClampedArray(pixels), side, side)?.data).toBe(link)
  const head = await (await page.request.get('/')).text()
  expect(head).toMatch(/og:image" content="https:\/\/[^"]+\/preview\.png"/)
  expect(head).not.toContain('%SITE%')
  for (const icon of ['/nestra-isotype.svg', '/nestra-isotype-48.png', '/nestra-isotype-180.png']) {
    expect(head).toContain(`href="${icon}"`)
    expect((await page.request.get(icon)).headers()['content-type'], icon).toMatch(/^image\//)
  }
  expect((await page.request.get('/preview.png')).headers()['content-type']).toBe('image/png')
})

test('W5: the visitor makes it fail and the money comes back', async ({ page }) => {
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: '¿Y si algo sale mal?' }).click()
  await page.getByRole('button', { name: 'Que el comercio no entregue' }).click()
  await expect(page.getByText('Volvieron a vos 20,00 USDC. El comercio no cobró.')).toBeVisible()
  await page.getByRole('button', { name: 'Que no se complete el grupo' }).click()
  await expect(page.getByText('Volvieron a Sarah 58,00 USDC.')).toBeVisible()
  await expect(page.getByText('Volvieron a Mike 32,00 USDC.')).toBeVisible()
})

/** The lines of the judge mode, as the simulation tells them. */
const RUN_LINES = [
  'Emily tiene una cuenta de prueba con 20,00 USDC. Queda un lugar en la placa.', 'Emily depositó 20,00 USDC.',
  'La placa se completó. El precio por placa bajó de 43,68 USDC a 40,56 USDC para todos.', 'La compra se cerró a 40,56 USDC por placa.',
  'Volvieron a Emily 5,32 USDC. Su pieza cuesta 14,68 USDC.', 'El comercio avisó que está listo. Es un programa nuestro y todavía no cobró.',
  'Emily confirmó el retiro. El comercio y el taller cobraron 13,56 USDC.', 'Emily depositó 20,00 USDC en otra compra. El plazo es de segundos.',
  'Venció el plazo y el comercio no entregó.', 'Volvieron a Emily 20,00 USDC, todo lo que puso. El comercio no cobró.',
]

test('W12: one tap plays a whole purchase and one that fails, line by line, and leaves the visitor’s own alone', async ({ page }) => {
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  const saved = () => page.evaluate(() => localStorage.getItem('nestra-simulation'))
  const before = await saved()
  await page.getByRole('contentinfo').getByRole('link', { name: 'Para el jurado' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Miralo funcionar solo' })).toBeFocused()
  const start = page.locator('.run .cta')
  // Who taps and whose the others are is read before the button, and nothing starts by itself.
  const who = page.getByText('Los toques los hace un programa y no una persona. El comercio, el taller y los otros compradores son nuestros y automáticos.')
  expect((await who.boundingBox())!.y).toBeLessThan((await start.boundingBox())!.y)
  await expect(start).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('Tarda más o menos un minuto')).toHaveCount(0)
  const lines = page.getByTestId('run').locator('li')
  await expect(lines).toHaveCount(0)

  // A screen reader hears each line once: it is added once, whole, and never written again.
  await page.getByTestId('run').evaluate((run) => {
    const heard: string[] = []
    Object.assign(window, { heard })
    new MutationObserver((changes) => {
      for (const { type, addedNodes, removedNodes } of changes) {
        if (type === 'characterData' || removedNodes.length) heard.push('changed')
        for (const one of addedNodes) heard.push(...(one instanceof HTMLOListElement ? [...one.children] : [one]).map((part) => part.textContent!.replaceAll('\u00a0', ' ').trim()))
      }
    }).observe(run, { childList: true, characterData: true, subtree: true })
  })
  // With the keyboard, and the focus stays where it was.
  await start.focus()
  await page.keyboard.press('Enter')
  await expect(start).toHaveText('Está pasando…')
  await expect(page.getByTestId('doing')).toHaveText('Paso 1 de 10 · Preparando una compra de prueba…')
  await page.keyboard.press('Enter') // while it runs it does not start another one
  await expect(page.getByTestId('doing')).toHaveText('Paso 9 de 10 · Esperando que venza el plazo para pedir la devolución…')
  await expect(lines).toHaveText(RUN_LINES)
  await expect(start).toHaveText('Verlo otra vez')
  await expect(start).toBeFocused()
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([...RUN_LINES.slice(0, 7), 'Ahora una que falla', ...RUN_LINES.slice(7)])
  // The last line arrives at the foot of a small phone without scrolling.
  await expect(lines.last()).toBeInViewport({ ratio: 1 })
  await expect(start).toBeInViewport({ ratio: 1 })

  // Nothing was on Stellar, so there is nothing to link, and the foot of the page says what this is.
  await expect(page.locator('main').getByRole('link')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText('Red de prueba de Stellar')
  await expect(page.getByRole('contentinfo')).toContainText('Simulación en tu navegador · Sin dinero real')
  await expect(page.getByTestId('doing')).toHaveCount(0)
  expect(await saved()).toBe(before)
})

test('W12: the run goes on while the visitor looks at something else, fits on a phone and never moves whoever is reading', async ({ page }) => {
  await page.goto('/?lang=en#/judge')
  const lines = page.getByTestId('run').locator('li')
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(lines).not.toHaveCount(0)
  await page.getByRole('link', { name: 'Glossary' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Glossary' })).toBeVisible()
  await page.goBack()
  // The same run, not a new one: its button is still busy and the lines go on from where they were.
  await expect(page.getByRole('button', { name: 'In progress…' })).toBeVisible()
  await expect(lines).not.toHaveCount(0)
  await page.evaluate(() => scrollTo(0, 0))
  await expect(lines).toHaveCount(10)
  await expect(page.getByRole('heading', { level: 2, name: 'Now one that fails' })).toBeVisible()
  await expect(lines.nth(2)).toHaveText('The sheet filled up. The price per sheet went from 43.68 USDC to 40.56 USDC for everyone.')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  // Again, from the start. Whoever scrolls up to read stays there. Two taps in the same instant, as a program makes them, start one run.
  const again = page.getByRole('button', { name: 'Watch it again' })
  await again.evaluate((button: HTMLButtonElement) => { button.click(); button.click() })
  await expect(lines).toHaveCount(1)
  await page.evaluate(() => scrollTo(0, 0))
  // The other language is another region, so a screen reader does not hear again the lines that were already there.
  const region = await page.getByTestId('run').elementHandle()
  await page.getByRole('button', { name: /Ver en español/ }).click()
  await expect(lines.first()).toHaveText(RUN_LINES[0]!)
  expect(await region!.evaluate((old) => old.isConnected)).toBe(false)
  await expect(again).toHaveCount(0)
  await expect(lines).toHaveText(RUN_LINES)
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.waitForTimeout(1500)
  await expect(lines).toHaveCount(10)
})

test('W13: in the simulation the page says that cheating proves nothing, and shows no answer', async ({ page }) => {
  await page.goto('/#/judge')
  await page.locator('main').getByRole('button', { name: 'Intentá hacer trampa' }).click()
  const title = page.getByRole('heading', { level: 1, name: 'Intentá hacer trampa' })
  await expect(title).toBeFocused()
  const main = page.locator('main')
  await expect(main).toContainText('Esto es una simulación y acá hacer trampa no prueba nada. El que tiene que decir que no es el contrato de verdad.')
  await expect(main.locator('li')).toHaveText([
    'Quedarte con el lugar de otra persona', 'Tomar el lugar libre pagando 1,00 USDC en vez de 20,00 USDC', 'Pagar con la plata de alguien que no firmó',
    'Cobrar dos veces la misma devolución', 'Hacer que el comercio cobre dos veces el mismo pedido', 'Cerrar la compra antes de su fecha',
  ])
  await expect(main).toContainText('node scripts/judge.mjs')
  // Nothing to tap but the way back, and no no that nobody said.
  await expect(main.getByRole('button')).toHaveText(['← Volver'])
  await expect(main).not.toContainText(/El contrato dijo que no|Error \d|preguntas van al contrato/)
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  // The other two ways in.
  await page.goto('/#/what-if')
  await main.getByRole('button', { name: 'Intentá hacer trampa' }).click()
  await expect(title).toBeVisible()
  await page.goto('/#/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Intentá hacer trampa' }).click()
  await expect(title).toBeVisible()
})

test('A18: a part dragged onto another, or out of the sheet, is refused', async ({ page }) => {
  await page.goto('/#/what-if')
  const panel = page.getByTestId('OnTop')
  const check = panel.getByRole('button', { name: 'Revisar el plano' })
  await check.click()
  await expect(panel).toContainText('Plano aprobado')
  // The piece is theirs, and what can be dragged says it is a group and not a picture.
  await expect(panel.getByRole('group', { name: /^Plano de la placa de 1200 × 800 mm\. .*Vos 460 × 304 mm/ })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Encimar tu pieza con la de Mike' })).toBeVisible()
  const emily = panel.getByText('Vos', { exact: true })
  const drag = async (dx: number, dy: number) => {
    await emily.scrollIntoViewIfNeeded()
    const box = (await emily.boundingBox())!
    await page.mouse.move(box.x + 20, box.y + 20)
    await page.mouse.down()
    await page.mouse.move(box.x + 20 + dx, box.y + 20 + dy, { steps: 4 })
    await page.mouse.up()
  }
  await drag(0, -50)
  await expect(panel).not.toContainText('Plano aprobado')
  await check.click()
  await expect(panel).toContainText('Plano rechazado. Dos piezas se pisan')
  await panel.getByRole('button', { name: 'Volver al plano original' }).click()
  await drag(200, 0)
  await check.click()
  await expect(panel).toContainText('Plano rechazado. Una pieza se sale')
  await expect(panel).toContainText('En esta simulación lo revisa la página')
  await panel.screenshot({ path: 'test-results/ontop.png' })
})

test('W6: it opens in English whatever the browser speaks, and a link can choose', async ({ browser }) => {
  for (const [locale, address, lang] of [['es-AR', '/', 'en'], ['en-US', '/', 'en'], ['pt-BR', '/', 'en'], ['es-AR', '/?lang=en', 'en'], ['es-AR', '/?lang=es', 'es'], ['en-US', '/?lang=es', 'es']]) {
    // Nobody chose a language before.
    const context = await browser.newContext({ locale, storageState: { cookies: [], origins: [] } })
    const page = await context.newPage()
    await page.goto(address!)
    await expect(page.locator('html')).toHaveAttribute('lang', lang!)
    await expect(page.locator('h1')).toContainText(lang === 'es' ? 'Comprá lo justo' : 'Buy what you need')
    await context.close()
  }
})

test('W6: the language somebody chose stays, even over the link they came with', async ({ page }) => {
  await page.goto('/?lang=es')
  await expect(page).toHaveTitle('NESTRA · Comprá entre varios y pagá solo tu parte')
  await page.getByRole('button', { name: 'View in English' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: 'Cut', exact: true }).click()
  await expect(page).toHaveTitle('Cut plan · NESTRA')
  // Whoever does not use a mouse starts at the new screen.
  await expect(page.getByRole('heading', { name: 'Cut plan' })).toBeFocused()
  // Changing the language also changes the address, and Back still goes back.
  await page.goto('/?lang=es#/explore')
  await page.getByRole('button', { name: 'Cortes', exact: true }).click()
  await page.getByRole('button', { name: 'View in English' }).click()
  await page.goBack()
  await expect(page).toHaveTitle('Explore materials · NESTRA')
  // That address asked for the language they left, so it no longer does.
  await expect(page).not.toHaveURL(/lang=/)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('the foot of the page leads to the video and the code', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Código' })).toHaveAttribute('href', 'https://github.com/jfacundoayala/nestra')
  const video = page.getByRole('link', { name: 'Video' })
  for (const language of ['es', 'en']) {
    if (language === 'en') await page.getByRole('button', { name: 'View in English' }).click()
    await expect(video).toHaveAttribute('href', `/video/nestra-demo-${language}.mp4`)
    expect((await page.request.head((await video.getAttribute('href'))!)).headers()['content-type']).toBe('video/mp4')
  }
})

test('W10: a cut plan travels in its link', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not let a test read the clipboard')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/#/cut')
  await page.getByLabel('Material').selectOption('acrylic')
  await page.getByLabel('Ancho').first().fill('300')
  await page.getByLabel('Cant.').last().fill('2')
  await page.getByLabel('Permitir giro').check()
  await part(page, 'Compartir placa')
  await page.getByRole('button', { name: 'Copiar un link a este dibujo' }).click()
  await expect(page.getByRole('status')).toHaveText('Enlace copiado ✓')
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toMatch(/\/\?lang=es#\/cut\/acrylic\/300x760,460x456,460x304x2\/turn$/)
  // What was copied is that plan, and not the next one.
  await part(page, 'Piezas')
  await page.getByLabel('Permitir giro').uncheck()
  await expect(page.getByRole('status')).toHaveText('')
  const other = await context.newPage()
  await other.goto(link)
  await expect(other.getByLabel('Material')).toHaveValue('acrylic')
  await expect(other.getByLabel('Ancho').first()).toHaveValue('300')
  await expect(other.getByLabel('Permitir giro')).toBeChecked()
  // It came from somebody else, so it says that nothing was reserved or paid.
  const sent = other.getByTestId('from-link')
  await expect(sent).toHaveText('Este plan vino en un link. Cambialo como quieras. Abrirlo no reservó ni pagó nada.')
  await other.goto(link.replace('lang=es', 'lang=en'))
  await expect(sent).toHaveText('This plan came in a link. Change it as you like. Opening it did not reserve or pay for anything.')
  await other.goto(link)
  // Their own plan and the one of the demo need no notice.
  await expect(page.getByTestId('from-link')).toHaveCount(0)
  await other.goto('/#/cut/mdf/690x760,460x456,460x304')
  await expect(other.locator('.preview .plan')).toBeVisible()
  await expect(sent).toHaveCount(0)
  await other.goto('/#/cut/gold/1x1')
  await expect(other.getByRole('status')).toContainText('no trae un plan')
  await other.getByRole('button', { name: 'View in English' }).click()
  await expect(other.getByRole('status')).toContainText('We could not read a plan')
})

test('the cut plan follows the sheet somebody chooses, and its link too', async ({ page, context }) => {
  await page.goto('/#/cut')
  // Nothing changed: the sheet of the demo, as before.
  await expect(page.getByLabel('Medida de la placa')).toHaveValue('demo')
  await expect(page.getByText('Es la placa de ejemplo de la demo. No sale de un comercio.')).toBeVisible()
  await expect(page.getByText('Cotas en mm · Margen y separación de 10 mm')).toBeVisible()
  await expect(page.getByTestId('cut-by-shop')).toHaveCount(0)
  await expect(page.locator('.preview .big')).toHaveText('91,0 %')
  await part(page, 'Compartir placa')
  await expect(page.getByRole('button', { name: 'Ver el último lugar' })).toBeVisible()
  await part(page, 'Piezas')
  // A published sheet is larger, so the same pieces cover less of it.
  await page.getByLabel('Medida de la placa').selectOption({ label: 'MDF 5,5 mm · 1830 × 2600 mm' })
  await expect(page.getByText('Medida que publica Sodimac en su web para MDF 5,5 mm. El material que elegiste no es ese. Confirmá con tu comercio que venga en esta medida.')).toBeVisible()
  // A size published for a material of the list brings that material. One for another product never changes it.
  await expect(page.getByLabel('Material')).toHaveValue('mdf')
  await page.getByLabel('Medida de la placa').selectOption('acrylic')
  await expect(page.getByLabel('Material')).toHaveValue('acrylic')
  await expect(page.getByText('Medida que publica Mayorista de Acrílicos en su web para Acrílico 3 mm.')).toBeVisible()
  await expect(page.getByText('El material que elegiste no es ese.')).toHaveCount(0)
  await page.getByLabel('Medida de la placa').selectOption('board-18')
  await expect(page.getByLabel('Material')).toHaveValue('melamine')
  await expect(page.getByText('El material que elegiste no es ese.')).toHaveCount(0)
  await page.getByLabel('Material').selectOption('mdf')
  await expect(page.getByText('El material que elegiste no es ese.')).toBeVisible()
  // Aluminium and PVC come in the sheets two other shops publish.
  await page.getByLabel('Medida de la placa').selectOption({ label: 'Chapa de aluminio 1 mm · 1000 × 2000 mm' })
  await expect(page.getByLabel('Material')).toHaveValue('aluminium')
  await expect(page.getByText('Medida que publica Alumina Argentina en su web para Chapa de aluminio 1 mm.')).toBeVisible()
  // The sheet is drawn as the metal it is, and who cuts it is said.
  await expect(page.locator('.preview .plan')).toHaveClass(/\baluminium\b/)
  await expect(page.getByTestId('cut-by-shop')).toContainText('Los cortes los hace el taller con guillotina. Los bordes quedan filosos.')
  await page.getByLabel('Medida de la placa').selectOption({ label: 'PVC espumado 3 mm · 1220 × 2440 mm' })
  await expect(page.getByLabel('Material')).toHaveValue('pvc')
  await expect(page.getByText('Medida que publica Polgraf en su web para PVC espumado 3 mm.')).toBeVisible()
  await expect(page.locator('.preview .plan')).toHaveClass(/\bpvc\b/)
  await expect(page.getByTestId('cut-by-shop')).toHaveCount(0)
  // Acrylic measures the same, so changing the material changes the shop and not the sheet.
  await page.getByLabel('Material').selectOption('acrylic')
  await expect(page.getByLabel('Medida de la placa')).toHaveValue('acrylic')
  await expect(page.getByText('El material que elegiste no es ese.')).toHaveCount(0)
  await page.getByLabel('Material').selectOption('mdf')
  await page.getByLabel('Medida de la placa').selectOption('mdf-5')
  await expect(page.getByLabel('Material')).toHaveValue('mdf')
  await expect(page.locator('.preview .big')).toHaveText('18,4 %')
  await part(page, 'Compartir placa')
  await expect(page.getByRole('button', { name: 'Ver el último lugar' })).toHaveCount(0)
  await part(page, 'Piezas')
  await expect(page.locator('.preview .plan')).toHaveAttribute('style', /aspect-ratio: 0\.70/)
  // Any other sheet, typed. The largest piece fits in it only when turned.
  await page.getByLabel('Medida de la placa').selectOption('other')
  await page.getByLabel('Ancho de la placa').fill('2000')
  await page.getByLabel('Alto de la placa').fill('720')
  await expect(page.getByText('Entra si permitís girar las piezas.')).toBeVisible()
  await page.getByLabel('Permitir giro').check()
  await expect(page.locator('.preview .big')).toHaveText('60,7 %')
  // The fields carry the real limits, and what is wrong is said next to them.
  const width = page.getByLabel('Ancho de la placa')
  await expect(width).toHaveAttribute('min', '100')
  await expect(width).toHaveAttribute('max', '5000')
  await expect(width).not.toHaveAttribute('aria-invalid')
  await width.fill('50')
  await expect(page.locator('#sheet-wrong')).toHaveText('La placa tiene que medir entre 100 y 5000 mm por lado.')
  for (const field of [width, page.getByLabel('Alto de la placa')]) {
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription(/^Cargá la medida que publica tu comercio\. De 100 a 5000 mm por lado\. La placa tiene que medir entre 100 y 5000 mm por lado\.$/)
  }
  await expect(page.getByText('Corregí la medida de la placa para ver el plano.')).toBeVisible()
  await part(page, 'Compartir placa')
  await expect(page.getByRole('button', { name: 'Copiar un link a este dibujo' })).toBeDisabled()
  await part(page, 'Piezas')
  // A sheet too long for its width has a plan nobody could read, so it is refused too.
  await width.fill('4500')
  await expect(page.locator('#sheet-wrong')).toHaveText('El lado largo puede medir hasta 6 veces el corto. Con más no se puede leer el plano.')
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  await width.fill('4320')
  await expect(page.locator('#sheet-wrong')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  // The link brings the sheet. One from before opens on the sheet of the demo.
  const other = await context.newPage()
  await other.goto('/#/cut/mdf/900x1285x4/1830x2750')
  await expect(other.getByLabel('Medida de la placa')).toHaveValue('board-18')
  await expect(other.locator('.preview .plan').locator('.piece')).toHaveCount(4)
  await other.goto('/#/cut/pvc/400x300x2/1220x2440')
  await expect(other.getByLabel('Medida de la placa')).toHaveValue('pvc')
  await other.goto('/#/cut/mdf/900x1285x4/2000x3000')
  await expect(other.getByLabel('Ancho de la placa')).toHaveValue('2000')
  await other.goto('/#/cut/mdf/690x760,460x456,460x304')
  await expect(other.getByLabel('Medida de la placa')).toHaveValue('demo')
  await expect(other.locator('.preview .big')).toHaveText('91,0 %')
})

test('S1: the shop sees its side of the same purchase, and says from there that it is ready', async ({ page }) => {
  const seller = () => page.getByRole('button', { name: 'Ver el lado del comercio' }).click()
  const collects = (who: string) => page.getByTestId(`collects-${who}`)
  await page.goto('/')
  // Before the last spot: four sheets, and what the fifth adds.
  await seller()
  await expect(page.getByRole('heading', { level: 1, name: 'Lado del comercio' })).toBeVisible()
  await expect(page.getByText('Ejemplo con un comercio, un taller y personas inventados.', { exact: true })).toBeVisible()
  await expect(page.getByText('Hay 4 placas pedidas. En la versión que usa Stellar el programa ya guardaría 264,72 USDC.')).toBeVisible()
  await expect(page.getByText('Falta un lugar para vender la quinta. Con ese lugar el comercio pasa de 161,28 USDC a 187,20 USDC.')).toBeVisible()
  await expect(collects('workshop')).toContainText('0,00 USDCLa placa compartida todavía no está completa')
  await expect(page.getByTestId('buyer-emily')).toContainText('Lugar libre')
  await expect(page.getByTestId('buyer-emily')).toContainText('todavía nadie')
  await page.getByRole('button', { name: 'Ver el último lugar' }).click()
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await seller()
  await expect(page.getByText('Las 5 placas están pedidas. En la versión que usa Stellar el programa ya guardaría 284,72 USDC antes de cortar.')).toBeVisible()
  await expect(page.getByText('243,36 USDC son de la compra y 41,36 USDC vuelven a quienes pusieron de más.')).toBeVisible()
  for (const [who, sum] of [['shop', '187,20'], ['workshop', '37,44'], ['nestra', '18,72']] as const) await expect(collects(who)).toContainText(`${sum} USDCSi se cierra así`)
  for (const part of ['14,68', '5,99', '7,56', '1,13']) await expect(page.getByTestId('your-part')).toContainText(`${part} USDC`)
  await expect(page.getByTestId('buyer-signShop')).toContainText('87,36 USDCApartado')
  await expect(page.getByTestId('buyer-emily')).toContainText('Vos')
  for (const fact of ['Precio desde 5 placas39,00 USDC', 'Máximo por persona2 placas', 'EntregaHasta 7 días después de la fecha de cierre publicada', 'Servicio de NESTRA4 % de cada lado']) await expect(page.locator('.facts')).toContainText(fact)
  // The shop cannot say it is ready before the purchase closes.
  await expect(page.getByRole('button', { name: 'Simular aviso del comercio' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  await page.getByRole('button', { name: 'Cerrar la compra' }).click()
  await page.getByRole('button', { name: 'Recuperar 5,32' }).click()
  await seller()
  await expect(page.getByText('Compra cerrada. En la versión que usa Stellar el programa guardaría 279,40 USDC mientras se preparan los pedidos.')).toBeVisible()
  await expect(collects('shop')).toContainText('187,20 USDCPor cobrar')
  // With the keyboard, and the focus goes on to what changed.
  await page.getByRole('button', { name: 'Simular aviso del comercio' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Listo para retirar. En la versión que usa Stellar el programa guardaría 279,40 USDC hasta que cada persona retire.')).toBeVisible()
  await expect(page.locator('.say:focus')).toHaveCount(1)
  await expect(page.getByRole('listitem').filter({ hasText: 'Listo para retirar' })).toHaveAttribute('aria-current', 'step')
  // A problem puts only that part on hold.
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Hay un problema' }).click()
  await seller()
  await expect(page.getByText('Alguien avisó un problema. Solo esa parte queda en espera.')).toBeVisible()
  await expect(collects('shop')).toContainText('187,20 USDCPor cobrar 181,21 USDCEn espera 5,99 USDC')
  await expect(page.getByTestId('buyer-emily')).toContainText('20,00 USDCEn espera')
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  await page.getByRole('button', { name: 'Se resolvió y ya lo retiré' }).click()
  await seller()
  await expect(page.getByText('Listo. Cobraron el comercio y el taller.')).toBeVisible()
  await expect(collects('shop')).toContainText('187,20 USDCCobró')
  await expect(collects('workshop')).toContainText('37,44 USDCCobró')
  await expect(collects('nestra')).toContainText('18,72 USDCApartado en el programa')
  await expect(page.getByTestId('buyer-signShop')).toContainText('Pagó 81,12 USDC')
  await expect(page.getByRole('listitem').filter({ hasText: 'Cobrado' })).toHaveAttribute('aria-current', 'step')
  // A simulation has nothing to prove and nothing to read again.
  await expect(page.locator('.proofs')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Actualizar' })).toHaveCount(0)
  // The same in English, and with the letters at twice the size nothing sticks out.
  await page.getByRole('button', { name: /View in English/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The shop’s side' })).toBeVisible()
  await expect(page.getByText('Simulation in your browser · No real money')).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('S1: the shop of the demo leads to its side, and a made-up shop without a purchase does not', async ({ page }) => {
  await page.goto('/#/shop/taller-norte')
  await page.getByRole('button', { name: 'Ver el lado del comercio' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Lado del comercio' })).toBeVisible()
  // Back goes to where she was, not always to the purchase.
  await page.getByRole('button', { name: '← Volver' }).click()
  await expect(page).toHaveURL(/#\/shop\/taller-norte$/)
  await page.goto('/#/shop/dos-tablas')
  await expect(page.locator('main h1')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ver el lado del comercio' })).toHaveCount(0)
})

test('S1: a link straight to the shop\'s side goes back to the last spot, and the simulation claims nothing it has not', async ({ page }) => {
  await page.goto('/#/seller')
  // The time to deliver counts from the date the shop posted, as the contract does.
  await expect(page.locator('.facts')).toContainText('EntregaHasta 7 días después de la fecha de cierre publicada')
  await expect(page.getByRole('heading', { level: 2, name: 'Lo que publicó el comercio' })).toBeVisible()
  // Nobody is paid just because time passed: somebody has to ask.
  await expect(page.getByText('Si alguien no dice nada, al terminar el plazo para avisar un problema cualquiera puede pedir ese pago.')).toBeVisible()
  // There is no test money to give back in a simulation.
  await expect(page.getByText('En la demo las otras personas son automáticas. El comercio y el taller también.')).toBeVisible()
  await expect(page.getByText('Su plata de prueba vuelve')).toHaveCount(0)
  expect((await page.getByRole('button', { name: 'Ver el último lugar' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await page.getByRole('button', { name: '← Volver' }).click()
  await expect(page).toHaveURL(/#\/last-spot$/)
  for (const name of ['Depositar 20,00', 'Ver mi compra']) await page.getByRole('button', { name }).click()
  expect((await page.getByRole('button', { name: 'Ver el lado del comercio' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  // A purchase that came undone, as the browser keeps it: nobody collects, so the screen does not say who collects or when.
  await page.evaluate(() => localStorage.setItem('nestra-simulation', JSON.stringify({ step: 'undone' })))
  await page.goto('/#/seller')
  await page.reload()
  await expect(page.getByText('Esta compra se deshizo. Nadie cobra y la plata vuelve a quienes compraron.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Quién cobra y cuándo' })).toHaveCount(0)
  await expect(page.getByText('Cobran cuando cada persona confirma que retiró.')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Simular aviso del comercio' })).toHaveCount(0)
  await expect(page.getByTestId('buyer-signShop')).toContainText('Se le devuelve todo')
})

test('A12: on a 320 px phone the four steps stay in one row with their words whole', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/#/last-spot')
  for (const name of ['Depositar 20,00', 'Ver mi compra']) await page.getByRole('button', { name }).click()
  for (const screen of ['purchase', 'seller']) {
    await page.evaluate((to) => { location.hash = `/${to}` }, screen)
    await expect(page.locator('.steps li')).toHaveCount(4)
    const steps = await page.locator('.steps li').evaluateAll((all) => all.map((one) => ({ top: one.getBoundingClientRect().top, cut: one.scrollWidth - one.clientWidth })))
    expect(new Set(steps.map(({ top }) => top)).size, screen).toBe(1)
    for (const { cut } of steps) expect(cut, screen).toBeLessThanOrEqual(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0)
  }
})

/** Each screen of the visit, with buttons, from paying in to having the piece. */
const VISIT = ['Depositar 20,00', 'Ver mi compra', 'Cerrar la compra', 'Recuperar 5,32', 'Simular aviso del comercio', 'Ya lo retiré']

test('W8: two tabs of the same browser show the same purchase, and none erases what the other did', async ({ page, context }) => {
  const other = await context.newPage()
  await page.goto('/#/explore')
  await other.goto('/#/explore')
  await page.getByRole('button', { name: /^Favorito: / }).nth(0).click()
  await other.getByRole('button', { name: /^Favorito: / }).nth(1).click()
  for (const tab of [page, other]) for (const n of [0, 1]) await expect(tab.getByRole('button', { name: /^Favorito: / }).nth(n)).toHaveAttribute('aria-pressed', 'true')
  for (const tab of [page, other]) await tab.goto('/#/last-spot')
  await page.getByRole('button', { name: VISIT[0] }).click()
  await other.getByRole('button', { name: VISIT[1] }).click()
  await other.getByRole('button', { name: VISIT[2] }).click()
  await page.goto('/#/purchase')
  await expect(page.getByText('Tu precio final es 14,68 USDC.')).toBeVisible()
})

test('W11: the page explains its own words, in both languages', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Glosario' }).click()
  await expect(page.getByRole('term').filter({ hasText: 'Placa compartida' })).toBeVisible()
  await page.getByRole('button', { name: /View in English/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Glossary' })).toBeVisible()
  await expect(page.getByRole('term').filter({ hasText: 'Shared sheet' })).toBeVisible()
  await expect(page.getByRole('definition')).toHaveCount(await page.getByRole('term').count())
})

test('W8: a browser that keeps nothing can still do the whole visit', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError') } }))
  await page.goto('/?lang=es#/last-spot')
  for (const name of VISIT) await page.getByRole('button', { name, exact: name === VISIT[5] }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
})

test('W8: a screen that breaks says so in both languages, and there is a way out', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('nestra-simulation', JSON.stringify({ posts: [{ id: 'own-1', material: 'mdf', w: 1, h: 1, sale: true, price: 'not a price', place: 'x' }] })))
  await page.goto('/?broken#/explore')
  await expect(page.getByRole('alert')).toContainText('Algo falló en esta pantalla')
  await expect(page.getByRole('alert')).toContainText('Something went wrong on this screen')
  await page.getByRole('button', { name: 'Empezar otra vez' }).click()
  await page.getByRole('button', { name: 'Probá la demo' }).click()
  await expect(page.getByText('¡Último lugar!')).toBeVisible()
})

test('W8: if the program of the page does not arrive, the page is not left blank', async ({ page }) => {
  await page.route(/main\.tsx|assets\/.*\.js/, (route) => route.abort())
  await page.goto('/#/last-spot')
  await expect(page.getByText('NESTRA no terminó de cargar.')).toBeVisible()
  await page.unrouteAll()
  await page.reload()
  await expect(page.getByRole('heading', { name: '¡Último lugar!' })).toBeVisible()
  await expect(page.getByText('NESTRA no terminó de cargar.')).toHaveCount(0)
})

test('a price can have cents, and one out of range breaks nothing', async ({ page }) => {
  await page.goto('/#/post')
  await page.getByLabel('¿Cómo lo ofrecés?').selectOption('sell')
  const price = page.getByLabel('Precio base')
  await price.fill('')
  await price.pressSequentially('9.55')
  await expect(price).toHaveValue('9.55')
  await expect(page.getByText('9,93')).toBeVisible()
  await price.fill('1e30')
  await expect(price).toHaveValue('5000')
  await price.fill('9.55')
  await page.getByPlaceholder('Centro · Sin uso').fill('Centro')
  await page.getByLabel('Material').selectOption('aluminium')
  await page.getByRole('button', { name: 'Publicar en esta demo' }).click()
  await expect(page.getByText('9,93')).toBeVisible()
  // It shows the metal it is, on its page and on its card.
  await expect(page.locator('.viewer .stage img').first()).toHaveAttribute('src', '/materials/aluminium.webp')
  await page.getByRole('button', { name: '← Volver' }).click()
  await expect(page.locator('.card').filter({ hasText: '9,93' }).locator('.picture img')).toHaveAttribute('src', /\/materials\/aluminium\./)
})

test('the search finds the words in any order, with or without accents', async ({ page }) => {
  await page.goto('/#/explore')
  const search = page.getByRole('searchbox')
  await expect(page.locator('.gallery > *').first()).toBeVisible()
  const all = await page.locator('.gallery > *').count()
  for (const [words, found] of [['acrilico', true], ['  ', true], ['acrílico transparente', true], ['transparente acrilico', true], ['acrilico eucalipto', false]] as const) {
    await search.fill(words)
    const n = await page.locator('.gallery > *').count()
    expect(n > 0, words).toBe(found)
    if (words.trim()) expect(n, words).toBeLessThan(all)
  }
  // A material is found by any of its names, in either language: its two orders, its leftover piece and its group order.
  for (const language of ['es', 'en']) {
    await page.goto(`/?lang=${language}#/explore`)
    for (const words of ['aluminum', 'aluminium', 'aluminio', 'chapa', 'foamex', 'sintra', 'foam board', 'PVC']) {
      await search.fill(words)
      await expect(page.locator('.gallery > *'), `${language} ${words}`).toHaveCount(4)
    }
  }
})


test('A material of the home picture opens Explore with that material searched, and the bar stays at hand', async ({ page }) => {
  await page.goto('/')
  await page.locator('.materials').getByRole('button', { name: 'Madera de eucalipto' }).press('Enter')
  await page.getByRole('button', { name: 'Ver oportunidades' }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('eucalipto')
  await expect(page.locator('.gallery > *').first()).toContainText('Eucalipto')
  // On a phone the five sections are always in view, each with its name.
  for (const name of ['Inicio', 'Cortes', 'En grupo', 'Explorar', 'Ideas']) await expect(page.locator('nav').getByRole('button', { name })).toBeInViewport({ ratio: 1 })
  await expect(page.locator('nav').getByRole('button', { name: 'Explorar' })).toHaveAttribute('aria-current', 'page')
})

test('Materials can be identified and dismissed with the keyboard', async ({ page }) => {
  await page.goto('/')
  const art = page.locator('.materials')
  for (const name of ['Cuero', 'Madera de eucalipto', 'MDF', 'Melamina', 'Acrílico transparente', 'Acrílico rojo']) {
    await art.getByRole('button', { name }).focus()
    await expect(art.locator('output')).toHaveText(name)
    await page.keyboard.press('Escape')
    await expect(art.locator('output')).toHaveCount(0)
  }
})

/** The frame of the turn sheet that is seen now, worked out from where the sheet was moved to. */
const frameSeen = (page: Page) => page.locator('.viewer .frames').evaluate((sheet) => {
  const { m41, m42 } = new DOMMatrix(getComputedStyle(sheet).transform)
  const { width, height } = sheet.parentElement!.getBoundingClientRect()
  return Math.round(-m42 / height) * 6 + Math.round(-m41 / width)
})

test('a material turns with buttons, keys and the mouse, and shows the frame of each angle', async ({ page }) => {
  await page.goto('/#/offer/eucalyptus')
  const piece = page.getByRole('slider', { name: 'Eucalipto · 15 mm. Mide 300 × 200 mm. Girá la pieza con las flechas.' })
  await expect(piece).toHaveAttribute('aria-valuenow', '0')
  await expect(page.getByText('Esta pieza · 300 × 200 mm · 15 mm de grosor')).toBeVisible()
  await expect(page.getByText('Imagen del material hecha por computadora. No es una foto de lo que se ofrece y no está a escala.')).toBeVisible()
  // The hint is there until somebody turns it, and it does not come back in this visit.
  const hint = page.getByText('Arrastrá para girar')
  await expect(page.locator('.viewer .tag')).toHaveText('Materialoteca')
  await expect(hint).toBeVisible()
  await page.getByRole('button', { name: 'Girar a la derecha' }).click()
  await expect(piece).toHaveAttribute('aria-valuetext', 'Girado 10 grados')
  await expect(hint).toHaveCount(0)
  expect(await frameSeen(page)).toBe(1)
  await piece.focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  // Before the first frame comes the last one.
  await expect(piece).toHaveAttribute('aria-valuenow', '350')
  expect(await frameSeen(page)).toBe(35)
  await page.keyboard.press('ArrowUp')
  await expect(piece).toHaveAttribute('aria-valuenow', '0')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Home')
  await expect(piece).toHaveAttribute('aria-valuenow', '0')
  // Dragged, it follows: from side to side is a whole turn. With less motion asked for, it stops where it is let go.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await piece.scrollIntoViewIfNeeded()
  const box = (await piece.boundingBox())!
  const [x, y] = [box.x + box.width / 4, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + box.width / 4, y, { steps: 6 })
  await page.mouse.up()
  await expect(piece).toHaveAttribute('aria-valuenow', '90')
  expect(await frameSeen(page)).toBe(9)
  await page.waitForTimeout(300)
  await expect(piece).toHaveAttribute('aria-valuenow', '90')
  // Only the main button drags, and once let go a mouse passing over turns nothing.
  await page.mouse.move(x, y, { steps: 3 })
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(x + 60, y, { steps: 3 })
  await page.mouse.up({ button: 'right' })
  await page.mouse.move(x, y, { steps: 3 })
  await expect(piece).toHaveAttribute('aria-valuenow', '90')
  // Without that setting it glides a little after a quick drag.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.mouse.down()
  await page.mouse.move(x + box.width / 4, y, { steps: 3 })
  await page.mouse.up()
  await expect.poll(async () => Number(await piece.getAttribute('aria-valuenow'))).toBeGreaterThan(180)
  await page.goto('/#/offer/pvc')
  await expect(page.getByRole('slider')).toBeVisible()
  await expect(hint).toHaveCount(0)
})

test('the texture comes closer with a tap, the buttons, the keys and the wheel, and moves around', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/offer/eucalyptus')
  await page.getByRole('button', { name: 'Mirar de cerca' }).click()
  await expect(page.getByRole('slider')).toHaveCount(0)
  const near = page.getByRole('group', { name: /^Eucalipto · 15 mm de cerca\./ })
  const picture = near.getByRole('img', { name: /^Eucalipto · 15 mm\. Tiene vetas de madera\..+madera maciza\.$/ })
  /** How big it is and how far it was moved, in parts of its frame. */
  const seen = async () => (await picture.evaluate((one) => {
    const { a, e, f } = new DOMMatrix(getComputedStyle(one).transform)
    return [a, e / one.clientWidth, f / one.clientHeight]
  })).map((n) => Math.round(n * 100) / 100)
  const [closer, further] = [page.getByRole('button', { name: 'Acercar' }), page.getByRole('button', { name: 'Alejar' })]
  await expect(further).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByText('Tocá para acercar')).toBeVisible()
  await near.scrollIntoViewIfNeeded()
  const box = (await near.boundingBox())!
  // A tap brings closer the place that was tapped, and another one shows it all again.
  await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.5)
  expect(await seen()).toEqual([2, -0.25, 0])
  await expect(page.getByText('Arrastrá para recorrer')).toBeVisible()
  await page.mouse.click(box.x + 50, box.y + 60)
  expect(await seen()).toEqual([1, 0, 0])
  for (const size of [1.5, 2.25, 3]) { await closer.click(); expect((await seen())[0]).toBe(size) }
  await expect(closer).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('status').filter({ hasText: 'Tamaño × 3,0' })).toHaveCount(1)
  // Dragged it follows the finger, and it stops at its edge.
  await page.mouse.move(box.x + 100, box.y + 80)
  await page.mouse.down()
  await page.mouse.move(box.x + 100 + box.width / 4, box.y + 80, { steps: 4 })
  await page.mouse.up()
  await expect.poll(seen).toEqual([3, 0.25, 0])
  await near.focus()
  for (let press = 0; press < 9; press++) await page.keyboard.press('ArrowLeft')
  expect(await seen()).toEqual([3, 1, 0])
  await page.keyboard.press('-')
  expect((await seen())[0]).toBe(2)
  await page.keyboard.press('Home')
  expect(await seen()).toEqual([1, 0, 0])
  // An iPhone has no wheel.
  if (browserName === 'webkit') return
  // The wheel zooms only what has the focus. Otherwise the page goes on scrolling.
  await page.mouse.move(box.x + 100, box.y + 80)
  await page.mouse.wheel(0, -200)
  await expect.poll(async () => (await seen())[0]).toBeGreaterThan(1.2)
  await page.keyboard.press('Home')
  await near.evaluate((one) => one.blur())
  const before = await page.evaluate(() => scrollY)
  await page.mouse.wheel(0, 200)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before)
  expect(await seen()).toEqual([1, 0, 0])
})

test('on a phone a finger that goes sideways turns the piece, and one that goes up scrolls the page', async ({ browser, browserName }) => {
  test.skip(browserName === 'webkit', 'the fingers are sent through the tools of Chromium')
  const context = await browser.newContext({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await page.goto('/?lang=en#/offer/eucalyptus')
  const piece = page.getByRole('slider')
  await expect(piece).toHaveAttribute('aria-valuenow', '0')
  const middle = async (of: Locator) => { const { x, y, width, height } = (await of.boundingBox())!; return { x: x + width / 2, y: y + height / 2 } }
  const swipe = async (dx: number, dy: number) => {
    const { x, y } = await middle(piece)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let step = 1; step <= 8; step++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * step) / 8, y: y + (dy * step) / 8 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await swipe(100, 0)
  await expect(piece).not.toHaveAttribute('aria-valuenow', '0')
  const turned = await piece.getAttribute('aria-valuenow')
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await swipe(0, -120)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(40)
  await expect(piece).toHaveAttribute('aria-valuenow', turned!)
  // A tap on a page that is still moving only stops it, on a real phone too.
  let last = -1
  await expect.poll(async () => { const now = await page.evaluate(() => scrollY); const still = now === last; last = now; return still }, { intervals: [200] }).toBe(true)
  // Two fingers that move apart bring the texture closer.
  await page.getByRole('button', { name: 'Look closely' }).tap()
  const near = page.getByRole('group', { name: /up close/ })
  await near.scrollIntoViewIfNeeded()
  const { x, y } = await middle(near)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 30, y, id: 0 }, { x: x + 30, y, id: 1 }] })
  for (const more of [10, 20, 30]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 30 - more, y, id: 0 }, { x: x + 30 + more, y, id: 1 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.getByRole('status').filter({ hasText: 'Size × 2.0' })).toHaveCount(1)
  await context.close()
})

test('the pictures to turn a material are asked for only when it is in sight, and without them there is the photo', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => { if (/-(turn|close)\.webp/.test(request.url())) asked.push(new URL(request.url()).pathname) })
  await page.goto('/#/explore')
  await expect(page.locator('main h1')).toBeVisible()
  await page.goto('/#/sheet/mdf-three')
  await expect(page.getByRole('img', { name: 'MDF · 3 mm' })).toBeAttached()
  await page.waitForLoadState('networkidle')
  expect(asked).toEqual([])
  await page.getByRole('button', { name: 'Girar y mirar de cerca' }).click()
  await expect(page.getByRole('slider', { name: 'MDF · 3 mm. Mide 1200 × 800 mm. Girá la pieza con las flechas.' })).toBeInViewport()
  expect(asked).toEqual(['/materials/mdf-turn.webp'])
  // They never arrive: it stays still, says so, and the rest works.
  await page.route(/-(turn|close)\.webp/, (route) => route.abort())
  await page.goto('/#/offer/acrylic')
  await expect(page.getByText('No pudimos traer las imágenes para girarla. Igual podés mirarla de cerca.')).toBeVisible()
  const photo = page.getByRole('img', { name: 'Acrílico · 3 mm', exact: true })
  await expect(photo).toHaveAttribute('src', '/materials/acrylic.webp')
  await expect(photo).toBeVisible()
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Girar a la derecha' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Mirar de cerca' }).click()
  await expect(page.locator('.viewer .near img')).toHaveAttribute('src', '/materials/acrylic.webp')
})

test('wherever somebody goes into a material it can be turned, and its page tells it from the ones like it', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const [screen, size, told] of [
    ['sheet/mdf-three', 'Placa entera · 1200 × 800 mm · 3 mm de grosor', 'El fenólico tiene vetas en la cara y capas en el borde.'],
    ['sheet/tiles-three', 'Cada cerámico · 300 × 300 mm · 8 mm de grosor', 'Muestra la arcilla, que suele ser de otro color.'],
    ['sheet/denim-four', 'Paño entero · 3000 × 1500 mm · 1 mm de grosor', 'Tiene líneas finas en diagonal. El revés es más claro.'],
    ['sheet/leather-four', 'Rectángulo útil · 1500 × 800 mm · 2 mm de grosor', 'Tiene poros y marcas que nunca se repiten igual.'],
    ['bulk/bike-bags', 'Cada paño · 3000 × 1500 mm · 1 mm de grosor', 'Se ve una malla de hilos entre dos capas de plástico.'],
    ['bulk/plant-boxes', 'Cada placa · 1200 × 800 mm · 18 mm de grosor', 'Se ven las capas, una sobre otra.'],
    ['offer/aluminium', 'Esta pieza · 400 × 300 mm · 1 mm de grosor', 'La chapa galvanizada atrae un imán. El aluminio no.'],
    ['last-spot', 'Placa entera · 1200 × 800 mm · 3 mm de grosor', 'Lisa y pareja. No tiene vetas.'],
  ] as const) {
    await page.goto(`/#/${screen}`)
    await expect(page.locator('.viewer figcaption b'), screen).toHaveText(size)
    await expect(page.getByTestId('tell'), screen).toContainText(told)
    // A shared sheet says next to it who is in, so the picture does not call it open once it is full.
    await expect(page.locator('.viewer .tag'), screen).toHaveCount(/^(offer|bulk)/.test(screen) ? 1 : 0)
    await page.locator('.viewer').scrollIntoViewIfNeeded()
    await expect(page.locator('.viewer').getByRole('slider'), screen).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0)
    for (const button of await page.locator('.viewer button').all()) {
      const { width, height } = (await button.boundingBox())!
      expect(Math.min(width, height), screen).toBeGreaterThanOrEqual(44)
    }
  }
  // Also with the letters at twice the size.
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('in English stone is a slab and never a sheet, and a board is a sheet', async ({ page }) => {
  await page.goto('/?lang=en#/sheet/granite-three')
  await expect(page.locator('.viewer figcaption b')).toHaveText('Whole slab · 1200 × 600 mm · 20 mm thick')
  await expect(page.getByText('The whole slab for yourself')).toBeVisible()
  await expect(page.getByText(/\d+% of the slab gets used\./)).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/\bsheet/i)
  await page.goto('/?lang=en#/sheet/plywood-two')
  await expect(page.getByText('The whole sheet for yourself')).toBeVisible()
  await expect(page.getByText(/\d+% of the sheet gets used\./)).toBeVisible()
})

test('H1: my project is at hand on the phone and starts with an empty history', async ({ page }) => {
  await page.goto('/')
  const entry = page.getByRole('button', { name: 'Mi proyecto' })
  await expect(entry).toBeInViewport({ ratio: 1 })
  expect((await entry.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await expect(page.getByRole('navigation').getByRole('button')).toHaveCount(5)
  await entry.click()
  for (const name of ['Compras', 'Cortes y listas guardadas', 'Favoritos', 'Mis sobrantes publicados']) await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
  // Nothing is made up: without purchases there is one line and the way to the demo.
  await expect(page.getByText('Todavía no hay compras acá. Probá la demo y tu compra va a aparecer en esta lista.')).toBeVisible()
  await expect(page.getByTestId('history')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Borrar historial' })).toHaveCount(0)
  for (const name of ['Agregar material', 'Ofrecer un sobrante', 'Comprar con tu agente de IA']) await expect(page.getByRole('button', { name })).toBeVisible()
  await page.getByRole('button', { name: 'Probá la demo' }).click()
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeVisible()
})

test('H2: the history tells what happened here, can be seen by state and cleared with a question in the page', async ({ page }) => {
  const press = async (name: string) => { await page.getByRole('button', { name }).focus(); await page.keyboard.press('Enter') }
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await page.goto('/#/project')
  const lines = page.getByTestId('history').getByRole('listitem')
  await expect(lines).toHaveCount(1)
  for (const text of ['MDF · 3 mm', 'En curso', '20,00 USDC', 'Simulación. No se movió dinero.']) await expect(lines.first()).toContainText(text)
  await expect(lines.getByRole('link')).toHaveCount(0) // a simulation has no transaction to show
  await expect(page.getByRole('group', { name: 'Ver por estado' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Mi compra · MDF 3 mm' }).click()
  for (const name of VISIT.slice(2)) await page.getByRole('button', { name }).click()
  // A spot in a simulated sheet is a second line, and with two there is a filter.
  await page.goto('/#/sheet/mdf-three')
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await page.goto('/#/project')
  await expect(lines).toHaveCount(2)
  await expect(lines.nth(1)).toContainText('Completada')
  await expect(lines.nth(1)).toContainText('14,68 USDC')
  await press('Completadas')
  await expect(lines).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Completadas' })).toHaveAttribute('aria-pressed', 'true')
  await press('Devueltas')
  await expect(page.getByText('No hay compras en ese estado.')).toBeVisible()
  await press('Devueltas')
  await expect(lines).toHaveCount(2)
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  // Clearing asks first, in the page, and the keyboard is taken to the question.
  page.on('dialog', () => { throw new Error('the page asks, not the browser') })
  await press('Borrar historial')
  await expect(page.getByText('¿Borrar el historial? Tu compra en curso no se toca.')).toBeVisible()
  await expect(page.locator('.told:focus')).toHaveCount(1)
  await press('No, dejarlo')
  await expect(lines).toHaveCount(2)
  await press('Borrar historial')
  await press('Sí, borrar')
  // The keyboard lands on a place that says what happened.
  await expect(page.locator('.told:focus')).toHaveText('Borraste el historial.')
  // Her purchase is still there, so nothing says there are none.
  await expect(page.getByText('Todavía no hay compras acá.')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Probá la demo' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('history')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mi compra · MDF 3 mm' })).toBeVisible()
  await expect(page.getByText('Todavía no hay compras acá.')).toHaveCount(0)
})

test('H2: without a purchase under way, clearing the history does not speak of one', async ({ page }) => {
  await page.goto('/#/sheet/mdf-three')
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await page.goto('/#/project')
  await expect(page.getByTestId('history').getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Mi compra · MDF 3 mm' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Borrar historial' }).click()
  await expect(page.locator('.told p')).toHaveText('¿Borrar el historial?')
  await page.getByRole('button', { name: 'Sí, borrar' }).click()
  await expect(page.getByText('Borraste el historial.')).toBeVisible()
  await expect(page.getByText('Todavía no hay compras acá. Probá la demo y tu compra va a aparecer en esta lista.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Probá la demo' })).toBeVisible()
})

test('M1: somebody who does not know which material answers four questions and gets one or two of ours', async ({ page }) => {
  await page.goto('/#/explore')
  const guide = page.getByTestId('guide')
  const answer = async (...names: string[]) => { for (const name of names) await page.getByRole('button', { name, exact: true }).click() }
  const extra = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  // Folded until somebody asks, and it opens with the keyboard.
  await expect(page.getByText('Es una guía.')).toBeHidden()
  // A tap anywhere on the folded panel opens it, not only on its words.
  const [panel, title] = [await page.locator('details.guide').boundingBox(), await page.locator('details.guide > summary').boundingBox()]
  expect([title!.width, title!.height]).toEqual([panel!.width, panel!.height])
  expect(title!.height).toBeGreaterThanOrEqual(44)
  await page.getByText('¿Qué material me conviene?').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Es una guía. La última palabra la tiene el comercio.')).toBeVisible()
  await answer('Una maqueta', 'Adentro', 'No, es liviano')
  await expect(guide).toBeEmpty() // nothing until the four are answered
  await answer('Me da igual')
  await expect(guide.locator('.box b')).toHaveText(['Cartón gris · 2 mm', 'MDF · 3 mm'])
  await expect(guide.locator('.box').first()).toContainText('Para maquetas, cajas y portarretratos.')
  // In Explore there is no plan to put it in.
  await expect(guide.getByRole('button', { name: 'Usar en mi plan' })).toHaveCount(0)
  // Nothing of ours holds a person, and nothing is guessed for what we know nothing about.
  await answer('Una persona o un mueble')
  await expect(guide).toHaveText('Eso tiene que aguantar peso y con estas piezas no es seguro.')
  await answer('Otra cosa', 'No, es liviano')
  await expect(guide).toHaveText('Con esas respuestas no tenemos un material para recomendarte. Contale al comercio qué querés hacer.')
  // Tiles are not for a sign. What lets light through is acrylic.
  await answer('Un cartel', 'Me da igual')
  await expect(guide.locator('.box b')).toHaveText(['Acrílico · 3 mm', 'Eucalipto · 15 mm'])
  // Outside or with water we only recommend what the page says takes water. For a sign that is none.
  await answer('Afuera o con agua')
  await expect(guide).toHaveText('Con esas respuestas no tenemos un material para recomendarte. Contale al comercio qué querés hacer.')
  await answer('Adentro', 'Que se vea a través')
  await expect(guide.locator('.box')).toHaveCount(1)
  await expect(guide).toContainText('Deja pasar la luz y se limpia con un paño húmedo.')
  expect(await extra()).toBeLessThanOrEqual(0)
  const big = await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await extra()).toBeLessThanOrEqual(0)
  await big.evaluate((tag) => (tag as Element).remove())
  // Its button looks for that material right here, and the questions fold away.
  await guide.getByRole('button', { name: 'Buscar este material' }).press('Enter')
  await expect(page.getByRole('searchbox')).toHaveValue('Acrílico')
  await expect(page.getByText('Es una guía.')).toBeHidden()
  await expect(page.locator('summary:focus')).toHaveText('¿Qué material me conviene?')
  await expect(page.locator('.gallery > *').first()).toContainText('Acrílico')
  for (const card of await page.locator('.gallery > *').all()) await expect(card).toContainText('Acrílico')
})

test('M2: from Cut the guide puts the material in the plan or looks for it in Explore, in both languages', async ({ page }) => {
  await page.goto('/#/cut')
  const guide = page.getByTestId('guide')
  await page.getByText('¿Qué material me conviene?').click()
  for (const name of ['Posavasos o una base', 'Afuera o con agua', 'Libros o una maceta', 'Me da igual']) await page.getByRole('button', { name, exact: true }).click()
  await expect(guide.locator('.box b')).toHaveText(['Cerámico · 8 mm'])
  const tile = guide.locator('.box').filter({ hasText: 'Cerámico' })
  await expect(tile).toContainText('No le hace nada el agua.')
  await expect(page.getByLabel('Material')).toHaveValue('mdf')
  await tile.getByRole('button', { name: 'Usar en mi plan' }).click()
  await expect(page.getByLabel('Material')).toHaveValue('ceramic')
  await expect(guide).toContainText('Tu plan ahora usa Cerámico · 8 mm.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await tile.getByRole('button', { name: 'Buscar este material' }).click()
  await expect(page).toHaveURL(/#\/explore$/)
  await expect(page.getByRole('searchbox')).toHaveValue('Cerámico')
  await expect(page.locator('.gallery > *').first()).toContainText('Cerámico')

  await page.goto('/?lang=en#/cut')
  await page.getByText('Which material suits me?').click()
  await expect(page.getByText('This is a guide. The shop has the last word.')).toBeVisible()
  for (const name of ['A scale model', 'Indoors', 'No, it is light', 'Either is fine']) await page.getByRole('button', { name, exact: true }).click()
  await expect(guide.locator('.box b')).toHaveText(['Gray cardboard · 2 mm', 'MDF · 3 mm'])
  await guide.getByRole('button', { name: 'Find this material' }).first().click()
  await expect(page.getByRole('searchbox')).toHaveValue('Gray cardboard')
  await expect(page.locator('.gallery > *').first()).toContainText('Gray cardboard')
})

test('B1: Bulk tells its two ways of buying together apart, and does what it did', async ({ page }) => {
  await page.goto('/#/bulk')
  await expect(page.locator('main h2.mode')).toHaveText(['Compartir una placa', 'Comprar varias unidades'])
  await expect(page.getByText('Varias personas comparten una placa. Cada una se lleva la medida que necesita y paga solo esa pieza.')).toBeVisible()
  await expect(page.getByText('Varias personas piden placas, paños o cajas enteras del mismo material. Cuando el grupo llega a 10 el comercio cobra menos por cada una. Si no se llega podés recuperar todo lo que pusiste.')).toBeVisible()
  // Each way keeps its own under its heading, and there is a group order for each of twelve materials.
  const [share, units] = await page.locator('main h2.mode').evaluateAll((titles) => titles.map((title) => title.getBoundingClientRect().top))
  const shared = page.locator('.shared .open-row')
  await expect(shared).toHaveCount(3)
  await expect(shared.filter({ hasText: '¡Último lugar!' })).toHaveCount(1)
  const last = await shared.last().evaluate((button) => button.getBoundingClientRect().top)
  expect(last).toBeGreaterThan(share!)
  expect(last).toBeLessThan(units!)
  const groups = page.locator('.groups .card')
  await expect(groups).toHaveCount(16)
  expect(await groups.first().evaluate((card) => card.getBoundingClientRect().top)).toBeGreaterThan(units!)
  await expect(page.locator('main')).not.toContainText('Resma')

  const theater = groups.filter({ hasText: 'Escenografía para una obra de teatro' })
  await expect(theater).toContainText('8 de 10 placas')
  await expect(theater).toContainText('Una sola en el comercio 42,00 USDC')
  await expect(theater).toContainText('En el grupo 39,31 USDC')
  await theater.getByRole('button').first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Escenografía para una obra de teatro' })).toBeVisible()
  await expect(page.getByText('Si no se llega a 10 podés recuperar todo.')).toBeVisible()
  // With the one that was missing the price drops for everybody, and what is left over comes back.
  await page.getByLabel('Mis placas').focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText('Con lo tuyo se llega a 10. Todos pagan 39,31 USDC por placa.')).toBeVisible()
  await expect(page.getByLabel('Mi tope total')).toHaveValue('84')
  for (const [label, price] of [['Comprando sin el grupo', '84,00 USDC'], ['Pagás en el grupo', '78,62 USDC'], ['Recuperás', '5,38 USDC']] as const) await expect(page.locator('.line').filter({ hasText: label })).toContainText(price)
  // A limit that does not reach is said before anything is saved.
  await page.getByLabel('Mi tope total').fill('50')
  await expect(page.getByRole('button', { name: 'Simular depósito' })).toBeDisabled()
  await page.getByLabel('Mi tope total').fill('84')
  await page.getByRole('button', { name: 'Simular depósito' }).click()
  await expect(page.getByText('Guardado en Mi proyecto')).toBeVisible()
  await page.getByRole('button', { name: 'Ver todas las compras en grupo' }).click()
  await expect(groups).toHaveCount(16)
  await shared.filter({ hasText: 'MDF · 3 mm' }).click()
  await expect(page).toHaveURL(/#\/last-spot$/)
  await page.goto('/#/bulk')
  await page.getByRole('button', { name: 'Ver todo lo que está abierto' }).click()
  await expect(page).toHaveURL(/#\/explore$/)
})

test('A12: a screen that arrives late says it is loading, and then the keyboard starts at its title', async ({ page }) => {
  // The file of Cut waits, as on a slow phone.
  let arrive = () => {}
  const held = new Promise<void>((done) => { arrive = done })
  await page.route(/screens\/Cut\.tsx|assets\/Cut-/, async (route) => { await held; await route.continue() })
  // The home asks for every screen when it is idle, so waiting for all of its files would wait for this one.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('navigation').getByRole('button', { name: 'Cortes' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Cargando…' })).toBeVisible()
  // The rest of the page is still there, and nothing got wider.
  await expect(page.getByRole('navigation').getByRole('button', { name: 'Cortes' })).toHaveAttribute('aria-current', 'page')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  arrive()
  await expect(page.getByRole('heading', { level: 1, name: 'Plan de corte' })).toBeFocused()
  await expect(page).toHaveTitle('Plan de corte · NESTRA')
  await expect(page.getByText('Cargando…')).toHaveCount(0)
  // The back button leaves her at the title of the screen she comes back to.
  await page.goBack()
  await expect(page.locator('main h1')).toBeFocused()
  await expect(page).toHaveTitle('NESTRA · Comprá entre varios y pagá solo tu parte')
  // A screen that already arrived is drawn at once.
  await page.goForward()
  await expect(page.getByRole('heading', { level: 1, name: 'Plan de corte' })).toBeFocused()
})

test('W8: a screen whose file does not arrive says so in both languages, and there is a way out', async ({ page }) => {
  await page.route(/screens\/Explore\.tsx|assets\/Explore-/, (route) => route.abort())
  await page.goto('/#/explore')
  await expect(page.getByRole('alert')).toContainText('Algo falló en esta pantalla')
  await expect(page.getByRole('alert')).toContainText('Something went wrong on this screen')
  await page.unrouteAll()
  await page.getByRole('button', { name: 'Inicio' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Explorar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Explorá materiales' })).toBeVisible()
})

test('the simulation never asks for the program that talks to Stellar', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => { if (/stellar-sdk|smart-account-kit|\/stellar\/(?!network)|assets\/(esm|xdr|contract)-/.test(request.url())) asked.push(request.url()) })
  await page.goto('/#/last-spot')
  for (const name of VISIT) await page.getByRole('button', { name, exact: name === VISIT[5] }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
  // The screens that read the network or sign when there is one.
  for (const [screen, title] of [['seller', 'Lado del comercio'], ['agent', 'Comprar con tu agente de IA'], ['order/x', 'Lo que compró tu agente'], ['judge', 'Miralo funcionar solo'], ['what-if', '¿Y si algo sale mal?']]) {
    await page.evaluate((to) => { location.hash = `/${to}` }, screen)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Que el comercio no entregue' }).click()
  await expect(page.getByText('Volvieron a vos 20,00 USDC.')).toBeVisible()
  await page.evaluate(() => { location.hash = '/judge' })
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByTestId('run')).toContainText('todo lo que puso')
  expect(asked).toEqual([])
})

test('how the agent paid is told in three steps, and the simulation says it is one and links nothing', async ({ page }) => {
  await page.goto('/#/agent')
  const block = page.getByTestId('paid')
  await expect(block.getByRole('heading', { level: 2, name: 'Cómo pagó el agente' })).toBeVisible()
  await expect(block.locator('.state')).toHaveText('Simulación')
  await expect(block.locator('li')).toHaveText([/Pidió el lugar.*402/, /Pagó 20,00\sUSDC de su propia plata/, /Tomó el lugar/])
  await expect(block).toContainText('Esto es una simulación. Ningún agente pagó')
  // No transaction happened, so there is nothing to link, and no 402 to open.
  await expect(block.getByRole('link')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /402/ })).toHaveCount(0)
  // The same on the screen of an order, which the simulation does not have.
  await page.evaluate(() => { location.hash = '/order/x' })
  await expect(page.getByRole('heading', { level: 1, name: 'Lo que compró tu agente' })).toBeVisible()
  await expect(block.locator('li')).toHaveCount(3)

  // On a 360 px phone with the letters at twice the size, in both languages.
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  for (const title of ['Cómo pagó el agente', 'How the agent paid']) {
    await expect(block.getByRole('heading', { level: 2, name: title })).toBeVisible()
    expect(await block.evaluate((part) => [part, ...part.querySelectorAll('*')].filter((each) => each.scrollWidth > each.clientWidth + 1 && getComputedStyle(each).display !== 'inline').length), title).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), title).toBeLessThanOrEqual(0)
    await page.getByRole('button', { name: /View in English|Ver en español/ }).click()
  }
})

test('N6: each shop says where its cutting is done, and the page says which shops it lists', async ({ page }) => {
  await page.goto('/#/shop/dos-tablas')
  // The place of the cutting has a line of its own, so the "ejemplo" is not in the middle of a sentence.
  await expect(page.getByTestId('cut-place')).toHaveText('Vende acá y lo corta un taller a 200 m · ejemplo')
  await expect(page.locator('main p').first()).not.toContainText('ejemplo')
  // The rule is said once, and as the page applies it: a workshop at exactly 500 m is listed, and so is what is not cut.
  await expect(page.getByText('En esta demo solo aparecen comercios que cortan en el mismo lugar, que tienen el taller a 500 m o menos o que venden algo que no se corta.')).toBeVisible()
  await expect(page.getByText('No mostramos ofertas con el corte lejos del comercio.')).toHaveCount(0)
  // The same on each of its sheets, in the list and on the sheet itself.
  await expect(page.getByTestId('row').first()).toContainText('Vende acá y lo corta un taller a 200 m · ejemplo')
  await page.evaluate(() => { location.hash = '/sheet/mdf-two' })
  await expect(page.getByText('Vende acá y lo corta un taller a 200 m · ejemplo')).toBeVisible()
  await page.evaluate(() => { location.hash = '/shop/taller-norte' })
  await expect(page.getByTestId('cut-place')).toHaveText('Vende y corta en el mismo lugar · ejemplo')
  for (const screen of ['last-spot', 'seller']) {
    await page.evaluate((to) => { location.hash = `/${to}` }, screen)
    await expect(page.getByText('Taller Norte · Vende y corta en el mismo lugar · ejemplo')).toBeVisible()
  }
  // No shop went away, and each one has its line. Tiles are not cut.
  await page.evaluate(() => { location.hash = '/explore' })
  await expect(page.getByTestId('shop')).toHaveCount(8)
  await expect(page.getByTestId('shop').filter({ hasText: /Vende y corta en el mismo lugar · ejemplo|Vende acá y lo corta un taller a \d+ m · ejemplo|No necesita corte/ })).toHaveCount(8)
  await expect(page.getByTestId('shop').filter({ hasText: 'No necesita corte' })).toHaveCount(1)
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page.getByTestId('shop').first()).toContainText('Sells and cuts in the same place · example')
  await expect(page.getByText('This demo only lists shops that cut in the same place, that have the workshop 500 m away or closer, or that sell something that is not cut.')).toBeVisible()
  await expect(page.getByTestId('shop').nth(1)).toContainText('Sells here and a workshop 200 m away does the cutting · example')
})

test('N5: the options show price, wait and distance, and the trip is added apart from what NESTRA charges', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Comparar precio, espera y distancia' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Comparar opciones' })).toBeVisible()
  const options = page.getByTestId('option')
  await expect(options).toHaveCount(33)
  await page.getByLabel('Material').selectOption('mdf')
  await expect(options).toHaveCount(3)
  // The same order as Explore: the last spot first, then the sheets of each shop.
  // When the only person missing is the reader, the page does not talk of a wait: taking the spot fills it.
  const [fills, unknown] = ['Esa persona podés ser vos y así se completa.', 'Vos sos una de esas personas. No sabemos cuánto tarda en completarse.']
  for (const [n, shop, price, wait, note] of [[0, 'Taller Norte', '14,68 USDC', 'Falta 1 persona', fills], [1, 'Taller Norte', '18,72 USDC', 'Faltan 2 personas', unknown], [2, 'Dos Tablas', '26,00 USDC', 'Falta 1 persona', fills]] as const) {
    const option = options.nth(n)
    await expect(option).toContainText(shop)
    await expect(option.locator('.line').filter({ hasText: 'Precio final en NESTRA' })).toContainText(price)
    await expect(option.locator('.line').filter({ hasText: 'Espera' })).toContainText(wait)
    await expect(option).toContainText(note)
    if (note === fills) await expect(option).not.toContainText('No sabemos cuánto tarda')
    await expect(option).toContainText(/A \d km del centro · ejemplo/)
    await expect(option).toContainText('NESTRA no lo cobra ni lo organiza.')
    await expect(option).not.toContainText('Total con tu viaje')
  }
  // Her own trip is added next to the price, which stays as it was.
  const far = options.filter({ hasText: 'Dos Tablas' })
  const trip = far.getByLabel('Tu viaje ida y vuelta a Dos Tablas (opcional, en USDC de prueba)')
  await trip.fill('5')
  await expect(far.locator('.line').filter({ hasText: 'Total con tu viaje' })).toContainText('31,00 USDC')
  await expect(far.locator('.line').filter({ hasText: 'Precio final en NESTRA' })).toContainText('26,00 USDC')
  await expect(options.filter({ hasText: 'Total con tu viaje' })).toHaveCount(1)
  // A sum that is not one is said, and nothing is added up.
  await trip.fill('1001')
  await expect(far.getByText('Escribí un importe de 0 a 1000.')).toBeVisible()
  await expect(trip).toHaveAttribute('aria-invalid', 'true')
  await expect(far).not.toContainText('Total con tu viaje')
  // A sum typed without its zero is a sum.
  await trip.fill('.5')
  await expect(trip).not.toHaveAttribute('aria-invalid')
  await expect(far.locator('.line').filter({ hasText: 'Total con tu viaje' })).toContainText('26,50 USDC')
  await trip.fill('5')
  await expect(trip).not.toHaveAttribute('aria-invalid')
  // Nothing is ranked or recommended, and what is made up says so.
  const text = await page.locator('main').innerText()
  expect(text).not.toMatch(/mejor opción|recomendad|más barat|conviene/i)
  await expect(page.getByText('Ninguna opción está marcada como mejor.')).toBeVisible()
  await expect(page.getByText('Están en el mismo orden que en Explorar. Precio final con 4 % de servicio incluido.')).toBeVisible()
  await expect(page.getByText('Comercios, personas y precios inventados para esta demo.')).toBeVisible()
  // With the letters at twice the size the total still fits.
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect(await far.evaluate((part) => [...part.querySelectorAll('*')].filter((each) => each.scrollWidth > each.clientWidth + 1 && getComputedStyle(each).display !== 'inline').length)).toBe(0)

  // The sheet itself has the same trip, before the button that takes the spot.
  await far.getByRole('button', { name: 'Ver esta opción' }).click()
  const mine = page.getByLabel('Tu viaje ida y vuelta a Dos Tablas (opcional, en USDC de prueba)')
  await expect(mine).toHaveValue('5')
  await expect(page.getByTestId('trip')).toContainText('31,00 USDC')
  await expect(page.getByTestId('trip')).toContainText('Esa persona podés ser vos y así se completa.')
  const take = page.getByRole('button', { name: 'Tomar este lugar' })
  expect(await mine.evaluate((field, button) => !!(field.compareDocumentPosition(button!) & Node.DOCUMENT_POSITION_FOLLOWING), await take.elementHandle())).toBe(true)
  // Taking the spot does not charge the trip: the part is the same, and one person less is missing.
  await take.click()
  await expect(page.getByTestId('trip').locator('.line').filter({ hasText: 'Espera' })).toContainText('Completa')
  await expect(page.getByTestId('trip')).not.toContainText('No sabemos cuánto tarda')
  await expect(page.getByTestId('trip').locator('.line').filter({ hasText: 'Precio final en NESTRA' })).toContainText('26,00 USDC')
  // The last spot has it too, with the trip to its own shop still empty.
  await page.evaluate(() => { location.hash = '/last-spot' })
  await expect(page.getByLabel('Tu viaje ida y vuelta a Taller Norte (opcional, en USDC de prueba)')).toHaveValue('')
  await expect(page.getByTestId('trip').locator('.line').filter({ hasText: 'Precio final en NESTRA' })).toContainText('14,68 USDC')
  await expect(page.getByTestId('trip')).toContainText('Esa persona podés ser vos y así se completa.')
  await expect(page.getByTestId('trip')).not.toContainText('No sabemos cuánto tarda')
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeInViewport({ ratio: 1 })
  // Somebody already in a sheet that still needs people does wait, and is not counted again.
  await page.evaluate(() => { location.hash = '/sheet/mdf-three' })
  await expect(page.getByTestId('trip')).toContainText('Vos sos una de esas personas. No sabemos cuánto tarda en completarse.')
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await expect(page.getByTestId('trip').locator('.line').filter({ hasText: 'Espera' })).toContainText('Falta 1 persona')
  await expect(page.getByTestId('trip')).toContainText('No sabemos cuánto tarda en completarse.')
  await expect(page.getByTestId('trip')).not.toContainText('Vos sos una de esas personas.')
  await expect(page.getByTestId('trip')).not.toContainText('Esa persona podés ser vos y así se completa.')
})

test('N2: a spare piece is added only when somebody asks for it, and the plan says what it takes', async ({ page, context }) => {
  await page.goto('/#/cut')
  const spare = page.getByLabel('Sumar una pieza de repuesto por si algo sale mal')
  const big = page.locator('.preview .big')
  // Nobody has one until they ask: the screen is the one from before.
  await expect(spare).not.toBeChecked()
  await expect(big).toHaveText('91,0 %')
  await expect(page.getByRole('group', { name: 'Repuesto' })).toHaveCount(0)
  await expect(page.locator('.shares .line')).toHaveCount(3)
  // The sheet of the demo is full, so one more piece does not fit, and the page says which piece is in the way.
  await spare.check()
  await expect(page.getByText('Con el repuesto no entra. Achicalo o sacalo.')).toBeVisible()
  await part(page, 'Compartir placa')
  for (const name of ['Guardar', 'Copiar un link a este dibujo', 'Buscar una placa abierta donde entren']) await expect(page.getByRole('button', { name })).toBeDisabled()
  await part(page, 'Piezas')
  const row = page.getByRole('group', { name: 'Repuesto' })
  await expect(row.getByLabel('Ancho')).toHaveValue('690')
  await expect(row.getByLabel('Alto')).toHaveValue('760')
  await expect(row.getByLabel('Ancho')).toHaveAccessibleDescription('Empieza con la medida de la pieza A. Cambiala si querés.')
  // On a larger sheet it fits, and both figures are said.
  await page.getByLabel('Medida de la placa').selectOption('mdf-5')
  await expect(page.getByText('Con el repuesto usás 29,4 % de la placa. Sin él 18,4 %.')).toBeVisible()
  await expect(big).toHaveText('29,4 %')
  await expect(page.locator('.shares .line').filter({ hasText: 'Repuesto' })).toContainText('37,5 %')
  await expect(page.locator('.preview .plan').locator('.piece')).toHaveText(['A', 'B', 'C', 'R'])
  // A smaller spare takes less, and it is its own size from then on.
  await row.getByLabel('Ancho').fill('300')
  await row.getByLabel('Alto').fill('200')
  await expect(page.getByText('Con el repuesto usás 19,6 % de la placa. Sin él 18,4 %.')).toBeVisible()
  await expect(page.getByLabel('Ancho').first()).toHaveValue('690')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page.getByText('With the spare you use 19.6% of the sheet. Without it 18.4%.')).toBeVisible()
  await expect(page.locator('.shares .line').filter({ hasText: 'Spare' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Ver en español' }).click()
  // The pieces go along to Explore, the spare one too, to look for a sheet where they fit.
  await part(page, 'Compartir placa')
  await page.getByRole('button', { name: 'Buscar una placa abierta donde entren' }).click()
  await expect(page).toHaveURL(/#\/explore$/)
  await expect(page.getByRole('searchbox')).toHaveValue('MDF')
  expect(await page.evaluate(() => sessionStorage.getItem('nestra-plan'))).toBe('mdf/690x760,460x456,460x304/1830x2600/spare300x200')
  // A link brings the spare. One without it opens without it, like a fresh Cut.
  const other = await context.newPage()
  await other.goto('/#/cut/mdf/690x760,460x456,460x304/1830x2600/spare300x200')
  await expect(other.getByLabel('Sumar una pieza de repuesto por si algo sale mal')).toBeChecked()
  await expect(other.getByRole('group', { name: 'Repuesto' }).getByLabel('Ancho')).toHaveValue('300')
  await expect(other.locator('.preview .big')).toHaveText('19,6 %')
  // Taking it out leaves the plan as it was.
  await other.getByLabel('Sumar una pieza de repuesto por si algo sale mal').uncheck()
  await expect(other.locator('.preview .big')).toHaveText('18,4 %')
  await expect(other.locator('.shares .line')).toHaveCount(3)
  await expect(other.locator('.shares')).not.toContainText('Repuesto')
  await expect(other.getByText(/Con el repuesto/)).toHaveCount(0)
  await other.goto('/#/cut/mdf/690x760/spare0x5')
  await expect(other.getByRole('status')).toContainText('no trae un plan')
  await other.goto('/#/cut')
  await expect(other.getByLabel('Sumar una pieza de repuesto por si algo sale mal')).not.toBeChecked()
  await expect(other.locator('.preview .big')).toHaveText('91,0 %')
})

test('N4: the cut plan says how many passes it takes and what they cost at the price somebody types', async ({ page }) => {
  await page.goto('/#/cut')
  await part(page, 'Costos')
  const box = page.getByTestId('passes')
  const plans = box.locator('.pass-plan')
  const price = page.getByLabel('Precio por pasada (en USDC de prueba)')
  await expect(box).toContainText('Una pasada es un corte recto de lado a lado.')
  await expect(price).toHaveValue('0.50')
  await expect(plans).toHaveCount(1)
  await expect(plans).toContainText('Tu plano')
  await expect(plans.locator('.line')).toContainText('7 pasadas · 91,0 % de la placa')
  await expect(plans.locator('.line b')).toHaveText('3,64 USDC')
  // The price is made up and says so. The estimate is not what the workshop charges.
  await expect(box.getByText('Empieza en 0,50 USDC como ejemplo. Cambialo por el que te pase tu comercio.')).toBeVisible()
  await expect(box.getByText('Es una cuenta orientativa con 4 % de servicio incluido. Preguntale a tu taller cómo cobra.')).toBeVisible()
  await expect(box.getByText('Probamos otros órdenes y ninguno baja las pasadas.')).toBeVisible()
  await expect(box.getByRole('button', { name: 'Usar este orden' })).toHaveCount(0)
  await price.fill('1')
  await expect(plans.locator('.line b')).toHaveText('7,28 USDC')
  // Something that is not a price gives no amount.
  for (const bad of ['', '100.01']) {
    await price.fill(bad)
    await expect(box.getByText('Escribí un precio de 0 a 100.')).toBeVisible()
    await expect(price).toHaveAttribute('aria-invalid', 'true')
    await expect(plans).toContainText('7 pasadas · 91,0 % de la placa')
    await expect(box.locator('.line')).toHaveCount(0)
  }
  // A price typed without its zero is a price.
  await price.fill('.5')
  await expect(price).not.toHaveAttribute('aria-invalid')
  await expect(plans.locator('.line b')).toHaveText('3,64 USDC')
  await price.fill('0.5')
  await expect(price).not.toHaveAttribute('aria-invalid')
  await expect(plans.locator('.line b')).toHaveText('3,64 USDC')
  // What the workshop charges once for the job is optional and is added once, before the service.
  const fixed = page.getByLabel('Preparación o costo fijo del taller (opcional, en USDC de prueba)')
  await expect(fixed).toHaveValue('')
  await expect(box.getByText('Se suma una sola vez a cada plano.')).toBeVisible()
  await fixed.fill('3')
  await expect(plans.locator('.line b')).toHaveText('6,76 USDC')
  await fixed.fill('1001')
  await expect(box.getByText('Escribí un importe de 0 a 1000.')).toBeVisible()
  await expect(fixed).toHaveAttribute('aria-invalid', 'true')
  await expect(box.locator('.line')).toHaveCount(0)
  await fixed.fill('')
  await expect(fixed).not.toHaveAttribute('aria-invalid')
  await expect(plans.locator('.line b')).toHaveText('3,64 USDC')
  // With a spare piece the two plans are side by side: more of the sheet used, or fewer passes.
  await part(page, 'Piezas')
  await page.getByLabel('Medida de la placa').selectOption('mdf-5')
  await page.getByLabel('Sumar una pieza de repuesto por si algo sale mal').check()
  await part(page, 'Costos')
  await expect(plans).toHaveCount(2)
  await expect(plans.nth(0)).toContainText('Tu plano')
  await expect(plans.nth(1)).toContainText('Sin el repuesto')
  const read = async (n: number) => {
    const [, passes, used] = /(\d+) pasadas · ([\d,]+) % de la placa/.exec(await plans.nth(n).innerText())!
    return { passes: Number(passes), used: Number(used!.replace(',', '.')) }
  }
  const [mine, without] = [await read(0), await read(1)]
  expect(mine).toEqual({ passes: 9, used: 29.4 })
  expect(without).toEqual({ passes: 8, used: 18.4 })
  expect(mine.used).toBeGreaterThan(without.used)
  expect(mine.passes).toBeGreaterThanOrEqual(without.passes)
  await expect(plans.nth(0).locator('.line b')).toHaveText('4,68 USDC')
  await expect(plans.nth(1).locator('.line b')).toHaveText('4,16 USDC')
  // The fixed amount goes on both plans, so they still differ only by their passes.
  await fixed.fill('3')
  await expect(plans.nth(0).locator('.line b')).toHaveText('7,80 USDC')
  await expect(plans.nth(1).locator('.line b')).toHaveText('7,28 USDC')
  await expect(box).not.toContainText('Probamos otros órdenes')
  // Nothing in the box says which one to take.
  expect(await box.innerText()).not.toMatch(/mejor|recomendad|conviene|ahorr/i)
  // On the phone, and with the letters at twice the size, every amount stays whole.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect(await box.evaluate((part) => [...part.querySelectorAll('*')].filter((each) => each.scrollWidth > each.clientWidth + 1 && getComputedStyle(each).display !== 'inline').length)).toBe(0)
})

test('N4: another order of the same pieces is offered only when it takes fewer passes, and a plan that cannot be counted has no amount', async ({ page }) => {
  await page.goto('/?lang=en#/cut/mdf/300x100,300x500,700x100')
  await part(page, 'Costs')
  const box = page.getByTestId('passes')
  const plans = box.locator('.pass-plan')
  await expect(plans).toHaveCount(2)
  await expect(plans.nth(0)).toContainText('Your plan')
  await expect(plans.nth(0).locator('.line')).toContainText('8 passes · 26.0% of the sheet')
  await expect(plans.nth(0).locator('.line b')).toHaveText('4.16 USDC')
  await expect(plans.nth(1)).toContainText('With the pieces in another order')
  await expect(plans.nth(1).locator('.line')).toContainText('7 passes · 26.0% of the sheet')
  await expect(plans.nth(1).locator('.line b')).toHaveText('3.64 USDC')
  await expect(box).not.toContainText('We tried other orders')
  await expect(box.getByText('It starts at 0.50 USDC as an example. Replace it with the one your shop gives you.')).toBeVisible()
  await expect(box.getByText('This is a rough estimate with the 4% service fee included. Ask your workshop how it charges.')).toBeVisible()
  // Taking it only changes the order of her own pieces.
  await box.getByRole('button', { name: 'Use this order' }).click()
  await expect(plans).toHaveCount(1)
  await expect(plans.locator('.line')).toContainText('7 passes · 26.0% of the sheet')
  await expect(box.getByText('We tried other orders and none needs fewer passes.')).toBeVisible()
  await part(page, 'Pieces')
  await expect(page.getByLabel('Width').first()).toHaveValue('300')
  await expect(page.getByLabel('Height').first()).toHaveValue('500')
  await expect(page.locator('.shares .line')).toHaveCount(3)
  await page.getByRole('button', { name: 'Ver en español' }).click()

  // A plan the saw cannot start from a side: the page says so and shows no number. Another order that can be counted is offered.
  await page.goto('/#/cut/mdf/400x300,400x200,400x600,400x500/turn')
  await page.reload()
  await part(page, 'Costos')
  await expect(plans).toHaveCount(2)
  await expect(plans.nth(0)).toContainText('Este plano no sale con cortes rectos de lado a lado. No podemos contar las pasadas.')
  await expect(plans.nth(0)).not.toContainText('USDC')
  await expect(plans.nth(0)).not.toContainText(/\d+ pasadas/)
  await expect(plans.nth(1).locator('.line')).toContainText('8 pasadas · 66,7 % de la placa')
  await box.getByRole('button', { name: 'Usar este orden' }).click()
  await expect(plans).toHaveCount(1)
  await expect(plans.locator('.line')).toContainText('8 pasadas · 66,7 % de la placa')
  // When no order we try can be counted, there is only the sentence.
  await page.goto('/#/cut/mdf/200x700,200x400,700x300,500x100,400x400')
  await page.reload()
  await part(page, 'Costos')
  await expect(plans).toHaveCount(1)
  await expect(plans).toContainText('No podemos contar las pasadas.')
  await expect(box.locator('.line')).toHaveCount(0)
  await expect(box).not.toContainText('Probamos otros órdenes')
  await expect(box.getByRole('button')).toHaveCount(0)
  // Pieces that do not fit have no plan, so there is nothing to count.
  await part(page, 'Piezas')
  await page.getByLabel('Ancho').first().fill('2000')
  await expect(box).toHaveCount(0)
})

test('Explore counts what is open of each material, and a tap shows only the orders of that one', async ({ page }) => {
  await page.goto('/#/explore')
  const open = page.getByTestId('open-of')
  await expect(page.getByRole('heading', { name: 'Compras abiertas por material' })).toBeVisible()
  // By family, as in Inspire, and with the thickness of each one.
  await expect(open).toHaveText([
    'MDF 3 mm 3 compras abiertas 4 de 8 lugares ocupados', 'Eucalipto 15 mm 2 compras abiertas 5 de 7 lugares ocupados', 'Fenólico 18 mm 2 compras abiertas 4 de 6 lugares ocupados', 'Melamina blanca 18 mm 2 compras abiertas 4 de 7 lugares ocupados',
    'OSB 9 mm 1 compra abierta 1 de 3 lugares ocupados', 'Acrílico 3 mm 2 compras abiertas 3 de 6 lugares ocupados', 'PVC espumado 3 mm 2 compras abiertas 4 de 7 lugares ocupados', 'Vidrio float 4 mm 2 compras abiertas 4 de 6 lugares ocupados',
    'Chapa de aluminio 1 mm 2 compras abiertas 3 de 6 lugares ocupados', 'Cartón gris 2 mm 1 compra abierta 3 de 4 lugares ocupados', 'Mármol 20 mm 2 compras abiertas 4 de 6 lugares ocupados', 'Granito 20 mm 1 compra abierta 2 de 3 lugares ocupados',
    'Cerámico 8 mm 2 compras abiertas 4 de 7 lugares ocupados', 'Placa de cemento 8 mm 2 compras abiertas 4 de 6 lugares ocupados',
    'Denim 1 mm 2 compras abiertas 4 de 6 lugares ocupados', 'Cuerina 1 mm 1 compra abierta 2 de 4 lugares ocupados', 'Lona vinílica 1 mm 2 compras abiertas 4 de 7 lugares ocupados', 'Cuero vacuno 2 mm 2 compras abiertas 4 de 6 lugares ocupados',
  ])
  // Said next to the numbers: these shops and people are made up.
  await expect(page.getByText('Tocá un material para ver sus compras abiertas y cuántos lugares quedan. Tocalo de nuevo para ver todo. Son compras de ejemplo, con comercios y personas inventados.', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  // On a computer the materials use the whole width, and not one narrow column.
  await page.setViewportSize({ width: 1280, height: 800 })
  const tops = await open.evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top))
  expect(tops.filter((top) => top === tops[0]).length).toBeGreaterThan(3)
  await page.setViewportSize({ width: 360, height: 740 })
  // Each button shows a sample of its material.
  await expect(page.locator('[data-testid=open-of] .sample')).toHaveCount(18)
  // A search that was still on would hide what the number counts, so choosing a material clears it.
  await page.getByRole('searchbox').fill('acrílico')
  const marble = open.filter({ hasText: 'Mármol' })
  await marble.click()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(marble).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('shop')).toHaveCount(0)
  await expect(page.getByTestId('row')).toHaveCount(2)
  for (const card of await page.getByTestId('row').all()) await expect(card.locator('.name')).toHaveText('Mármol · 20 mm')
  // The orders are further down than the buttons, so the focus goes to their title, and one button leads back.
  const chosen = page.getByRole('heading', { name: 'Mármol · 20 mm · 2 compras abiertas' })
  await expect(chosen).toBeFocused()
  await expect(chosen).toBeInViewport()
  await page.getByRole('button', { name: 'Ver todos los materiales' }).click()
  await expect(page.getByRole('heading', { name: 'Compras abiertas por material' })).toBeFocused()
  await expect(marble).toHaveAttribute('aria-pressed', 'false')
  await marble.click()
  await expect(page.getByTestId('row')).toHaveCount(2)
  // The same button lets it go, with the keyboard too, and the focus stays on it.
  await marble.press('Enter')
  await expect(marble).toHaveAttribute('aria-pressed', 'false')
  await expect(marble).toBeFocused()
  await expect(page.getByTestId('shop')).toHaveCount(8)
  // The list is what the number said: a leftover or a full sheet of that material is not an open order.
  for (const [material, orders] of [['Eucalipto', 2], ['MDF', 3], ['Fenólico', 2], ['Granito', 1], ['Chapa de aluminio', 2], ['PVC espumado', 2]] as const) {
    await open.filter({ hasText: material }).click()
    await expect(page.locator('.gallery > *')).toHaveCount(orders)
    await expect(page.locator('.gallery .name').filter({ hasText: material })).toHaveCount(orders)
  }
  await open.filter({ hasText: 'Granito' }).click()
  await page.goto('/?lang=en#/explore')
  await expect(page.getByRole('heading', { name: 'Open orders by material' })).toBeVisible()
  await expect(open.filter({ hasText: 'Marble' })).toHaveText('Marble 20 mm 2 open orders 4 of 6 spots taken')
  await expect(open.filter({ hasText: 'Plywood' })).toHaveText('Plywood 18 mm 2 open orders 4 of 6 spots taken')
  await expect(open.filter({ hasText: 'Granite' })).toHaveText('Granite 20 mm 1 open order 2 of 3 spots taken')
  await expect(open.filter({ hasText: 'Aluminium' })).toHaveText('Aluminium sheet 1 mm 2 open orders 3 of 6 spots taken')
  await expect(open.filter({ hasText: 'PVC' })).toHaveText('Foamed PVC board 3 mm 2 open orders 4 of 7 spots taken')
  await expect(open.filter({ hasText: 'Gray cardboard' })).toHaveText('Gray cardboard 2 mm 1 open order 3 of 4 spots taken')
  await expect(page.getByText('Tap a material to see its open orders and how many spots are left. Tap it again to see everything. These are example orders, with made-up shops and people.', { exact: true })).toBeVisible()
  await open.filter({ hasText: 'Marble' }).click()
  await expect(page.getByTestId('shop')).toHaveCount(0)
  await open.filter({ hasText: 'Marble' }).click()
  await expect(page.getByTestId('shop')).toHaveCount(8)
})

test('Each person on a sheet has a colour of their own, the same in the drawing and in their circle', async ({ page }) => {
  /** The colours of one sheet: of each place in its drawing and of each circle, in the same order. */
  const coloursOf = (sheet: Element) => {
    const of = (one: Element) => {
      const { color, backgroundColor } = getComputedStyle(one)
      // An open one is not painted: its outline and its words have the colour.
      return one.classList.contains('open') ? `open ${color}` : backgroundColor
    }
    return { places: [...sheet.querySelectorAll('.plan .piece')].map(of), circles: [...sheet.querySelectorAll('.people i')].map(of) }
  }
  const check = async (sheets: Locator, many: number) => {
    await expect(sheets).toHaveCount(many)
    for (const sheet of await sheets.all()) {
      await expect(sheet.locator('.people i').first()).toBeAttached()
      const { places, circles } = await sheet.evaluate(coloursOf)
      const said = (await sheet.textContent())!
      expect(circles.length, said).toBeGreaterThan(1)
      expect(new Set(circles).size, said).toBe(circles.length)
      // One place for each person: an open one is one rectangle, also when it is several tiles.
      expect(places, said).toEqual(circles)
    }
  }
  await page.goto('/#/explore')
  // Every sheet of the shops, and the one of the demo with its own line of people.
  const rows = page.locator('.shop .open-row')
  await check(rows, 33)
  const last = rows.filter({ hasText: '¡Último lugar!' })
  await expect(last).toHaveCount(1)
  await expect(last.getByRole('img', { name: '2 de 3 personas' })).toBeVisible()
  await page.goto('/#/bulk')
  await check(page.locator('.shared .open-row'), 3)
  // With two people missing, each one has a colour, inside the sheet too.
  await page.goto('/#/sheet/mdf-three')
  await check(page.locator('main'), 1)
})

test('N3: the pieces of Cut go along to Explore, and each open place of that material says whether they go in', async ({ page }) => {
  await page.goto('/#/explore')
  await expect(page.getByTestId('fit')).toHaveCount(0)
  await expect(page.getByTestId('shop')).toHaveCount(8)
  // The button opens Cut with one example piece to change, not with the three pieces of the shared sheet.
  await page.getByRole('button', { name: '¿Entra mi pieza? Cargala en Cortes' }).click()
  await expect(page).toHaveURL(/#\/cut\/mdf\/460x304$/)
  await expect(page.getByText('Empieza con una pieza de ejemplo. Cambiá la medida por la tuya.')).toBeVisible()
  await expect(page.getByRole('group', { name: /^Pieza / })).toHaveCount(1)
  // Searching without editing gives an answer that is not "No entra" everywhere.
  await part(page, 'Compartir placa')
  await page.getByRole('button', { name: 'Buscar una placa abierta donde entren' }).click()
  await expect(page).toHaveURL(/#\/explore$/)
  await expect(page.locator('.card').filter({ hasText: '¡Último lugar!' }).getByTestId('fits')).toHaveText('Entra')
  await expect(page.getByTestId('fits').filter({ hasText: 'No entra' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Quitar mis piezas' }).click()
  // The plan Cut opens with on its own is the whole sheet of three people, and it says so next to the search.
  await page.goto('/#/cut')
  await part(page, 'Compartir placa')
  await expect(page.getByText('Estas son las tres piezas del ejemplo. Cargá la tuya antes de buscar.')).toBeVisible()
  await part(page, 'Piezas')
  await page.getByLabel('Ancho').first().fill('600')
  await expect(page.getByText('Estas son las tres piezas del ejemplo.')).toHaveCount(0)
  const carry = async (plan: string) => {
    await page.goto('/#/explore')
    await page.goto(`/#/cut/${plan}`)
    await part(page, 'Compartir placa')
    await page.getByRole('button', { name: 'Buscar una placa abierta donde entren' }).click()
    await expect(page).toHaveURL(/#\/explore$/)
  }
  const panel = page.getByTestId('fit')
  const card = (text: string) => (text.includes('!') ? page.locator('.card') : page.getByTestId('row')).filter({ hasText: text })
  const label = (text: string) => card(text).getByTestId('fits')
  const [last, thirds, halves] = ['¡Último lugar!', 'Taller Norte', 'Dos Tablas']

  // One piece of the size of the last spot: straight there, turned in a third of a sheet.
  await carry('mdf/460x304')
  await expect(panel.getByRole('heading', { name: '¿Entra mi pieza?' })).toBeVisible()
  await expect(panel).toContainText('Tus piezas de Cortes: MDF · 3 mm · A 460 × 304 mm')
  await expect(panel).toContainText('Que la superficie alcance no quiere decir que entren.')
  await expect(panel).toContainText('Pagás el lugar entero aunque tu pieza sea más chica.')
  await expect(panel).toContainText('El taller tiene que confirmar el plano antes de cortar.')
  await expect(page.getByRole('searchbox')).toHaveValue('MDF')
  await expect(page.locator('.gallery .card')).toHaveCount(4)
  await expect(label(last)).toHaveText('Entra')
  await expect(label(thirds)).toHaveText('Entra girada')
  await expect(label(halves)).toHaveText('Entra')
  // The last spot says the same on its own screen, with the piece drawn on the open place.
  await card(last).getByRole('button').first().click()
  await expect(page).toHaveURL(/#\/last-spot$/)
  await expect(page.getByTestId('fit')).toContainText('¿Entra mi pieza? Entra')
  await expect(page.getByTestId('fit')).toContainText('Tus piezas están dibujadas en el lugar libre.')
  await expect(page.getByTestId('fit')).toContainText('Pagás el lugar entero aunque tu pieza sea más chica. El taller tiene que confirmar el plano antes de cortar.')
  await expect(page.locator('.plan .piece.mine')).toHaveText(['A'])
  await expect(page.locator('.plan .piece')).toHaveCount(4)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.goBack()
  await expect(label(last)).toHaveText('Entra')
  // The price of the place is the same as without pieces.
  await expect(card(thirds).filter({ hasText: 'MDF' }).locator('.foot b')).toHaveText('18,72 USDC')
  // Other materials say nothing, and the cards stay in their order.
  await page.getByRole('searchbox').fill('')
  await expect(page.getByTestId('fits')).toHaveCount(3)
  await expect(page.getByTestId('shop')).toHaveCount(0)
  const order = await page.locator('.gallery .card .name').allInnerTexts()
  expect(order.length).toBeGreaterThan(10)
  await page.getByLabel('Ver solo donde entra').check()
  await expect(page.locator('.gallery .card')).toHaveCount(3)
  await page.getByLabel('Ver solo donde entra').uncheck()
  expect(await page.locator('.gallery .card .name').allInnerTexts()).toEqual(order)
  // On the sheet the piece is drawn in the open place, with the reason and the same price.
  await page.goto('/#/sheet/mdf-three')
  const told = page.getByTestId('fit')
  await expect(told).toContainText('¿Entra mi pieza? Entra girada')
  await expect(told).toContainText('Entra si girás alguna pieza. Si la veta importa consultalo.')
  await expect(told).toContainText('Pagás el lugar entero aunque tu pieza sea más chica. El taller tiene que confirmar el plano antes de cortar.')
  await expect(page.locator('.plan .piece.mine')).toHaveText(['A'])
  await expect(page.getByTestId('trip')).toContainText('18,72 USDC')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(told).toContainText('Does my piece fit? Fits if rotated')
  await page.goto('/#/explore')
  await expect(panel).toContainText('Your pieces from Cut: MDF · 3 mm · A 460 × 304 mm')
  await page.getByRole('searchbox').fill('MDF')
  await expect(label('Last spot!')).toHaveText('Fits')
  await page.getByRole('button', { name: 'Ver en español' }).click()
  // Another material has no word at all.
  await page.goto('/#/sheet/wood-four')
  await expect(page.getByRole('button', { name: 'Tomar este lugar' })).toBeVisible()
  await expect(told).toHaveCount(0)

  // Two pieces with surface to spare that our search cannot place: it does not say yes and it does not say no.
  await carry('mdf/250x250x2')
  await expect(panel).toContainText('A 250 × 250 mm (×2)')
  await expect(label(last)).toHaveText('Hay que revisarlo')
  await expect(label(thirds)).toHaveText('Entra')
  await page.goto('/#/sheet/mdf-three')
  await expect(told).toContainText('¿Entra mi pieza? Entra')
  await expect(page.locator('.plan .piece.mine')).toHaveText(['A', 'A'])

  // A piece larger than the place does not go in. With the filter only where it does is left.
  await carry('mdf/600x500')
  await expect(label(last)).toHaveText('No entra')
  await expect(label(thirds)).toHaveText('No entra')
  await expect(label(halves)).toHaveText('Entra girada')
  await page.getByLabel('Ver solo donde entra').check()
  await expect(page.locator('.gallery .card')).toHaveCount(1)
  await page.goto('/#/sheet/mdf-three')
  await expect(told).toContainText('¿Entra mi pieza? No entra')
  await expect(told).toContainText('Alguna pieza es más grande que el lugar o entre todas ocupan más que el lugar.')
  await expect(page.locator('.plan .piece.mine')).toHaveCount(0)
  // The last spot gives the reason too, and draws nothing.
  await page.goto('/#/last-spot')
  await expect(told).toContainText('¿Entra mi pieza? No entra')
  await expect(told).toContainText('Alguna pieza es más grande que el lugar o entre todas ocupan más que el lugar.')
  await expect(told).not.toContainText('dibujadas')
  await expect(page.locator('.plan .piece.mine')).toHaveCount(0)
  await expect(page.locator('.plan .piece').nth(2)).toHaveText('Lugar libre')
  // An offcut of the same material says it on its own page, where the whole piece is what is paid.
  await carry('eucalyptus/250x150')
  await page.locator('.card').filter({ hasText: 'Materialoteca' }).getByRole('button').first().click()
  await expect(page).toHaveURL(/#\/offer\/eucalyptus$/)
  await expect(told).toContainText('¿Entra mi pieza? Entra')
  await expect(told).toContainText('El taller tiene que confirmar el plano antes de cortar.')
  await expect(told).not.toContainText('Pagás el lugar entero')
  await expect(told).not.toContainText('dibujadas')

  // The spare piece comes along with its letter.
  await carry('mdf/300x200/spare200x100')
  await expect(panel).toContainText('A 300 × 200 mm, R 200 × 100 mm')
  await expect(label(halves)).toHaveText('Entra')
  await page.goto('/#/sheet/mdf-two')
  await expect(page.locator('.plan .piece.mine')).toHaveText(['A', 'R'])
  // A full sheet has no place to look at.
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await expect(told).toHaveCount(0)
  await page.getByRole('button', { name: 'Probar otra vez' }).click()
  await expect(told).toBeVisible()

  // On the phone and with the letters at twice the size nothing is cut. Then the pieces are taken away.
  await page.goto('/#/explore')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect(await page.locator('[data-testid=fit], [data-testid=fits]').evaluateAll((parts) => parts.filter((each) => each.scrollWidth > each.clientWidth + 1).length)).toBe(0)
  await page.getByRole('button', { name: 'Quitar mis piezas' }).click()
  await expect(panel).toHaveCount(0)
  await expect(page.getByTestId('fits')).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('nestra-plan'))).toBeNull()
  await expect(page.getByRole('button', { name: '¿Entra mi pieza? Cargala en Cortes' })).toBeVisible()
  await page.goto('/#/sheet/mdf-two')
  await expect(page.getByRole('button', { name: 'Tomar este lugar' })).toBeVisible()
  await expect(told).toHaveCount(0)
})

test('N1: with a budget only what the guide admits for the use is offered, never a thinner or another material to reach the price', async ({ page }) => {
  // The budget is reached by tapping from Explore, and it is still there while something is searched.
  await page.goto('/#/explore')
  await page.getByRole('searchbox').fill('MDF')
  await expect(page.getByRole('button', { name: 'Comparar precio, espera y distancia' })).toBeVisible()
  await page.getByRole('button', { name: 'Tengo un presupuesto' }).click()
  await expect(page).toHaveURL(/#\/compare$/)
  const options = page.getByTestId('option')
  const budget = page.getByTestId('budget')
  const max = page.getByLabel('Lo máximo que podés pagar (en USDC de prueba)')
  await expect(options).toHaveCount(33)
  // It arrives unfolded.
  await expect(max).toBeVisible()
  await max.fill('15')
  // A sum alone picks nothing: the use is asked first.
  await expect(budget.getByText('Escribí tu máximo y contestá las cuatro preguntas.')).toBeVisible()
  await expect(options).toHaveCount(33)
  for (const answer of ['Una caja u organizador', 'Adentro', 'No, es liviano', 'Me da igual']) await budget.getByRole('button', { name: answer }).click()
  await expect(budget.getByText('Hay 3 opciones para ese uso hasta 15,00 USDC.')).toBeVisible()
  await expect(budget.getByText('Para ese uso la guía indica MDF · 3 mm, Cartón gris · 2 mm y Acrílico · 3 mm.')).toBeVisible()
  await expect(budget.getByText('Hay 13 opciones más dentro de tu máximo en materiales que la guía no indica para ese uso. No las mostramos.')).toBeVisible()
  await expect(budget.getByText('No bajamos el grosor para llegar al precio. Cada material tiene un solo grosor y está en su nombre.')).toBeVisible()
  await expect(budget.getByText('Comparamos tu máximo con el precio final en NESTRA. Tu viaje va aparte.')).toBeVisible()
  // The same order as Explore, the thickness in every name, the final price in every box, and the cheaper eucalyptus is not there.
  await expect(options.getByRole('heading')).toHaveText(['MDF · 3 mm', 'Acrílico · 3 mm', 'Cartón gris · 2 mm'])
  for (const [n, price] of ['14,68 USDC', '6,24 USDC', '2,86 USDC'].entries()) await expect(options.nth(n).locator('.line').filter({ hasText: 'Precio final en NESTRA' })).toContainText(price)
  await expect(page.locator('.compare')).not.toContainText('Eucalipto')
  await expect(page.getByLabel('Material')).toHaveCount(0)
  await expect(page.getByText('Precio final con 4 % de servicio incluido.')).toBeVisible()
  await expect(options.nth(1)).toContainText('Ejemplo')
  // A piece passed on for a contribution is not priced with the 4 %, so with it on the list the sentence is not said.
  await budget.getByRole('button', { name: 'Un cartel' }).click()
  await expect(options.filter({ hasText: 'Materialoteca' })).toHaveCount(1)
  await expect(options.filter({ hasText: 'Materialoteca' }).locator('.line').filter({ hasText: 'Precio final en NESTRA' })).toContainText('2,00 USDC')
  await expect(page.getByText('Están en el mismo orden que en Explorar.')).toBeVisible()
  await expect(page.getByText('Precio final con 4 % de servicio incluido.')).toHaveCount(0)
  await budget.getByRole('button', { name: 'Una caja u organizador' }).click()
  await expect(page.getByText('Precio final con 4 % de servicio incluido.')).toBeVisible()
  // The answers are asked once: the guide of Explore already has them, and they come back with her.
  await page.evaluate(() => { location.hash = '/explore' })
  await page.getByText('¿Qué material me conviene?').click()
  for (const answer of ['Una caja u organizador', 'Adentro', 'No, es liviano', 'Me da igual']) await expect(page.getByRole('button', { name: answer })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Tengo un presupuesto' }).click()
  for (const answer of ['Una caja u organizador', 'Adentro', 'No, es liviano', 'Me da igual']) await expect(budget.getByRole('button', { name: answer })).toHaveAttribute('aria-pressed', 'true')
  await expect(budget.getByText('Escribí tu máximo y contestá las cuatro preguntas.')).toBeVisible()
  await max.fill('15')
  await expect(budget.getByText('Hay 3 opciones para ese uso hasta 15,00 USDC.')).toBeVisible()
  // A sheet that filled up is not a choice any more: it is neither counted nor listed.
  await options.filter({ hasText: 'Cartón gris' }).getByRole('button', { name: 'Ver esta opción' }).click()
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await expect(page.getByTestId('trip')).toContainText('Completa')
  await page.goBack()
  await budget.getByText('Tengo un presupuesto').click()
  await max.fill('15')
  await expect(budget.getByText('Hay 2 opciones para ese uso hasta 15,00 USDC.')).toBeVisible()
  await expect(options.getByRole('heading')).toHaveText(['MDF · 3 mm', 'Acrílico · 3 mm'])
  await expect(page.locator('.compare')).not.toContainText('Completa')
  await page.evaluate(() => { location.hash = '/sheet/card-four' })
  await page.getByRole('button', { name: 'Probar otra vez' }).click()
  await page.goBack()
  await budget.getByText('Tengo un presupuesto').click()
  await max.fill('15')
  await expect(budget.getByText('Hay 3 opciones para ese uso hasta 15,00 USDC.')).toBeVisible()
  await expect(page.getByText('Comercios, personas y precios inventados para esta demo.')).toBeVisible()
  expect(await page.locator('main').innerText()).not.toMatch(/mejor opción|recomendad|gratis/i)
  // A larger sum adds the other sheets of those materials and nothing else.
  await max.fill('30')
  await expect(budget.getByText('Hay 6 opciones para ese uso hasta 30,00 USDC.')).toBeVisible()
  for (const name of await options.getByRole('heading').allInnerTexts()) expect(['MDF · 3 mm', 'Acrílico · 3 mm', 'Cartón gris · 2 mm']).toContain(name.replace('\u00a0', ' '))
  await expect(options).toHaveCount(6)
  // Below everything: nothing is offered, and the lowest price of those materials is said.
  await max.fill('1')
  await expect(budget.getByText('Nada de lo que la guía indica para ese uso entra en 1,00 USDC. Lo de menor precio sale 2,86 USDC.')).toBeVisible()
  await expect(options).toHaveCount(0)
  // Something that is not a sum is said, and nothing is filtered by it.
  await max.fill('0')
  await expect(budget.getByText('Escribí un importe mayor que 0 y hasta 1000.')).toBeVisible()
  await expect(max).toHaveAttribute('aria-invalid', 'true')
  await expect(options).toHaveCount(33)
  // What has to hold a person has no material here, whatever the budget.
  await max.fill('1000')
  await budget.getByRole('button', { name: 'Una persona o un mueble' }).click()
  await expect(budget.getByText('Eso tiene que aguantar peso y con estas piezas no es seguro.')).toBeVisible()
  await expect(options).toHaveCount(0)
  await budget.getByRole('button', { name: 'No, es liviano' }).click()
  // On the phone and with the letters at twice the size nothing is cut, in both languages.
  await max.fill('15')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(budget.getByText('3 options for that use up to 15.00 USDC.')).toBeVisible()
  await expect(budget.getByText('13 more options are within your maximum in materials the guide does not list for that use. We do not show them.')).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'Ver en español' }).click()
  await budget.getByRole('button', { name: 'Quitar el presupuesto' }).click()
  await expect(options).toHaveCount(33)
  await expect(max).toHaveValue('')
  await expect(page.getByLabel('Material')).toBeVisible()
})

test('Audit: the home says what a sheet is, and the glossary has the sheet, the cut and the spot', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.hero h1')).toHaveText('Comprá lo justo. Mejores precios. Menos desperdicio.')
  await expect(page.locator('.hero')).toContainText('Lo que te sobra puede ser justo lo que alguien más busca. Compartí la placa y pagá solo por tu pieza.')
  await expect(page.locator('.hero')).toContainText('En la demo pagás 66 % menos que por la tabla entera.')
  // Each section has a name in each language, and in Spanish it also says what it is.
  await expect(page.locator('nav').getByRole('button', { name: 'En grupo', exact: true })).toHaveAttribute('title', 'Comprar en grupo')
  // The word of the shops is said where the shops are.
  await expect(page.locator('.shops > p')).toHaveText('Una tabla entera o una caja de cerámicos es demasiado para una sola persona. Acá se reparten entre varias y cada una paga su parte. En un comercio esa tabla se llama placa.')
  // Tiles and stone are not sheets, so the title does not call them that.
  await expect(page.getByRole('heading', { name: 'Comercios con algo para compartir' })).toBeVisible()
  for (const shop of await page.getByTestId('shop').all()) await expect(shop).toContainText('Ejemplo ·')
  // Acrylic is not in the README table, so here it says it is an example.
  await expect(page.getByTestId('savings-example')).toHaveCount(0)
  await page.getByTestId('savings').getByRole('button', { name: 'Acrílico 3 mm' }).click()
  await expect(page.getByTestId('savings-example')).toContainText('Cálculo de ejemplo.')
  await page.getByRole('link', { name: 'Glosario' }).click()
  for (const word of ['Placa', 'Corte', 'Lugar', 'En grupo']) await expect(page.locator('dt').getByText(word, { exact: true })).toBeVisible()
  await expect(page.getByText('Mide hasta 1,83 × 2,75 m y es más grande que una puerta.')).toBeVisible()
  await page.getByRole('button', { name: 'View in English' }).click()
  // What a workshop does is "Cutting". "Cut" is only the section.
  for (const word of ['Sheet', 'Cutting', 'Cut', 'Spot']) await expect(page.locator('dt').getByText(word, { exact: true })).toHaveCount(1)
  await page.evaluate(() => { location.hash = '/' })
  await expect(page.locator('.hero')).toContainText('What you have left over may be just what someone else is looking for. Share the sheet and pay only for your piece.')
  await expect(page.locator('.hero')).toContainText('In the demo you pay 66% less than for the whole board.')
  await expect(page.locator('nav').getByRole('button', { name: 'Bulk', exact: true })).not.toHaveAttribute('title')
  await expect(page.getByRole('heading', { name: 'Shops with something to share' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('On a phone nothing of the first view is behind the buttons: the prices of the last spot and the way there from the shop', async ({ page }) => {
  for (const [lang, width, height] of [['en', 390, 844], ['es', 390, 844], ['en', 360, 806]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto(`/?lang=${lang}#/last-spot`)
    const foot = (await page.locator('.last-spot .side > .cta').boundingBox())!.y
    for (const who of ['signShop', 'maker', 'Sarah', 'Mike', 'emily']) {
      const row = (await page.getByTestId(who).boundingBox())!
      expect(row.y + row.height, `${lang} ${who}`).toBeLessThanOrEqual(foot)
    }
    if (width < 390) continue
    await page.goto(`/?lang=${lang}#/seller`)
    const way = page.getByRole('button', { name: lang === 'en' ? 'See the last spot' : 'Ver el último lugar' })
    await expect(way).toBeVisible()
    const box = (await way.boundingBox())!
    expect(box.y + box.height, `${lang} shop`).toBeLessThanOrEqual((await page.locator('nav').boundingBox())!.y)
  }
})

test('Home: the example under the title shows the problem and what the person pays, in both languages', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/?lang=es')
  // The demo button stays on the first screen of a phone, above the bar of sections, and the example starts there too.
  const bar = (await page.locator('nav').boundingBox())!.y
  const button = (await page.locator('.hero').getByRole('button', { name: 'Probá la demo' }).boundingBox())!
  expect(button.y + button.height).toBeLessThan(bar)
  const problem = page.getByTestId('problem')
  expect((await problem.boundingBox())!.y).toBeLessThan(bar)
  // It comes before the picture and before every other block.
  expect((await problem.boundingBox())!.y).toBeLessThan((await page.locator('.materials').boundingBox())!.y)
  await expect(problem.getByRole('heading')).toHaveText('66 % menos que comprar la tabla entera')
  // Against the loose piece she saves less, and it is said in the same place.
  await expect(problem.locator('.saves p')).toHaveText('Y 33 % menos que la misma pieza cortada por separado')
  const alone = page.getByTestId('problem-alone')
  for (const text of ['Por tu cuenta', 'Sobra 85 %', '43,68 USDC', 'Pagás la tabla entera, sin cortar', 'El 85 % queda en tu casa', 'Cargás una tabla de 120 × 80 cm']) await expect(alone).toContainText(text)
  const shared = page.getByTestId('problem-with')
  for (const text of ['Con NESTRA', '14,68 USDC', 'Pagás solo tu pieza, ya cortada', 'Sin sobrante en tu casa', 'La llevás en la mano']) await expect(shared).toContainText(text)
  // The part nobody uses is an area of the drawing: all of the sheet but her piece.
  const [sheet, hers] = [(await alone.locator('.plan').boundingBox())!, (await alone.locator('.piece.mine').boundingBox())!]
  expect((hers.width * hers.height) / (sheet.width * sheet.height)).toBeCloseTo(0.15, 1)
  await expect(problem).toContainText('Son 29,00 USDC menos que la tabla entera. La misma pieza cortada por separado cuesta 22,00 USDC.')
  // The step per sheet is the reason, said after what the person pays.
  await expect(problem).toContainText('En la demo baja de 43,68 USDC a 40,56 USDC.')
  await expect(problem).toContainText('Ejemplo · Con USDC de prueba y personas inventadas.')
  // Where each number comes from is one tap away, so the home is shorter.
  const how = problem.getByText('Los 14,68 USDC incluyen')
  await expect(how).toBeHidden()
  await problem.getByText('De dónde sale cada número').click()
  await expect(how).toBeVisible()
  await expect(problem).toContainText('Los 14,68 USDC incluyen el corte y el 4 % de servicio y valen si la tabla se completa. Los 22,00 USDC de la pieza suelta son un precio de ejemplo que pusimos nosotros y no sale de un comercio. Los 43,68 USDC son una tabla entera de MDF 3 mm comprada por NESTRA al primer precio de la demo, que vale desde 3 tablas. Tienen el 4 % de servicio de NESTRA y no tienen corte. Sin ese servicio serían 42,00 USDC y la diferencia sería 27,32 USDC, un 65 %.')

  const gains = page.getByTestId('gains')
  await expect(gains.getByRole('heading')).toHaveText('Lo que ganás es más que el descuento')
  await expect(gains.locator('li')).toHaveCount(6)
  for (const text of ['Plata', 'Plata inmovilizada', 'Espacio', 'Traslado', 'Tiempo', 'Desperdicio']) await expect(gains.locator('li b').getByText(text, { exact: true })).toBeVisible()
  await expect(gains).toContainText('En el ejemplo pagás 14,68 USDC y no 43,68 USDC.')
  await expect(gains).toContainText('No guardás el 85 % de una tabla en tu casa.')
  // Delivery is a possibility. No shop agreed to anything.
  await expect(gains).toContainText('Más adelante un envío a tu casa podría costar menos según lo que se acuerde con cada comercio.')
  await expect(gains).toContainText('Un sobrante puede terminar tirado o arruinarse con el tiempo, la humedad, la lluvia o el calor. Es plata invertida que termina en la basura.')
  await expect(gains).toContainText('El traslado, el tiempo y el desperdicio son lo que buscamos evitar.')
  await expect(gains).toContainText('La diferencia no queda inmovilizada en material que quizá nunca uses. La podés usar para el resto de tu proyecto.')
  // What the shop and the workshop get is in the same block, closed until it is asked for.
  await expect(gains.getByText('Vende la tabla entera con la plata ya depositada.')).toBeHidden()
  await gains.getByText('Y del otro lado del mostrador').click()
  for (const text of ['Vende la tabla entera con la plata ya depositada.', 'Corta una tabla completa en un solo trabajo.', 'NESTRA cobra 4 % a quien compra y 4 % a quien vende']) await expect(gains.getByText(text)).toBeVisible()
  await expect(page.getByText('¿Qué gana cada parte?')).toHaveCount(0)

  const real = page.getByTestId('case')
  await expect(real.getByRole('heading')).toHaveText('El caso real que originó NESTRA')
  for (const text of ['tenía que hacer con su equipo VÉRTICE', 'Compró una tabla de eucalipto de 0,90 × 2,40 m. Pagó unos $ 70.000.', 'Un lugar vendía la madera y otro la cortaba. Los dos quedaban muy lejos. Gastó unos $ 50.000 en traslado, un 71 % más sobre lo que costó la madera.', 'Pagó cerca del doble de madera de la que usó.', 'Con NESTRA esa tabla se compra entre varios.']) await expect(real).toContainText(text)
  await expect(real.getByRole('img', { name: /VÉRTICE terminada/ })).toBeVisible()
  await expect(real).toContainText('Son los números que recordamos.')
  await expect(real).toContainText('Las cuatro le dijeron que usarían NESTRA.')
  await expect(real.getByRole('link', { name: 'Leer las notas de campo, en inglés' })).toHaveAttribute('href', 'https://github.com/jfacundoayala/nestra/blob/main/docs/field-notes.md')
  // The order a visitor meets them in: the example, the real purchase and then the six gains.
  const tops: number[] = []
  for (const part of ['[data-testid=problem]', '[data-testid=case]', '[data-testid=gains]', '.services', '[data-testid=savings]', '.shops']) tops.push((await page.locator(part).first().boundingBox())!.y)
  expect(tops).toEqual([...tops].sort((a, b) => a - b))
  await expect(page.getByTestId('savings').getByRole('heading')).toHaveText('Cuánto ahorrarías con precios publicados por comercios')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(problem.getByRole('heading')).toHaveText('66% less than buying the whole board')
  await expect(problem.locator('.saves p')).toHaveText('And 33% less than the same piece cut on its own')
  for (const text of ['On your own', '85% unused', '43.68 USDC', 'You pay for the whole board, uncut', '85% of it stays at your home', 'You carry a 120 × 80 cm board']) await expect(alone).toContainText(text)
  for (const text of ['With NESTRA', '14.68 USDC', 'You pay only for your piece, already cut', 'No leftover at your home', 'You carry it by hand']) await expect(shared).toContainText(text)
  await expect(problem).toContainText('That is 29.00 USDC less than the whole board. The same piece cut on its own costs 22.00 USDC.')
  await expect(problem).toContainText('In the demo it drops from 43.68 USDC to 40.56 USDC.')
  await expect(problem).toContainText('With test USDC and made-up people.')
  await expect(problem).toContainText('The 22.00 USDC for the piece on its own is an example price we set and it does not come from a shop.')
  await expect(problem).toContainText('Without that fee it would be 42.00 USDC and the difference would be 27.32 USDC, or 65%.')
  await expect(gains.getByRole('heading')).toHaveText('What you gain is more than the discount')
  for (const text of ['Money', 'Money tied up', 'Space', 'Transport', 'Time', 'Waste']) await expect(gains.locator('li b').getByText(text, { exact: true })).toBeVisible()
  await expect(gains).toContainText('Later a delivery to your home could cost less depending on what is agreed with each shop.')
  await expect(gains).toContainText('A leftover can end up thrown away or be ruined by time, humidity, rain or heat. That is money invested that ends in the bin.')
  await expect(gains).toContainText('Transport, time and waste are what we want to avoid.')
  await expect(real.getByRole('heading')).toHaveText('The real case behind NESTRA')
  for (const text of ['She paid about ARS 70,000.', 'She spent about ARS 50,000 on transport, which added about 71% to the price of the wood.', 'She paid for about twice the wood she used.']) await expect(real).toContainText(text)
  await expect(real).toContainText('All four told her they would use NESTRA.')
  await expect(real.getByRole('link', { name: 'Read the field notes' })).toBeVisible()
  // With the letters at twice the size the two sides go one under the other and nothing is cut.
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect((await shared.boundingBox())!.y).toBeGreaterThan((await alone.boundingBox())!.y)
})

test('Audit: the last spot says why the price drops, before and after', async ({ page }) => {
  await page.goto('/#/last-spot')
  const rule = 'El comercio cobra menos por placa cuando el grupo llega a 5 placas. Esta placa compartida es la número 5 y cuenta recién cuando los tres lugares están pagos.'
  await expect(page.getByTestId('rule')).toHaveText(rule)
  // What she pays comes first. The step per sheet is the reason and goes with the rule.
  await expect(page.locator('.lead')).toHaveText('Tu pieza ya cortada cuesta 14,68 USDC. Pedida suelta cuesta 22,00 USDC y la placa entera 43,68 USDC.')
  await expect(page.getByTestId('step')).toHaveText('Con este lugar el precio por placa baja de 43,68 USDC a 40,56 USDC para todos.')
  await expect(page.getByTestId('no-leftover')).toHaveText('Te llevás solo tu pieza, sin sobrante en tu casa. Pagás 66 % menos que por la placa entera.')
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  await expect(page.getByTestId('rule')).toHaveText(rule)
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page.getByTestId('rule')).toHaveText('The shop charges less per sheet when the group reaches 5 sheets. This shared sheet is number 5 and it counts only when all three spots are paid.')
  await expect(page.getByTestId('no-leftover')).toHaveText('You take home only your piece, with no leftover at your home. You pay 66% less than for the whole sheet.')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('The two pieces of the isotype fit once when the board is complete, and are still for who asks for less motion', async ({ page }) => {
  const moves = () => page.locator('.fitted').evaluate((words) => words.getAnimations({ subtree: true }).length)
  const together = () => page.locator('.fitted path').evaluateAll((pieces) => pieces.every((piece) => getComputedStyle(piece).transform === 'none'))
  await page.goto('/#/last-spot')
  await expect(page.locator('.fitted')).toHaveCount(0)
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.locator('.lead')).toHaveText('Todo encajó. Bajó el precio de todos')
  expect(await moves()).toBe(2)
  await expect.poll(moves).toBe(0)
  expect(await together()).toBe(true)
  // The same words and the same drawing where a sheet of another shop fills up.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/sheet/mdf-three')
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  while (await page.getByRole('button', { name: 'Que llegue otra persona' }).count()) await page.getByRole('button', { name: 'Que llegue otra persona' }).click()
  await expect(page.locator('.fitted')).toHaveText('Todo encajó.')
  expect([await moves(), await together()]).toEqual([0, true])
  // On the narrowest phone the words go to the next line before they are cut, also twice as big.
  await page.setViewportSize({ width: 320, height: 700 })
  for (const size of ['100%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${size} }` })
    expect(await page.locator('.fitted').evaluate((words) => words.getBoundingClientRect().right <= words.closest('.panel')!.getBoundingClientRect().right), size).toBe(true)
  }
})

test('The four sections have their picture in the bar and in their box of the home, at a size that is seen', async ({ page }) => {
  for (const [width, bar, box] of [[1280, 25, 72], [390, 30, 60]] as const) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    for (const name of ['cut', 'bulk', 'explore', 'inspire']) for (const [where, size] of [['nav', bar], ['.services', box]] as const) {
      const picture = page.locator(`${where} img[src="/${name}.svg"]`)
      await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth), name).toBeGreaterThan(0)
      expect((await picture.boundingBox())!.height, `${name} in ${where} at ${width} px`).toBe(size)
    }
    // Next to the name NESTRA the isotype is already there, so Home shows it only in the bar of a phone.
    await expect(page.locator('nav img[src="/icon.svg"]')).toBeVisible({ visible: width < 851 })
  }
})

test('Audit: after the demo the home leads to the order and to another one, and no longer offers the spot', async ({ page }) => {
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await page.goto('/#/')
  const savings = page.getByTestId('savings')
  // In the middle of an order there is nothing to start again.
  await expect(savings.getByTestId('took')).toContainText('Ya tomaste el último lugar.')
  await expect(savings.getByRole('button', { name: 'Tomar este lugar' })).toHaveCount(0)
  await expect(savings.getByRole('button', { name: 'Empezar otra compra' })).toHaveCount(0)
  await savings.getByRole('button', { name: 'Ver mi compra' }).click()
  for (const name of ['Cerrar la compra', 'Recuperar 5,32', 'Simular aviso del comercio', 'Ya lo retiré']) await page.getByRole('button', { name }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
  await page.goto('/#/')
  await expect(page.getByText('Falta 1 lugar en esta tabla.')).toHaveCount(0)
  await expect(savings.getByRole('button', { name: 'Tomar este lugar' })).toHaveCount(0)
  await expect(page.getByTestId('shop').first()).toContainText('Placa completa')
  // The same in the other places that offered it.
  await page.goto('/#/bulk')
  await expect(page.locator('.shared .open-row').filter({ hasText: 'MDF · 3 mm' })).toContainText('Placa completa')
  await page.goto('/#/explore')
  await expect(page.getByText('Tu lugar · 14,68 USDC')).toBeVisible()
  await expect(page.getByText('14,68 USDC si se completa')).toHaveCount(0)
  await page.goto('/#/')
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(savings.getByTestId('took')).toContainText('You took the last spot.')
  for (const name of ['See my order', 'Start another order']) await expect(savings.getByRole('button', { name })).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await savings.getByRole('button', { name: 'See my order' }).click()
  await expect(page.getByRole('heading', { name: 'My order' })).toBeVisible()
  await expect(page.getByTestId('paid-demo')).toHaveText('In this simulation the shop and the workshop are made up. Amounts are rounded to two decimals.')
  await expect(page.getByTestId('holds')).toContainText('In the version that uses Stellar 13.56 USDC would have left the program for the shop and the workshop.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  // The last spot offers another order too, and it starts on that same screen.
  await page.evaluate(() => { location.hash = '/last-spot' })
  await page.getByRole('button', { name: 'Start another order' }).click()
  await expect(page.getByTestId('units')).toHaveText('4')
  await page.evaluate(() => { location.hash = '/' })
  await expect(savings.getByRole('button', { name: 'Take this spot' })).toBeVisible()
  // And from the home.
  await page.evaluate(() => { location.hash = '/last-spot' })
  await page.getByRole('button', { name: 'Deposit 20.00' }).click()
  await page.getByRole('button', { name: 'See my order' }).click()
  for (const name of ['Close the group order', 'Get 5.32 USDC back', 'Play the shop and say it’s ready', 'I picked it up']) await page.getByRole('button', { name }).click()
  await page.evaluate(() => { location.hash = '/' })
  await savings.getByRole('button', { name: 'Start another order' }).click()
  await expect(page.getByTestId('units')).toHaveText('4')
})

test('Audit: the agent screen is one tap away from the last spot and from My order, at every step', async ({ page }) => {
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  const agent = page.locator('.actions').getByRole('button', { name: 'Comprar con tu agente de IA' })
  await page.goto('/#/last-spot')
  await expect(agent).toBeVisible()
  // The finished order is on the test network. The simulation has none, so it offers none.
  await expect(page.getByRole('button', { name: 'Ver una compra de prueba terminada' })).toHaveCount(0)
  await fits()
  const big = await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await fits()
  await page.getByRole('button', { name: /View in English/ }).click()
  await expect(page.locator('.actions').getByRole('button', { name: 'Buy with your AI agent' })).toBeVisible()
  await expect(page.locator('.lead')).toHaveText('Your piece, already cut, costs 14.68 USDC. Ordered on its own it costs 22.00 USDC and the whole sheet costs 43.68 USDC.')
  await expect(page.getByTestId('step')).toHaveText('With this spot the price per sheet drops from 43.68 USDC to 40.56 USDC for everyone.')
  await fits()
  await page.getByRole('button', { name: /Ver en español/ }).click()
  await big.evaluate((style) => (style as HTMLElement).remove())
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  // Before the pickup too, not only when the order is over.
  await expect(page.getByRole('button', { name: 'Empezar otra compra' })).toHaveCount(0)
  await expect(agent).toBeVisible()
  await fits()
  await agent.click()
  await expect(page.locator('main h1')).toHaveText('Comprar con tu agente de IA')
})

test('Audit: a case that takes a while says which step is running', async ({ page }) => {
  await page.goto('/#/what-if')
  const nobody = page.getByTestId('NobodyCame')
  await nobody.getByRole('button', { name: 'Que no se complete el grupo' }).click()
  await expect(nobody.getByTestId('doing')).toHaveText('Paso 1 de 4 · Preparando una compra de prueba…')
  await expect(nobody.getByTestId('doing')).toHaveText('Paso 3 de 4 · Devolviendo la plata de Sarah…')
  await expect(nobody.getByText('Volvieron a Mike 32,00 USDC.')).toBeVisible()
  // Once it is over there is no step left to name.
  await expect(nobody.getByTestId('doing')).toHaveCount(0)
  await page.getByRole('button', { name: 'View in English' }).click()
  await page.getByTestId('NoDelivery').getByRole('button', { name: 'Let the shop miss the deadline' }).click()
  await expect(page.getByTestId('NoDelivery').getByTestId('doing')).toHaveText('Step 2 of 3 · Waiting for the deadline to pass to ask for the refund…')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('What happened: after the pickup the purchase is told step by step, as a simulation that says so', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  // Before buying anything the story only has what the automatic people did, and it is not finished.
  await page.goto('/#/happened')
  await expect(page.locator('main h1')).toHaveText('Qué pasó en esta compra')
  await expect(page.getByTestId('story').locator('li')).toHaveCount(7)
  await expect(page.getByTestId('story-totals')).toContainText('La compra no terminó.')

  await page.goto('/#/last-spot')
  for (const name of ['Depositar 20,00', 'Ver mi compra', 'Cerrar la compra', 'Recuperar 5,32', 'Simular aviso del comercio', 'Ya lo retiré']) await page.getByRole('button', { name }).click()
  await page.getByRole('button', { name: 'Qué pasó en esta compra' }).click()
  await expect(page.locator('main h1')).toHaveText('Qué pasó en esta compra')
  await expect(page.locator('main h1')).toBeFocused()

  // It is a simulation, and it says so before the first step. Nobody here is a real person and nobody saved money.
  const how = page.getByTestId('story-simulated')
  await expect(how).toContainText('Simulación')
  await expect(how).toContainText('Estos pasos son una simulación en tu navegador. No pasaron por Stellar y no se movió dinero. Por eso no tienen hora ni enlace.')
  await expect(how).toContainText('Sarah, Mike, la cartelería y la emprendedora son personajes automáticos de la demo. No son personas reales.')
  await expect(how).toContainText('Los importes son un cálculo con USDC de prueba. Nadie ahorró dinero real.')
  expect(await how.evaluate((box) => box.compareDocumentPosition(document.querySelector('[data-testid=story]')!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBeTruthy()

  // Who joined, each deposit, the sheet filling up, the step of the price, the change, the pickup and the payments.
  const story = page.getByTestId('story')
  await expect(story.locator('li')).toHaveCount(21)
  for (const line of [
    'El comercio publicó la compra.',
    'Sarah tomó el lugar 1 de la placa compartida y depositó 58,00 USDC.',
    'La cartelería pidió 2 placas enteras y depositó 87,36 USDC.',
    'Tomaste el lugar 3 de la placa compartida y depositaste 20,00 USDC.',
    'La placa compartida se completó. Desde ahora cuenta como una placa más del grupo.',
    'La compra cerró con 5 placas. Sin la placa compartida eran 4 y cada una costaba 43,68 USDC. Con 5 cada placa cuesta 40,56 USDC con el servicio incluido.',
    'Recuperaste 5,32 USDC.',
    'El comercio avisó que el pedido está listo para retirar.',
    'Confirmaste que retiraste tu pedido. Salieron 5,99 USDC para el comercio y 7,56 USDC para el taller. Quedaron 1,13 USDC apartados en el programa por el servicio de NESTRA.',
    'La emprendedora recuperó 6,24 USDC.',
    'La emprendedora confirmó que retiró su pedido. Salieron 74,88 USDC para el comercio. Quedaron 6,24 USDC apartados en el programa por el servicio de NESTRA.',
  ]) await expect(story.getByText(line, { exact: true })).toBeVisible()
  // A simulation has no transactions, so nothing links to Stellar and nothing has a time.
  await expect(page.locator('main a[href*="stellar.expert"], main .story a, main time')).toHaveCount(0)

  // The sums add up to the cent: what went in is what went back plus what was paid.
  const totals = page.getByTestId('story-totals')
  for (const [label, amount] of [['Depositado entre todos', '284,72'], ['Volvió a los compradores', '41,36'], ['Pagado al comercio', '187,20'], ['Pagado al taller', '37,44'], ['Apartado por el servicio de NESTRA', '18,72'], ['Sigue guardado en el programa', '0,00']] as const) {
    await expect(totals.locator('.line', { hasText: label })).toContainText(`${amount} USDC`)
  }
  await expect(totals).toContainText('Las cuentas cierran. Todo lo depositado volvió o se pagó.')
  await expect(page.getByTestId('pretend')).toHaveCount(0) // said once, on the first screen
  await expect(page.getByTestId('whose')).toHaveText('Esta es tu compra en la simulación. Vos sos Emily.')

  // On a 360 px phone, also with the letters at twice the size, in both languages.
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await fits()
  /** No amount is cut in two rows. */
  const whole = async () => expect(await page.getByTestId('story-totals').locator('.line b').evaluateAll((all) => all.filter((one) => one.getClientRects().length > 1 || one.scrollWidth > one.clientWidth).length)).toBe(0)
  await whole()
  const big = await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await fits()
  await whole()
  await page.getByRole('button', { name: /View in English/ }).click()
  await expect(page.locator('main h1')).toHaveText('What happened in this order')
  await fits()
  await whole()
  await big.evaluate((style) => (style as HTMLElement).remove())
  await expect(page.getByTestId('story-simulated')).toContainText('These steps are a simulation in your browser. They did not go through Stellar and no money moved.')
  await expect(page.getByTestId('story-simulated')).toContainText('The amounts are a calculation on test USDC. Nobody saved real money.')
  await expect(story.getByText('The group order closed with 5 sheets. Without the shared sheet there were 4 at 43.68 USDC each. With 5 each sheet costs 40.56 USDC with the service included.', { exact: true })).toBeVisible()
  await expect(story.getByText('You confirmed the pickup. 5.99 USDC went to the shop and 7.56 USDC to the workshop. 1.13 USDC stayed set aside in the program for the NESTRA service.', { exact: true })).toBeVisible()
  await expect(page.getByTestId('story-totals')).toContainText('The sums add up. Everything deposited went back or was paid.')
  await page.getByRole('button', { name: /Ver en español/ }).click()

  // The way back, and the other way in: the finished purchase in My project.
  await page.getByRole('button', { name: '← Volver' }).click()
  await expect(page.locator('main h1')).toHaveText('Mi compra')
  await page.goto('/#/project')
  await page.getByTestId('history').getByRole('button', { name: 'Qué pasó en esta compra' }).click()
  await expect(page.getByTestId('story').locator('li')).toHaveCount(21)
  // The finished order of the team is on Stellar. The simulation has only theirs, and does not pass it off as that one.
  await page.goto('/#/happened/reference')
  await expect(page.getByTestId('whose')).toHaveText('Esto no es la compra de prueba terminada que hizo el equipo. Esa quedó en la red de prueba de Stellar y la simulación no la lee. Esta es tu compra en la simulación. Vos sos Emily.')
  // Before taking a spot there is no order of theirs to tell.
  await page.evaluate(() => localStorage.clear())
  await page.goto('/?lang=es#/happened/57')
  await expect(page.getByTestId('whose')).toHaveText('La simulación no lee la compra número 57. Las compras con número están en la red de prueba de Stellar. Todavía no tomaste tu lugar. Esto es lo que ya hicieron los personajes automáticos.')
  await page.goto('/?lang=es#/happened/abc')
  await expect(page.getByRole('alert')).toHaveText('Lo que sigue a la barra en esta dirección no es un número de compra.')
  await page.goto('/?lang=en#/happened')
  await expect(page.getByTestId('story-no-number')).toHaveCount(0)
  await expect(page.getByTestId('whose')).toHaveText('You have not taken your spot yet. This is what the automatic characters have done so far.')
  expect(errors).toEqual([])
})

test('Audit: the plan of Cut becomes a shared sheet that somebody else can join, and the simulation says it is one and links nothing', async ({ page }) => {
  const errors: string[] = []
  const asked: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => { if (/stellar-sdk|smart-account-kit|\/stellar\/(?!network)|assets\/(esm|xdr|contract)-/.test(request.url())) asked.push(request.url()) })
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.goto('/#/cut')
  await part(page, 'Compartir placa')
  const own = page.getByTestId('own')
  await expect(own.getByText('Compartí esta placa con otra persona')).toBeVisible()
  // Said before anything is tapped: it is a simulation, and whose prices these are.
  await expect(own.getByText('En esta simulación no se manda nada. En la versión que usa Stellar estos mismos números van al contrato de NESTRA. El contrato es el programa que guarda la plata.', { exact: true })).toBeVisible()
  await expect(own.getByText('El comercio de ejemplo vende 2 placas. Con una vendida cada placa cuesta 43,68 USDC y con las dos baja a 40,56 USDC para todos.', { exact: true })).toBeVisible()
  await expect(own.getByText('Es un precio de ejemplo. Es el mismo para cualquier material y medida. En Explorar cada comercio inventado tiene su propio precio.', { exact: true })).toBeVisible()
  // Whoever opens the sheet chooses how long it stays open. A day is marked, and a quarter of an hour is there to try the closing.
  const lasts = own.getByRole('group', { name: '¿Cuánto tiempo queda abierta?' }).getByRole('radio')
  await expect(lasts).toHaveCount(3)
  await expect(own.getByRole('radio', { name: '15 minutos · para probar cómo se cierra' })).not.toBeChecked()
  await expect(own.getByRole('radio', { name: '24 horas' })).toBeChecked()
  await own.getByRole('radio', { name: '7 días' }).check()
  await expect(own.getByRole('radio', { name: '24 horas' })).not.toBeChecked()
  await expect(own.getByText('En la simulación nada espera. En la versión que usa Stellar la compra se publica con ese plazo. Si nadie toma el otro lugar, cuando pasa ese tiempo la cerrás desde acá y el contrato te devuelve todo. Un comercio real pondría su propia fecha de cierre, de hasta 30 días.', { exact: true })).toBeVisible()
  // The biggest piece: 60 % of 42, plus 60 % of the 3.50 of cutting, plus 4 %.
  const deposit = own.locator('.line b').nth(1)
  await expect(deposit).toHaveText('28,39 USDC')
  // The same with the lower price, which is the one they pay when the sheet fills.
  await expect(own.locator('.line b').first()).toHaveText('26,52 USDC')
  // Drawn as one place for each person, although two pieces go in the open one.
  await expect(own.locator('.plan .piece')).toHaveText(['Vos', 'B + C'])
  await expect(own.locator('.plan .piece.open')).toHaveCount(1)
  await expect(own.getByText('Es lo máximo que puede costar ese lugar. Incluye su parte del corte, con los precios de corte de Costos, y el 4 % de servicio.')).toBeVisible()
  // Somebody has to be left for the other spot, and somebody has to be them.
  const pick = (label: string) => own.getByLabel(label)
  const open = own.getByRole('button', { name: 'Simular esta placa' })
  await pick('A · 690 × 760 mm').uncheck()
  await expect(open).toBeDisabled()
  await expect(own.getByText('Marcá al menos una pieza tuya y dejá al menos una para la otra persona.')).toBeVisible()
  await pick('C · 460 × 304 mm').check()
  await expect(deposit).toHaveText('7,57 USDC')
  // The other two do not make a rectangle, so they are drawn apart and in one colour.
  await expect(own.locator('.plan .piece')).toHaveText(['Vos', 'A', 'B'])
  await expect(own.locator('.plan .piece.open.color-0')).toHaveCount(2)
  // Without a price per pass there is no cutting in the deposit, and the note does not say there is.
  await part(page, 'Costos')
  await page.getByLabel('Precio por pasada (en USDC de prueba)').fill('')
  await part(page, 'Compartir placa')
  await expect(deposit).toHaveText('6,99 USDC')
  await expect(own.getByText('Es lo máximo que puede costar ese lugar con el 4 % de servicio. No incluye corte porque en Costos no hay un costo de corte calculado.', { exact: true })).toBeVisible()
  await expect(own.getByText(/Incluye su parte del corte/)).toHaveCount(0)
  // The cutting is the one of the page: another price per pass is another deposit.
  await part(page, 'Costos')
  await page.getByLabel('Precio por pasada (en USDC de prueba)').fill('1')
  await part(page, 'Compartir placa')
  await expect(deposit).toHaveText('8,15 USDC')
  await fits()

  await open.click()
  await expect(own.getByText('Lo que guardaría el contrato')).toBeVisible()
  const spots = own.locator('.own-spots li')
  await expect(spots).toHaveCount(2)
  // The share means something before its number, and the exact one is still there to compare with the contract.
  await expect(spots.nth(0)).toHaveText('C · 460 × 304 mm16,0 % de las piezas · 139.840 mm² · Corte 1,12 USDCTuyo · Depósito 8,15 USDCEl contrato guardaría su parte como 139840')
  await expect(spots.nth(1)).toHaveText('A · 690 × 760 mm + B · 460 × 456 mm84,0 % de las piezas · 734.160 mm² · Corte 5,88 USDCLugar libreEl contrato guardaría su parte como 734160')
  await expect(own.getByText('El contrato guarda la parte de cada lugar y lo que cobra el taller por él. La parte es el área de sus piezas en mm². El dibujo no se guarda. El contrato lo revisa en el paso del plano de corte.')).toBeVisible()
  await expect(own.getByText('En esta simulación no se manda nada. En la versión que usa Stellar estos mismos números van al contrato de NESTRA. El contrato es el programa que guarda la plata.', { exact: true })).toBeVisible()
  // Nothing was sent, so there is no step, no link and no deposit to get back.
  await expect(own.getByRole('link')).toHaveCount(0)
  await expect(own.locator('.own-steps')).toHaveCount(0)
  await expect(own.getByRole('button', { name: /recuperar/ })).toHaveCount(0)
  await fits()
  const big = await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await fits()
  await page.getByRole('button', { name: /View in English/ }).click()
  await expect(own.getByText('What the contract would store')).toBeVisible()
  await expect(spots.nth(1)).toHaveText('A · 690 × 760 mm + B · 460 × 456 mm84.0% of the pieces · 734,160 mm² · Cutting 5.88 USDCOpen spotThe contract would store its share as 734160')
  await expect(spots.nth(0)).toHaveText('C · 460 × 304 mm16.0% of the pieces · 139,840 mm² · Cutting 1.12 USDCYours · Deposit 8.15 USDCThe contract would store its share as 139840')
  await expect(own.getByText('This simulation sends nothing. In the version that uses Stellar these same numbers go to the NESTRA contract. The contract is the program that holds the money.', { exact: true })).toBeVisible()
  await fits()
  await own.getByRole('button', { name: 'Try another plan' }).click()
  await expect(own.getByRole('button', { name: 'Simulate this sheet' })).toBeVisible()
  await expect(own.getByText('The example shop sells 2 sheets. With one sold each sheet costs 43.68 USDC and with both it drops to 40.56 USDC for everyone.', { exact: true })).toBeVisible()
  await expect(own.getByText('It is an example price. It is the same for any material and size. In Explore each made-up shop has its own price.', { exact: true })).toBeVisible()
  // What was chosen is still chosen for the next plan.
  await expect(own.getByRole('group', { name: 'How long does it stay open?' }).getByRole('radio', { name: '7 days' })).toBeChecked()
  await expect(own.getByRole('radio', { name: '15 minutes · to try how it closes' })).toBeVisible()
  await expect(own.getByRole('radio', { name: '24 hours' })).not.toBeChecked()
  await fits()
  await big.evaluate((style) => (style as HTMLElement).remove())
  await fits()
  await page.getByRole('button', { name: /Ver en español/ }).click()

  // What the contract would refuse is said here, and then there is nothing to tap.
  await page.goto('/#/cut/mdf/690x760')
  await part(page, 'Compartir placa')
  await expect(own.getByText('Para compartir una placa hacen falta de 2 a 40 piezas. Tu plano tiene 1.')).toBeVisible()
  await expect(own.getByRole('button')).toHaveCount(0)
  // A link needs the network, and here it says so instead of inventing a purchase.
  await page.goto('/#/join/41/0/mdf/690x760,460x456')
  await expect(page.getByText('Compartir una placa por link necesita la red de prueba de Stellar.')).toBeVisible()
  // Copies of one piece are told apart by their number.
  await page.goto('/#/cut/mdf/150x100x2,300x200')
  await part(page, 'Compartir placa')
  await expect(own.locator('.own-pick label')).toHaveText([' A1 · 150 × 100 mm', ' A2 · 150 × 100 mm', ' B · 300 × 200 mm'])
  expect(asked).toEqual([])
  expect(errors).toEqual([])
})

test('W2: once an order that came undone gave everything back, another one can start', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('nestra-simulation', JSON.stringify({ step: 'returned' })))
  await page.goto('/#/purchase')
  await page.reload()
  await page.getByRole('button', { name: 'Empezar otra compra' }).click()
  await expect(page).toHaveURL(/#\/last-spot$/)
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeVisible()
})

test('Outside review: a shared link keeps the language and the simulation of who sends it', async ({ page }) => {
  for (const [from, way] of [['/?simulation&lang=en#/last-spot', '/?simulation&lang=en#/last-spot'], ['/?lang=en#/last-spot', '/?lang=en#/last-spot']] as const) {
    await page.goto(from)
    await page.getByText('Share the link to this sheet').click()
    const message = new URL((await page.getByRole('link', { name: 'WhatsApp' }).getAttribute('href'))!).searchParams.get('text')!
    expect(message.endsWith(new URL(way, page.url()).href), message).toBe(true)
  }
})

test('The demo says it is one once, on the first screen, and the foot of every screen keeps saying it', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('pretend')).toHaveText('Estás en una demo. No se cobra nada de verdad.')
  // Starting over says who it is for.
  await expect(page.locator('footer').getByRole('button', { name: 'Reiniciar demo para otra persona' })).toHaveAttribute('title', 'Empieza de nuevo para que otra persona la pruebe desde cero.')
  for (const [says, change] of [['Simulación en tu navegador · Sin dinero real', 'View in English'], ['Simulation in your browser · No real money', 'Ver en español']] as const) {
    for (const screen of ['cut', 'bulk', 'explore', 'inspire', 'last-spot', 'purchase', 'seller', 'project', 'post', 'what-if', 'judge', 'cheat', 'agent', 'glossary', 'happened', 'sheet/mdf-three', 'home']) {
      await page.evaluate((to) => { location.hash = `/${to}` }, screen)
      await expect(page.locator('main h1')).toBeVisible()
      await expect(page.getByTestId('pretend'), screen).toHaveCount(0)
      await expect(page.locator('footer').getByText(says), screen).toBeVisible()
    }
    await page.getByRole('button', { name: change }).click()
  }
  await page.reload() // and not again on the next visit
  await expect(page.locator('main h1')).toBeVisible()
  await expect(page.getByTestId('pretend')).toHaveCount(0)
})

test('A broken link and a wrong number are explained in the language of the page', async ({ page }) => {
  await page.goto('/#/no-such-page')
  await expect(page.getByText('Esa página no existe. Te dejamos en el inicio.')).toBeVisible()
  await expect(page.locator('main h1')).toBeVisible()
  await page.goto('/#/bulk/long-gone')
  await expect(page.getByText('Esa compra ya no está. Estas son las que siguen abiertas.')).toBeVisible()
  await page.goto('/#/bulk')
  await expect(page.locator('main h1')).toBeVisible()
  await expect(page.locator('.lost')).toHaveCount(0)

  await page.goto('/#/cut')
  const width = page.getByRole('group', { name: 'Pieza A' }).getByRole('spinbutton', { name: 'Ancho' })
  await width.fill('99999')
  await expect(width).toHaveValue('5000')
  await expect(width).toHaveAccessibleDescription('El máximo es 5000')
  await width.fill('300')
  await expect(width).toHaveAccessibleDescription('')
  await width.fill('')
  await width.blur()
  await expect(width).toHaveAccessibleDescription('De 1 a 5000')
  await expect(width).toHaveAttribute('aria-invalid', 'true')

  await page.goto('/#/post')
  const wide = page.getByRole('spinbutton', { name: 'Ancho (mm)' })
  await wide.fill('')
  await page.getByRole('button', { name: 'Publicar en esta demo' }).click()
  await expect(wide).toBeFocused()
  await expect(wide).toHaveAccessibleDescription('De 1 a 5000')
  await expect(page.getByText('Escribí dónde está y cómo está')).toBeVisible()
  await wide.fill('400')
  await page.getByLabel('Zona y estado').fill('Centro. Sin uso')
  await page.getByRole('button', { name: 'Publicar en esta demo' }).click()
  await expect(page).toHaveURL(/#\/offer\/own-/)
})

/** The rows where a name and an amount share a line, with less than 12 px between them, and the amounts cut in two lines. */
const tight = () => [...document.querySelectorAll('main tr, main .line')].flatMap((row) => {
  const [name, amount] = row.matches('tr') ? [row.querySelector('th'), row.querySelector('td')] : [row.children[0], row.children[1]]
  if (!name || !amount || !/\d[.,]\d\d/.test(amount.textContent ?? '')) return []
  const text = (part: Element) => { const range = document.createRange(); range.selectNodeContents(part); return [...range.getClientRects()] }
  const prices = [...row.querySelectorAll('b, s')].filter((one) => /^[$\d]/.test(one.textContent ?? '') && text(one).some(({ top }, _, all) => Math.abs(top - all[0]!.top) > 4))
  const left = text(name), right = text(amount)
  const gaps = right.flatMap((b) => left.filter((a) => a.top < b.bottom - 2 && b.top < a.bottom - 2).map((a) => b.left - a.right))
  const gap = Math.min(99, ...gaps)
  return gap < 12 || prices.length ? [`${row.textContent} ${Math.round(gap)} px`] : []
})

test('Outside review: on a phone a name and its price never touch, and no price is cut in two lines', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('nestra-simulation', JSON.stringify({ step: 'picked' })))
  for (const step of ['none', 'picked']) {
    await page.evaluate((to) => localStorage.setItem('nestra-simulation', JSON.stringify({ step: to })), step)
    for (const lang of ['es', 'en']) {
      await page.goto(`/?lang=${lang}#/last-spot`)
      await page.reload()
      await expect(page.getByTestId('emily')).toBeVisible()
      for (const width of [320, 360, 390]) {
        await page.setViewportSize({ width, height: 740 })
        for (const screen of ['last-spot', 'purchase', 'seller', 'post', 'cut', 'offer/eucalyptus', 'sheet/mdf-three', 'happened']) {
          await page.evaluate((to) => { location.hash = `/${to}` }, screen)
          await expect(page.locator('main h1')).toBeVisible()
          expect(await page.evaluate(tight), `${screen} ${lang} ${width} ${step}`).toEqual([])
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${screen} ${lang} ${width}`).toBeLessThanOrEqual(0)
        }
      }
    }
  }
})

test('Outside review: with the keyboard the first stop skips the menu, and leaves the address alone', async ({ page, browserName }) => {
  await page.goto('/#/explore')
  const skip = page.getByRole('link', { name: 'Ir al contenido' })
  await expect(page.locator('main h1')).toBeVisible()
  await expect(skip).not.toBeInViewport()
  // Safari only stops on links with the keyboard when the person asks for it.
  if (browserName === 'webkit') await skip.focus()
  else await page.keyboard.press('Tab')
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
  await expect(page).toHaveURL(/#\/explore$/)
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page.getByRole('link', { name: 'Skip to the content' })).toHaveCount(1)
})

test('Outside review: the drawing of a sheet is told in words, with its size and its pieces', async ({ page }) => {
  await page.goto('/#/last-spot')
  await expect(page.getByRole('img', { name: 'Plano de la placa de 1200 × 800 mm. Piezas Sarah 690 × 760 mm, Mike 460 × 456 mm, Lugar libre 460 × 304 mm.' })).toBeVisible()
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page.getByRole('img', { name: /^Plan of the 1200 × 800 mm sheet\. Pieces Sarah 690 × 760 mm, Mike 460 × 456 mm, Open spot 460 × 304 mm\.$/ })).toBeVisible()
  // The small ones are inside a button that says the same, and then they say nothing.
  await page.goto('/#/explore')
  await expect(page.getByTestId('shop').first()).toBeVisible()
  expect(await page.locator('main button .plan:not([aria-hidden=true])').count()).toBe(0)
})

test('Outside review: on a computer the deposit stays in view, and what gets the focus is not behind it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/#/last-spot')
  const deposit = page.getByRole('button', { name: 'Depositar 20,00' })
  await expect(deposit).toBeInViewport({ ratio: 1 })
  await expect(page.getByTestId('term')).toHaveText('En la simulación no hay plazos. En la versión que usa Stellar la oferta queda abierta 29 días. Si la placa no se completara, al terminar ese plazo cerrarías la compra y recuperarías todo. El comercio tendría hasta 7 días después de esos 29 para avisar que está listo, aunque la compra se cierre antes. Si no avisara podrías recuperar todo.')
  // Down the screen, field by field, nothing that has the focus is covered by the button.
  const trip = page.getByLabel('Tu viaje ida y vuelta a Taller Norte (opcional, en USDC de prueba)')
  await trip.focus()
  const [field, button] = [(await trip.boundingBox())!, (await deposit.boundingBox())!]
  expect(field.y + field.height <= button.y || field.y >= button.y + button.height).toBe(true)
  await deposit.click()
  await expect(page.getByRole('button', { name: 'Ver mi compra' })).toBeInViewport({ ratio: 1 })
})

test('Outside review: Explore searches first, saving in Cut is not the main step, and the fee of NESTRA says what it is', async ({ page }) => {
  await page.goto('/#/explore')
  const [search, publish] = [(await page.getByRole('searchbox').boundingBox())!, (await page.getByRole('button', { name: '+ Publicar' }).boundingBox())!]
  expect(search.y).toBeLessThan(publish.y)
  await page.goto('/#/cut')
  await expect(page.getByRole('button', { name: 'Guardar' })).toHaveClass(/outline/)
  await page.goto('/#/agent')
  await page.getByRole('button', { name: 'Ver el último lugar' }).click()
  await expect(page).toHaveURL(/#\/last-spot$/)
  // Passing a leftover on has a contribution that is all for NESTRA, and selling it has 4 % on each side.
  const [fixed, sale] = [page.getByText('Va entero a NESTRA por conectarlos y organizar la entrega.'), page.getByText('Servicio de NESTRA (4 % de cada lado)', { exact: true })]
  await page.goto('/#/post')
  await expect(fixed).toBeVisible()
  await expect(page.locator('.line').filter({ hasText: 'Aporte de quien lo retira' })).toContainText('2,00 USDC')
  await expect(page.getByText('Recibís', { exact: true })).toHaveCount(0)
  await expect(sale).toHaveCount(0)
  await page.getByLabel('¿Cómo lo ofrecés?').selectOption('sell')
  await expect(sale).toBeVisible()
  await expect(fixed).toHaveCount(0)
  await page.goto('/#/offer/eucalyptus')
  await expect(fixed).toBeVisible()
  await expect(page.getByText('Recibe quien lo ofrece', { exact: true })).toHaveCount(0)
  await page.goto('/#/offer/eucalyptus-sale')
  await expect(sale).toBeVisible()
})

test('Explore: a search says how much it found next to the box, and leads to it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/#/explore')
  const box = page.getByRole('searchbox')
  const lead = page.getByRole('button', { name: /^Ver lo que encontramos/ })
  await expect(lead).toHaveCount(0)
  await box.fill('denim')
  const cards = page.locator('.gallery > *')
  await expect(lead).toHaveText(`Ver lo que encontramos (${await cards.count()}) ↓`)
  await expect(lead).toBeInViewport()
  await expect(cards.first()).not.toBeInViewport()
  await lead.click()
  await expect(cards.first()).toBeInViewport()
  // The search key of the phone does the same.
  await page.evaluate(() => scrollTo(0, 0))
  await box.press('Enter')
  await expect(cards.first()).toBeInViewport()
})
