import { expect, test } from '@playwright/test'
import jsQR from 'jsqr'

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
  await expect(page.getByTestId('holds')).toContainText('Del programa salieron 13,56 USDC para el comercio y el taller. El servicio de NESTRA queda apartado en el programa. En esta demo el comercio es nuestro contrato Demo.')
  // What leaves the program and what stays in it, as the contract moves it.
  for (const label of ['Salieron del programa en esta operación', 'Queda apartado en el programa']) await expect(page.getByText(label, { exact: true })).toBeVisible()
  await expect(page.getByTestId('paid-demo')).toHaveText('En esta demo el comercio es nuestro contrato Demo y el taller es una cuenta automática de la misma demo. Los importes están redondeados a dos decimales.')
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
    for (const screen of ['home', 'cut', 'bulk', 'explore', 'inspire', 'last-spot', 'purchase', 'seller', 'project', 'post', 'what-if', 'agent', 'glossary', 'compare', 'happened', 'offer/eucalyptus', 'shop/dos-tablas', 'sheet/tiles-three', 'sheet/paint-four']) {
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
  for (const screen of ['home', 'cut', 'bulk', 'explore', 'inspire', 'last-spot', 'purchase', 'seller', 'project', 'post', 'what-if', 'agent', 'glossary', 'compare', 'happened', 'offer/eucalyptus', 'shop/dos-tablas', 'sheet/tiles-three', 'sheet/paint-four']) {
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
    ['home', '.motto', 'Más proyectos. Menos desperdicio.'], ['cut', 'main h1', 'Calculá tus cortes'], ['explore', 'main h1', 'Explorá materiales'],
    ['bulk', 'main h1', 'Comprá en grupo'], ['inspire', '.choice', 'Un material publicado'], ['purchase', '.steps', 'Depositado'],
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
  await press('Ver ideas')
  await expect(page.getByText('Ideas para este material · 3')).toBeAttached()
  await at('[aria-live]')
  await page.goto('/#/explore')
  await page.getByRole('searchbox').or(page.locator('main input:not([type=checkbox]):not([type=number])')).first().fill('zzz')
  await expect(page.getByRole('status')).toContainText('No encontramos nada así')
})

test('A17 without an AI key: Inspire starts from a posted material, a needed one or an offcut', async ({ page }) => {
  await page.goto('/#/inspire')
  await page.getByRole('button', { name: 'Ver ideas' }).click()
  await expect(page.getByTestId('idea')).toHaveCount(3)
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await expect(page.getByText('¡Último lugar!')).toBeVisible()

  await page.goto('/#/inspire')
  await page.getByRole('button', { name: 'El que necesito' }).click()
  await page.getByRole('button', { name: 'Ver ideas' }).click()
  await expect(page.getByTestId('idea').locator('.plan .piece').first()).toBeVisible()
  await expect(page.getByText(/Usa el \d+\s% del material/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Buscar este material' }).click()
  await expect(page.getByRole('heading', { name: 'Explorá materiales' })).toBeVisible()

  await page.goto('/#/inspire')
  await page.getByRole('button', { name: 'Un sobrante mío' }).click()
  await page.getByLabel('Ancho (mm)').fill('350')
  await page.getByRole('button', { name: 'Ver ideas' }).click()
  await page.getByRole('button', { name: 'O publicá tu sobrante' }).click()
  await expect(page.getByLabel('Ancho (mm)')).toHaveValue('350')
})

test('A20: Inspire shows the thing finished, answers what the person asks and says what cannot be made', async ({ page }) => {
  await page.goto('/#/inspire')
  await page.getByRole('button', { name: 'Un sobrante mío' }).click()
  const wish = page.getByLabel('Escribí lo que tenés en mente')
  await wish.fill('una caja para regalar')
  await wish.press('Enter')
  const box = page.getByTestId('idea').filter({ hasText: 'Caja con tapa' })
  const picture = box.getByRole('img', { name: 'Caja con tapa · MDF · 3 mm' })
  await picture.scrollIntoViewIfNeeded()
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(840)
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

test('A22: in the made-up shops, people wait on open sheets, and taking a spot fills them', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('shop')).toHaveCount(7)
  await page.getByRole('button', { name: 'Ver todo' }).click()
  await expect(page.getByText('Comercios, personas y precios inventados para esta demo.')).toBeVisible()
  await page.getByRole('button', { name: /^Taller Norte/ }).click()
  await page.getByTestId('row').getByRole('button').first().click()
  const queue = page.getByTestId('queue')
  await expect(queue).toContainText('Faltan 2 personas')
  await expect(page.getByText('59 % menos que comprar todo')).toBeVisible()
  await expect(page.getByText('Esto es una simulación y no pasa por Stellar')).toBeVisible()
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
  // Paint is shared by the litre, and there is nothing to cut out of it.
  await page.goto('/#/sheet/paint-four')
  await expect(page.getByText('5 litros en su envase')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Más ideas con Inspire' })).toHaveCount(0)
  await page.goto('/#/inspire/paint-four')
  await expect(page.getByText(/ya no está/)).toBeVisible()
  await page.goto('/#/shop/nobody')
  await expect(page.getByText('Ese comercio no está en la demo.')).toBeVisible()
})

test('A20: a purpose no idea of this material is for still has an answer', async ({ page }) => {
  await page.goto('/#/inspire/tiles-three')
  await page.getByRole('button', { name: 'Jugar' }).click()
  await expect(page.getByTestId('note')).toContainText('Lo que sí podés hacer')
  await expect(page.getByTestId('idea')).toHaveCount(3)
  await expect(page.getByRole('button', { name: 'Jugar' })).toBeEnabled()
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
  await page.getByLabel('Material').selectOption('marble-two')
  await expect(page.locator('.says.mine')).toHaveCount(0)
})

test('A21: every material in the market shows, in small, what it is for and what to make with it', async ({ page }) => {
  await page.goto('/#/explore')
  const cards = page.locator('.card')
  for (const card of await cards.all()) {
    await expect(card.locator('.makes')).toContainText('Para ')
    await expect(card.locator('.makes img')).toHaveCount(3)
  }
  for (const [name, material] of [['Resmas A4', 'reams'], ['Acrílico · 3 mm', 'acrylic'], ['MDF · 3 mm', 'mdf']] as const) {
    await page.goto('/#/explore')
    await cards.filter({ hasText: name }).getByRole('button').first().click()
    const uses = page.getByTestId('uses')
    const first = uses.locator('.minis button').first()
    await first.scrollIntoViewIfNeeded()
    await expect.poll(() => first.locator('img').evaluate((img: HTMLImageElement) => `${img.naturalWidth} ${img.currentSrc}`)).toMatch(new RegExp(`^840 .*-${material}\\.webp$`))
    await expect(page.getByTestId('idea')).toHaveCount(0) // small until somebody asks
    await first.click()
    await uses.getByText('Cómo se hace').click()
    await expect(uses.locator('ol li')).toHaveCount(3)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await uses.getByRole('button', { name: 'Más ideas con Inspire' }).click()
    await expect(page.getByTestId('idea')).toHaveCount(3) // for that same material, without asking again
    await expect(page.locator('.inspire')).toContainText(name)
  }
  // A material that paper cannot be, and a saved link to a post that was taken down: both have an answer.
  await page.goto('/#/inspire/reams')
  await page.getByLabel('Escribí lo que tenés en mente').fill('posavasos')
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
  await page.getByRole('button', { name: 'Un sobrante mío' }).click()
  await page.getByRole('button', { name: 'Ver ideas' }).click()
  await expect(page.getByText('Idea de la IA')).toHaveCount(3)
  await expect(page.getByText('Idea 0')).toHaveCount(0)
  expect(asked).toEqual({ material: 'mdf', w: 300, h: 200, noCuts: false })
  // The ideas were for that size: with another one they go away.
  await page.getByLabel('Ancho (mm)').fill('100')
  await expect(page.getByTestId('idea')).toHaveCount(0)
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
  await expect(holds).toContainText('Tus 20,00 USDC están apartados')
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  for (const [button, text] of [['Cerrar la compra', '5,32 USDC que ya podés recuperar'], ['Recuperar 5,32', 'ya volvieron a vos'], ['Simular aviso', 'guarda 14,68'], ['Ya lo retiré', 'No queda nada tuyo']] as const) {
    await page.getByRole('button', { name: button }).click()
    await expect(holds).toContainText(text)
  }
  await holds.getByText('¿Quién la puede mover?').click()
  await expect(holds).toContainText('el árbitro es el equipo de NESTRA')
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
  await expect(page.getByTestId('holds')).toContainText('El árbitro solo puede pagarle al comercio o devolverte la plata')
  await page.getByRole('button', { name: 'Se resolvió y ya lo retiré' }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
})

test('W4: the sheet has a link, a WhatsApp message and a QR', async ({ page }) => {
  await page.goto('/#/last-spot')
  await page.getByText('Compartir esta placa').click()
  const link = new URL('/#/last-spot', page.url()).href
  const message = new URL((await page.getByRole('link', { name: 'WhatsApp' }).getAttribute('href'))!).searchParams.get('text')!
  expect(message.endsWith(link)).toBe(true)
  for (const part of ['14,68', '22,00', '43,68', '40,56', 'Falta 1 lugar']) expect(message).toContain(part)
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
  expect(head).toContain('og:image')
  expect(head).not.toContain('%SITE%')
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

test('A18: a part dragged onto another, or out of the sheet, is refused', async ({ page }) => {
  await page.goto('/#/what-if')
  const panel = page.getByTestId('OnTop')
  const check = panel.getByRole('button', { name: 'Revisar el plano' })
  await check.click()
  await expect(panel).toContainText('Plano aprobado')
  const emily = panel.getByText('Emily', { exact: true })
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

test('W6: it opens in the language of the browser, and a link can choose', async ({ browser }) => {
  for (const [locale, address, lang] of [['es-AR', '/', 'es'], ['en-US', '/', 'en'], ['pt-BR', '/', 'en'], ['es-AR', '/?lang=en', 'en'], ['en-US', '/?lang=es', 'es']]) {
    const context = await browser.newContext({ locale })
    const page = await context.newPage()
    await page.goto(address!)
    await expect(page.locator('html')).toHaveAttribute('lang', lang!)
    await expect(page.locator('h1')).toContainText(lang === 'es' ? 'Comprá lo justo' : 'Buy what you need')
    await context.close()
  }
})

test('W6: the language somebody chose stays, even over the link they came with', async ({ page }) => {
  await page.goto('/?lang=es')
  await expect(page).toHaveTitle('NESTRA · Comprá lo justo a mejor precio')
  await page.getByRole('button', { name: 'View in English' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: 'Cut', exact: true }).click()
  await expect(page).toHaveTitle('Plan your cuts · NESTRA')
  // Whoever does not use a mouse starts at the new screen.
  await expect(page.getByRole('heading', { name: 'Plan your cuts' })).toBeFocused()
  // Changing the language also changes the address, and Back still goes back.
  await page.goto('/?lang=es#/explore')
  await page.getByRole('button', { name: 'Cut', exact: true }).click()
  await page.getByRole('button', { name: 'View in English' }).click()
  await page.goBack()
  await expect(page).toHaveTitle('Explore materials · NESTRA')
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
  await page.getByRole('button', { name: 'Compartir este plan' }).click()
  await expect(page.getByRole('status')).toHaveText('Enlace copiado ✓')
  const link = await page.evaluate(() => navigator.clipboard.readText())
  expect(link).toMatch(/#\/cut\/acrylic\/300x760,460x456,460x304x2\/turn$/)
  // What was copied is that plan, and not the next one.
  await page.getByLabel('Permitir giro').uncheck()
  await expect(page.getByRole('status')).toHaveText('')
  const other = await context.newPage()
  await other.goto(link)
  await expect(other.getByLabel('Material')).toHaveValue('acrylic')
  await expect(other.getByLabel('Ancho').first()).toHaveValue('300')
  await expect(other.getByLabel('Permitir giro')).toBeChecked()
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
  await expect(page.getByText('Entre pieza y pieza quedan 10 mm para la sierra.')).toBeVisible()
  await expect(page.locator('.panel .big')).toHaveText('91,0 %')
  await expect(page.getByRole('button', { name: 'Ver el último lugar' })).toBeVisible()
  // A published sheet is larger, so the same pieces cover less of it.
  await page.getByLabel('Medida de la placa').selectOption({ label: 'MDF 5,5 mm · 1830 × 2600 mm' })
  await expect(page.getByText('Medida que publica Sodimac en su web para MDF 5,5 mm. El material que elegiste no es ese. Confirmá con tu comercio que venga en esta medida.')).toBeVisible()
  // A size published for a material of the list brings that material. One for another product never changes it.
  await expect(page.getByLabel('Material')).toHaveValue('mdf')
  await page.getByLabel('Medida de la placa').selectOption('acrylic')
  await expect(page.getByLabel('Material')).toHaveValue('acrylic')
  await expect(page.getByText('Medida que publica Mayorista de Acrílicos en su web para Acrílico 3 mm.')).toBeVisible()
  await expect(page.getByText('El material que elegiste no es ese.')).toHaveCount(0)
  await page.getByLabel('Material').selectOption('mdf')
  await expect(page.getByText('El material que elegiste no es ese.')).toBeVisible()
  await page.getByLabel('Medida de la placa').selectOption('mdf-5')
  await expect(page.getByLabel('Material')).toHaveValue('mdf')
  await expect(page.locator('.panel .big')).toHaveText('18,4 %')
  await expect(page.getByRole('button', { name: 'Ver el último lugar' })).toHaveCount(0)
  await expect(page.locator('.plan')).toHaveAttribute('style', /aspect-ratio: 0\.70/)
  // Any other sheet, typed. The largest piece fits in it only when turned.
  await page.getByLabel('Medida de la placa').selectOption('other')
  await page.getByLabel('Ancho de la placa').fill('2000')
  await page.getByLabel('Alto de la placa').fill('720')
  await expect(page.getByText('Entra si permitís girar las piezas.')).toBeVisible()
  await page.getByLabel('Permitir giro').check()
  await expect(page.locator('.panel .big')).toHaveText('60,7 %')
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
  await expect(page.getByRole('button', { name: 'Compartir este plan' })).toBeDisabled()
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
  await expect(other.locator('.plan .piece')).toHaveCount(4)
  await other.goto('/#/cut/mdf/900x1285x4/2000x3000')
  await expect(other.getByLabel('Ancho de la placa')).toHaveValue('2000')
  await other.goto('/#/cut/mdf/690x760,460x456,460x304')
  await expect(other.getByLabel('Medida de la placa')).toHaveValue('demo')
  await expect(other.locator('.panel .big')).toHaveText('91,0 %')
})

test('S1: the shop sees its side of the same purchase, and says from there that it is ready', async ({ page }) => {
  const seller = () => page.getByRole('button', { name: 'Ver el lado del comercio' }).click()
  const collects = (who: string) => page.getByTestId(`collects-${who}`)
  await page.goto('/')
  // Before the last spot: four sheets, and what the fifth adds.
  await seller()
  await expect(page.getByRole('heading', { level: 1, name: 'Lado del comercio' })).toBeVisible()
  await expect(page.getByText('Ejemplo con un comercio, un taller y personas inventados. Esto es una simulación y no pasa por Stellar.')).toBeVisible()
  await expect(page.getByText('Hay 4 placas pedidas y el programa ya guarda 264,72 USDC.')).toBeVisible()
  await expect(page.getByText('Falta un lugar para vender la quinta. Con ese lugar el comercio pasa de 161,28 USDC a 187,20 USDC.')).toBeVisible()
  await expect(collects('workshop')).toContainText('0,00 USDCLa placa compartida todavía no está completa')
  await expect(page.getByTestId('buyer-emily')).toContainText('Lugar libre')
  await expect(page.getByTestId('buyer-emily')).toContainText('todavía nadie')
  await page.getByRole('button', { name: 'Ver el último lugar' }).click()
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await seller()
  await expect(page.getByText('Las 5 placas están pedidas. El programa ya guarda 284,72 USDC antes de cortar.')).toBeVisible()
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
  await expect(page.getByText('Compra cerrada. El programa guarda 279,40 USDC mientras se preparan los pedidos.')).toBeVisible()
  await expect(collects('shop')).toContainText('187,20 USDCPor cobrar')
  // With the keyboard, and the focus goes on to what changed.
  await page.getByRole('button', { name: 'Simular aviso del comercio' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Listo para retirar. El programa guarda 279,40 USDC hasta que cada persona retire.')).toBeVisible()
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
  await expect(page.getByText('This is a simulation and does not use Stellar')).toBeVisible()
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
  await page.goto('/#/last-spot')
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
  await page.getByRole('button', { name: 'Publicar en esta demo' }).click()
  await expect(page.getByText('9,93')).toBeVisible()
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
})


test('A material of the home picture opens Explore with that material searched, and the bar stays at hand', async ({ page }) => {
  await page.goto('/')
  await page.locator('.materials').getByRole('button', { name: 'Madera de eucalipto' }).press('Enter')
  await page.getByRole('button', { name: 'Ver oportunidades' }).click()
  await expect(page.getByRole('searchbox')).toHaveValue('eucalipto')
  await expect(page.locator('.gallery > *').first()).toContainText('Eucalipto')
  // On a phone the five sections are always in view, each with its name.
  for (const name of ['Inicio', 'Cut', 'Bulk', 'Explore', 'Inspire']) await expect(page.locator('nav').getByRole('button', { name })).toBeInViewport({ ratio: 1 })
  await expect(page.locator('nav').getByRole('button', { name: 'Explore' })).toHaveAttribute('aria-current', 'page')
})

test('Materials can be identified and dismissed with the keyboard', async ({ page }) => {
  await page.goto('/')
  const art = page.locator('.materials')
  for (const name of ['Acrílico azul', 'Madera de eucalipto', 'MDF · Durazno', 'MDF · Menta', 'MDF · Pistacho']) {
    await art.getByRole('button', { name }).focus()
    await expect(art.locator('output')).toHaveText(name)
    await page.keyboard.press('Escape')
    await expect(art.locator('output')).toHaveCount(0)
  }
})

test('a sheet or an offcut has a drawing that turns, with buttons, keys and a finger', async ({ page }) => {
  await page.goto('/#/offer/eucalyptus')
  await expect(page.getByText('Dibujo del material. No es una foto. Arrastralo para girarlo.')).toBeVisible()
  const slab = page.getByRole('slider', { name: 'Dibujo de Eucalipto · 15 mm. Mide 300 × 200 mm. Giralo con las flechas.' })
  await expect(slab).toHaveAttribute('aria-valuenow', '30')
  await page.getByRole('button', { name: 'Girar a la derecha' }).click()
  await expect(slab).toHaveAttribute('aria-valuetext', 'Girado 45 grados')
  await page.getByRole('button', { name: 'Girar a la izquierda' }).click()
  await slab.focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(slab).toHaveAttribute('aria-valuenow', '0')
  await page.keyboard.press('ArrowLeft')
  await expect(slab).toHaveAttribute('aria-valuenow', '345')
  // Up and down turn it too, as in any slider, and Home takes it back to where it started.
  await page.keyboard.press('ArrowUp')
  await expect(slab).toHaveAttribute('aria-valuenow', '0')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await expect(slab).toHaveAttribute('aria-valuenow', '330')
  await page.keyboard.press('Home')
  await expect(slab).toHaveAttribute('aria-valuenow', '30')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(slab).toHaveAttribute('aria-valuenow', '345')
  // Dragged, it follows. With less motion asked for, it stops where it is let go.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await slab.scrollIntoViewIfNeeded()
  const box = (await slab.boundingBox())!
  await page.mouse.move(box.x + 100, box.y + 80)
  await page.mouse.down()
  await page.mouse.move(box.x + 150, box.y + 80, { steps: 5 })
  await page.mouse.up()
  await expect(slab).toHaveAttribute('aria-valuenow', '25')
  await page.waitForTimeout(300)
  await expect(slab).toHaveAttribute('aria-valuenow', '25')
  // Only the main button drags, and once let go a mouse passing over turns nothing.
  await page.mouse.move(box.x + 60, box.y + 80, { steps: 3 })
  await expect(slab).toHaveAttribute('aria-valuenow', '25')
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(box.x + 120, box.y + 80, { steps: 3 })
  await page.mouse.up({ button: 'right' })
  await page.mouse.move(box.x + 90, box.y + 80, { steps: 3 })
  await expect(slab).toHaveAttribute('aria-valuenow', '25')
  // The pay button is not pushed down by it.
  expect((await page.getByRole('button', { name: 'Simular reserva' }).boundingBox())!.y).toBeLessThan(box.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('the drawing says when its thickness is drawn bigger, and paint or tiles have none', async ({ page }) => {
  await page.goto('/#/sheet/mdf-three')
  await expect(page.getByRole('slider', { name: 'Dibujo de MDF · 3 mm. Mide 1200 × 800 mm. Giralo con las flechas.' })).toBeVisible()
  await expect(page.locator('.slab b')).toHaveText('1200 × 800 mm · 3 mm de grosor')
  await expect(page.getByText('El grosor está agrandado para que se vea.')).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  for (const screen of ['sheet/paint-four', 'sheet/tiles-three']) {
    await page.goto(`/#/${screen}`)
    await expect(page.locator('main h1')).toBeVisible()
    await expect(page.getByRole('slider')).toHaveCount(0)
  }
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
  await page.getByText('No sé qué material necesito').focus()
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
  // Paint and tiles are not for a sign. What lets light through is acrylic.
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
  await expect(page.locator('summary:focus')).toHaveText('No sé qué material necesito')
  await expect(page.locator('.gallery > *').first()).toContainText('Acrílico')
  for (const card of await page.locator('.gallery > *').all()) await expect(card).toContainText('Acrílico')
})

test('M2: from Cut the guide puts the material in the plan or looks for it in Explore, in both languages', async ({ page }) => {
  await page.goto('/#/cut')
  const guide = page.getByTestId('guide')
  await page.getByText('No sé qué material necesito').click()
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
  await page.getByText('I don’t know which material I need').click()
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
  await expect(page.getByText('Varias personas comparten una placa. Cada una paga su pieza.')).toBeVisible()
  await expect(page.getByText('Un grupo pide unidades enteras. El precio puede bajar por escalones cuando se suman más.')).toBeVisible()
  // Each way keeps its own button under its heading.
  const [share, units] = await page.locator('main h2.mode').evaluateAll((titles) => titles.map((title) => title.getBoundingClientRect().top))
  const top = (name: string) => page.getByRole('button', { name, exact: true }).evaluate((button) => button.getBoundingClientRect().top)
  expect(await top('¡Último lugar! · MDF 3 mm')).toBeGreaterThan(share!)
  expect(await top('¡Último lugar! · MDF 3 mm')).toBeLessThan(units!)
  // The only kind there is says which one it is, and is not a button that does nothing.
  await expect(page.getByRole('button', { name: 'Resmas A4', exact: true })).toHaveCount(0)
  expect(await page.locator('main span.chosen').evaluate((chip) => chip.getBoundingClientRect().top)).toBeGreaterThan(units!)
  await expect(page.locator('main span.chosen')).toHaveText('Resmas A4')
  await expect(page.getByText('El grupo ya pidió 18. Desde 20 todos pagan 8,32 USDC por resma.')).toBeVisible()
  await page.getByLabel('Mis resmas').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByLabel('Mi tope total')).toHaveValue('36')
  await page.getByRole('button', { name: 'Simular depósito' }).click()
  await expect(page.getByText('Guardado en Mi proyecto')).toBeVisible()
  await page.getByRole('button', { name: '¡Último lugar! · MDF 3 mm' }).click()
  await expect(page).toHaveURL(/#\/last-spot$/)
})

test('A12: a screen that arrives late says it is loading, and then the keyboard starts at its title', async ({ page }) => {
  // The file of Cut waits, as on a slow phone.
  let arrive = () => {}
  const held = new Promise<void>((done) => { arrive = done })
  await page.route(/screens\/Cut\.tsx|assets\/Cut-/, async (route) => { await held; await route.continue() })
  // The home asks for every screen when it is idle, so waiting for all of its files would wait for this one.
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.getByRole('navigation').getByRole('button', { name: 'Cut' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Cargando…' })).toBeVisible()
  // The rest of the page is still there, and nothing got wider.
  await expect(page.getByRole('navigation').getByRole('button', { name: 'Cut' })).toHaveAttribute('aria-current', 'page')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  arrive()
  await expect(page.getByRole('heading', { level: 1, name: 'Calculá tus cortes' })).toBeFocused()
  await expect(page).toHaveTitle('Calculá tus cortes · NESTRA')
  await expect(page.getByText('Cargando…')).toHaveCount(0)
  // The back button leaves her at the title of the screen she comes back to.
  await page.goBack()
  await expect(page.locator('main h1')).toBeFocused()
  await expect(page).toHaveTitle('NESTRA · Comprá lo justo a mejor precio')
  // A screen that already arrived is drawn at once.
  await page.goForward()
  await expect(page.getByRole('heading', { level: 1, name: 'Calculá tus cortes' })).toBeFocused()
})

test('W8: a screen whose file does not arrive says so in both languages, and there is a way out', async ({ page }) => {
  await page.route(/screens\/Explore\.tsx|assets\/Explore-/, (route) => route.abort())
  await page.goto('/#/explore')
  await expect(page.getByRole('alert')).toContainText('Algo falló en esta pantalla')
  await expect(page.getByRole('alert')).toContainText('Something went wrong on this screen')
  await page.unrouteAll()
  await page.getByRole('button', { name: 'Inicio' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Explore' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Explorá materiales' })).toBeVisible()
})

test('the simulation never asks for the program that talks to Stellar', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (request) => { if (/stellar-sdk|smart-account-kit|\/stellar\/(?!network)|assets\/(esm|xdr|contract)-/.test(request.url())) asked.push(request.url()) })
  await page.goto('/#/last-spot')
  for (const name of VISIT) await page.getByRole('button', { name, exact: name === VISIT[5] }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
  // The screens that read the network or sign when there is one.
  for (const [screen, title] of [['seller', 'Lado del comercio'], ['agent', 'Comprar con tu agente de IA'], ['order/x', 'Lo que compró tu agente'], ['what-if', '¿Y si algo sale mal?']]) {
    await page.evaluate((to) => { location.hash = `/${to}` }, screen)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Que el comercio no entregue' }).click()
  await expect(page.getByText('Volvieron a vos 20,00 USDC.')).toBeVisible()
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
  // No shop went away, and each one has its line. Tiles and paint are not cut.
  await page.evaluate(() => { location.hash = '/' })
  await expect(page.getByTestId('shop')).toHaveCount(7)
  await expect(page.getByTestId('shop').filter({ hasText: /Vende y corta en el mismo lugar · ejemplo|Vende acá y lo corta un taller a \d+ m · ejemplo|No necesita corte/ })).toHaveCount(7)
  await expect(page.getByTestId('shop').filter({ hasText: 'No necesita corte' })).toHaveCount(2)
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
  await expect(options).toHaveCount(13)
  await page.getByLabel('Material').selectOption('mdf')
  await expect(options).toHaveCount(3)
  // The same order as Explore: the last spot first, then the sheets of each shop.
  // When the only person missing is the reader, the page does not talk of a wait: taking the spot fills it.
  const [fills, unknown] = ['Con vos se completa.', 'Vos sos una de esas personas. No sabemos cuánto tarda en completarse.']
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
  await expect(page.getByText('Están en el mismo orden que en Explore. Precio final con 4 % de servicio incluido.')).toBeVisible()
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
  await expect(page.getByTestId('trip')).toContainText('Con vos se completa.')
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
  await expect(page.getByTestId('trip')).toContainText('Con vos se completa.')
  await expect(page.getByTestId('trip')).not.toContainText('No sabemos cuánto tarda')
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeInViewport({ ratio: 1 })
  // Somebody already in a sheet that still needs people does wait, and is not counted again.
  await page.evaluate(() => { location.hash = '/sheet/mdf-three' })
  await expect(page.getByTestId('trip')).toContainText('Vos sos una de esas personas. No sabemos cuánto tarda en completarse.')
  await page.getByRole('button', { name: 'Tomar este lugar' }).click()
  await expect(page.getByTestId('trip').locator('.line').filter({ hasText: 'Espera' })).toContainText('Falta 1 persona')
  await expect(page.getByTestId('trip')).toContainText('No sabemos cuánto tarda en completarse.')
  await expect(page.getByTestId('trip')).not.toContainText('Vos sos una de esas personas.')
  await expect(page.getByTestId('trip')).not.toContainText('Con vos se completa.')
})

test('N2: a spare piece is added only when somebody asks for it, and the plan says what it takes', async ({ page, context }) => {
  await page.goto('/#/cut')
  const spare = page.getByLabel('Sumar una pieza de repuesto por si algo sale mal')
  const big = page.locator('.panel .big')
  // Nobody has one until they ask: the screen is the one from before.
  await expect(spare).not.toBeChecked()
  await expect(big).toHaveText('91,0 %')
  await expect(page.getByRole('group', { name: 'Repuesto' })).toHaveCount(0)
  await expect(page.locator('.shares .line')).toHaveCount(3)
  // The sheet of the demo is full, so one more piece does not fit, and the page says which piece is in the way.
  await spare.check()
  await expect(page.getByText('Con el repuesto no entra. Achicalo o sacalo.')).toBeVisible()
  for (const name of ['Guardar', 'Compartir este plan', 'Buscar una placa abierta donde entren']) await expect(page.getByRole('button', { name })).toBeDisabled()
  const row = page.getByRole('group', { name: 'Repuesto' })
  await expect(row.getByLabel('Ancho')).toHaveValue('690')
  await expect(row.getByLabel('Alto')).toHaveValue('760')
  await expect(row.getByLabel('Ancho')).toHaveAccessibleDescription('Empieza con la medida de la pieza A. Cambiala si querés.')
  // On a larger sheet it fits, and both figures are said.
  await page.getByLabel('Medida de la placa').selectOption('mdf-5')
  await expect(page.getByText('Con el repuesto usás 29,4 % de la placa. Sin él 18,4 %.')).toBeVisible()
  await expect(big).toHaveText('29,4 %')
  await expect(page.locator('.shares .line').filter({ hasText: 'Repuesto' })).toContainText('37,5 %')
  await expect(page.locator('.plan .piece')).toHaveText(['A', 'B', 'C', 'R'])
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
  await page.getByRole('button', { name: 'Buscar una placa abierta donde entren' }).click()
  await expect(page).toHaveURL(/#\/explore$/)
  await expect(page.getByRole('searchbox')).toHaveValue('MDF')
  expect(await page.evaluate(() => sessionStorage.getItem('nestra-plan'))).toBe('mdf/690x760,460x456,460x304/1830x2600/spare300x200')
  // A link brings the spare. One without it opens without it, like a fresh Cut.
  const other = await context.newPage()
  await other.goto('/#/cut/mdf/690x760,460x456,460x304/1830x2600/spare300x200')
  await expect(other.getByLabel('Sumar una pieza de repuesto por si algo sale mal')).toBeChecked()
  await expect(other.getByRole('group', { name: 'Repuesto' }).getByLabel('Ancho')).toHaveValue('300')
  await expect(other.locator('.panel .big')).toHaveText('19,6 %')
  // Taking it out leaves the plan as it was.
  await other.getByLabel('Sumar una pieza de repuesto por si algo sale mal').uncheck()
  await expect(other.locator('.panel .big')).toHaveText('18,4 %')
  await expect(other.locator('.shares .line')).toHaveCount(3)
  await expect(other.locator('.shares')).not.toContainText('Repuesto')
  await expect(other.getByText(/Con el repuesto/)).toHaveCount(0)
  await other.goto('/#/cut/mdf/690x760/spare0x5')
  await expect(other.getByRole('status')).toContainText('no trae un plan')
  await other.goto('/#/cut')
  await expect(other.getByLabel('Sumar una pieza de repuesto por si algo sale mal')).not.toBeChecked()
  await expect(other.locator('.panel .big')).toHaveText('91,0 %')
})

test('N4: the cut plan says how many passes it takes and what they cost at the price somebody types', async ({ page }) => {
  await page.goto('/#/cut')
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
  await page.getByLabel('Medida de la placa').selectOption('mdf-5')
  await page.getByLabel('Sumar una pieza de repuesto por si algo sale mal').check()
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
  await expect(page.getByLabel('Width').first()).toHaveValue('300')
  await expect(page.getByLabel('Height').first()).toHaveValue('500')
  await expect(page.locator('.shares .line')).toHaveCount(3)
  await page.getByRole('button', { name: 'Ver en español' }).click()

  // A plan the saw cannot start from a side: the page says so and shows no number. Another order that can be counted is offered.
  await page.goto('/#/cut/mdf/400x300,400x200,400x600,400x500/turn')
  await page.reload()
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
  await expect(plans).toHaveCount(1)
  await expect(plans).toContainText('No podemos contar las pasadas.')
  await expect(box.locator('.line')).toHaveCount(0)
  await expect(box).not.toContainText('Probamos otros órdenes')
  await expect(box.getByRole('button')).toHaveCount(0)
  // Pieces that do not fit have no plan, so there is nothing to count.
  await page.getByLabel('Ancho').first().fill('2000')
  await expect(box).toHaveCount(0)
})

test('N3: the pieces of Cut go along to Explore, and each open place of that material says whether they go in', async ({ page }) => {
  await page.goto('/#/explore')
  await expect(page.getByTestId('fit')).toHaveCount(0)
  await expect(page.getByTestId('shop')).toHaveCount(7)
  // The button opens Cut with one example piece to change, not with the three pieces of the shared sheet.
  await page.getByRole('button', { name: '¿Entra mi pieza? Cargala en Cut' }).click()
  await expect(page).toHaveURL(/#\/cut\/mdf\/460x304$/)
  await expect(page.getByText('Empieza con una pieza de ejemplo. Cambiá la medida por la tuya.')).toBeVisible()
  await expect(page.getByRole('group', { name: /^Pieza / })).toHaveCount(1)
  // Searching without editing gives an answer that is not "No entra" everywhere.
  await page.getByRole('button', { name: 'Buscar una placa abierta donde entren' }).click()
  await expect(page).toHaveURL(/#\/explore$/)
  await expect(page.locator('.card').filter({ hasText: '¡Último lugar!' }).getByTestId('fits')).toHaveText('Entra')
  await expect(page.getByTestId('fits').filter({ hasText: 'No entra' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Quitar mis piezas' }).click()
  // The plan Cut opens with on its own is the whole sheet of three people, and it says so next to the search.
  await page.goto('/#/cut')
  await expect(page.getByText('Estas son las tres piezas del ejemplo. Cargá la tuya antes de buscar.')).toBeVisible()
  await page.getByLabel('Ancho').first().fill('600')
  await expect(page.getByText('Estas son las tres piezas del ejemplo.')).toHaveCount(0)
  const carry = async (plan: string) => {
    await page.goto('/#/explore')
    await page.goto(`/#/cut/${plan}`)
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
  await expect(panel).toContainText('Tus piezas de Cut: MDF · 3 mm · A 460 × 304 mm')
  await expect(panel).toContainText('Que la superficie alcance no quiere decir que entren.')
  await expect(panel).toContainText('Pagás el lugar entero aunque tu pieza sea más chica.')
  await expect(panel).toContainText('El taller tiene que confirmar el plano antes de cortar.')
  await expect(page.getByRole('searchbox')).toHaveValue('MDF')
  await expect(page.locator('.gallery .card')).toHaveCount(3)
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
  await expect(card(thirds).locator('.foot b')).toHaveText('18,72 USDC')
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
  await page.locator('.card').filter({ hasText: 'Cesión' }).getByRole('button').first().click()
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
  await expect(page.getByRole('button', { name: '¿Entra mi pieza? Cargala en Cut' })).toBeVisible()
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
  await expect(options).toHaveCount(13)
  // It arrives unfolded.
  await expect(max).toBeVisible()
  await max.fill('15')
  // A sum alone picks nothing: the use is asked first.
  await expect(budget.getByText('Escribí tu máximo y contestá las cuatro preguntas.')).toBeVisible()
  await expect(options).toHaveCount(13)
  for (const answer of ['Una caja u organizador', 'Adentro', 'No, es liviano', 'Me da igual']) await budget.getByRole('button', { name: answer }).click()
  await expect(budget.getByText('Hay 3 opciones para ese uso hasta 15,00 USDC.')).toBeVisible()
  await expect(budget.getByText('Para ese uso la guía indica MDF · 3 mm, Cartón gris · 2 mm y Acrílico · 3 mm.')).toBeVisible()
  await expect(budget.getByText('Hay 4 opciones más dentro de tu máximo en materiales que la guía no indica para ese uso. No las mostramos.')).toBeVisible()
  await expect(budget.getByText('No bajamos el grosor para llegar al precio. Cada material tiene un solo grosor y está en su nombre.')).toBeVisible()
  await expect(budget.getByText('Comparamos tu máximo con el precio final en NESTRA. Tu viaje va aparte.')).toBeVisible()
  // The same order as Explore, the thickness in every name, the final price in every box, and the cheaper eucalyptus is not there.
  await expect(options.getByRole('heading')).toHaveText(['MDF · 3 mm', 'Acrílico · 3 mm', 'Cartón gris · 2 mm'])
  for (const [n, price] of ['14,68 USDC', '6,24 USDC', '2,86 USDC'].entries()) await expect(options.nth(n).locator('.line').filter({ hasText: 'Precio final en NESTRA' })).toContainText(price)
  await expect(page.locator('.compare')).not.toContainText('Eucalipto')
  await expect(page.getByLabel('Material')).toHaveCount(0)
  await expect(page.getByText('Precio final con 4 % de servicio incluido.')).toBeVisible()
  await expect(options.nth(1)).toContainText('Esto es una simulación')
  // A piece passed on for a contribution is not priced with the 4 %, so with it on the list the sentence is not said.
  await budget.getByRole('button', { name: 'Un cartel' }).click()
  await expect(options.filter({ hasText: 'Cesión' })).toHaveCount(1)
  await expect(options.filter({ hasText: 'Cesión' }).locator('.line').filter({ hasText: 'Precio final en NESTRA' })).toContainText('2,00 USDC')
  await expect(page.getByText('Están en el mismo orden que en Explore.')).toBeVisible()
  await expect(page.getByText('Precio final con 4 % de servicio incluido.')).toHaveCount(0)
  await budget.getByRole('button', { name: 'Una caja u organizador' }).click()
  await expect(page.getByText('Precio final con 4 % de servicio incluido.')).toBeVisible()
  // The answers are asked once: the guide of Explore already has them, and they come back with her.
  await page.evaluate(() => { location.hash = '/explore' })
  await page.getByText('No sé qué material necesito').click()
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
  for (const name of await options.getByRole('heading').allInnerTexts()) expect(['MDF · 3 mm', 'Acrílico · 3 mm', 'Cartón gris · 2 mm']).toContain(name)
  await expect(options).toHaveCount(6)
  // Below everything: nothing is offered, and the lowest price of those materials is said.
  await max.fill('1')
  await expect(budget.getByText('Nada de lo que la guía indica para ese uso entra en 1,00 USDC. Lo de menor precio sale 2,86 USDC.')).toBeVisible()
  await expect(options).toHaveCount(0)
  // Something that is not a sum is said, and nothing is filtered by it.
  await max.fill('0')
  await expect(budget.getByText('Escribí un importe mayor que 0 y hasta 1000.')).toBeVisible()
  await expect(max).toHaveAttribute('aria-invalid', 'true')
  await expect(options).toHaveCount(13)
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
  await expect(budget.getByText('4 more options are within your maximum in materials the guide does not list for that use. We do not show them.')).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.getByRole('button', { name: 'Ver en español' }).click()
  await budget.getByRole('button', { name: 'Quitar el presupuesto' }).click()
  await expect(options).toHaveCount(13)
  await expect(max).toHaveValue('')
  await expect(page.getByLabel('Material')).toBeVisible()
})

test('Audit: the home says what a sheet is, and the glossary has the sheet, the cut and the spot', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.hero h1')).toHaveText('Comprá lo justo. Mejores precios.Menos desperdicio.')
  await expect(page.locator('.hero')).toContainText('El MDF, la madera y el acrílico se venden en placas enteras, de hasta 1,83 × 2,75 m. Compartí una y pagá solo por tu pieza, ya cortada.')
  // The four sections keep their names, and in Spanish each one says what it is.
  await expect(page.locator('nav').getByRole('button', { name: 'Bulk', exact: true })).toHaveAttribute('title', 'Comprar en grupo')
  // Paint, tiles and marble are not sheets, so the title does not call them that.
  await expect(page.getByRole('heading', { name: 'Comercios con algo para compartir' })).toBeVisible()
  for (const shop of await page.getByTestId('shop').all()) await expect(shop).toContainText('Ejemplo ·')
  // Acrylic is not in the README table, so here it says it is an example.
  await expect(page.getByTestId('savings-example')).toHaveCount(0)
  await page.getByTestId('savings').getByRole('button', { name: 'Acrílico 3 mm' }).click()
  await expect(page.getByTestId('savings-example')).toContainText('Cálculo de ejemplo.')
  await page.getByRole('link', { name: 'Glosario' }).click()
  for (const word of ['Placa', 'Corte', 'Lugar', 'Bulk']) await expect(page.locator('dt').getByText(word, { exact: true })).toBeVisible()
  await expect(page.getByText('Mide hasta 1,83 × 2,75 m y es más grande que una puerta.')).toBeVisible()
  await page.getByRole('button', { name: 'View in English' }).click()
  // What a workshop does is "Cutting". "Cut" is only the section.
  for (const word of ['Sheet', 'Cutting', 'Cut', 'Spot']) await expect(page.locator('dt').getByText(word, { exact: true })).toHaveCount(1)
  await page.evaluate(() => { location.hash = '/' })
  await expect(page.locator('.hero')).toContainText('MDF, wood and acrylic are sold as whole sheets, up to 1.83 × 2.75 m. Share one and pay only for your piece, already cut.')
  await expect(page.locator('nav').getByRole('button', { name: 'Bulk', exact: true })).not.toHaveAttribute('title')
  await expect(page.getByRole('heading', { name: 'Shops with something to share' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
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
  await expect(problem.getByRole('heading')).toHaveText('Necesitás una pieza y te venden la placa entera')
  const alone = page.getByTestId('problem-alone')
  for (const text of ['Por tu cuenta', 'Sobra 85 %', '43,68 USDC', 'Pagás la placa entera, sin cortar', 'El 85 % queda en tu casa', 'Cargás una placa de 120 × 80 cm']) await expect(alone).toContainText(text)
  const shared = page.getByTestId('problem-with')
  for (const text of ['Con NESTRA', '14,68 USDC', 'Pagás solo tu pieza, ya cortada', 'Sin sobrante en tu casa', 'La llevás en la mano']) await expect(shared).toContainText(text)
  // The part nobody uses is an area of the drawing: all of the sheet but her piece.
  const [sheet, hers] = [(await alone.locator('.plan').boundingBox())!, (await alone.locator('.piece.mine').boundingBox())!]
  expect((hers.width * hers.height) / (sheet.width * sheet.height)).toBeCloseTo(0.15, 1)
  await expect(problem.locator('.big')).toHaveText('66 % menos')
  await expect(problem).toContainText('Son 29,00 USDC menos que la placa entera. Contra la misma pieza pedida suelta y ya cortada, que cuesta 22,00 USDC, son 7,32 USDC menos, un 33 %.')
  // The step per sheet is the reason, said after what the person pays.
  await expect(problem).toContainText('En la demo baja de 43,68 USDC a 40,56 USDC.')
  await expect(problem).toContainText('Ejemplo · Con USDC de prueba y personas inventadas. Es un cálculo y nadie ahorró plata real todavía. Los 14,68 USDC incluyen el corte y el 4 % de servicio y valen si la placa se completa. Los 22,00 USDC de la pieza suelta son un precio de ejemplo que pusimos nosotros y no sale de un comercio. Los 43,68 USDC son una placa entera de MDF 3 mm comprada por NESTRA al primer precio de la demo, que vale desde 3 placas. Tienen el 4 % de servicio de NESTRA y no tienen corte. Sin ese servicio serían 42,00 USDC y la diferencia sería 27,32 USDC, un 65 %.')

  const gains = page.getByTestId('gains')
  await expect(gains.getByRole('heading')).toHaveText('Lo que ganás es más que el descuento')
  await expect(gains.locator('li')).toHaveCount(6)
  for (const text of ['Plata', 'Plata inmovilizada', 'Espacio', 'Traslado', 'Tiempo', 'Desperdicio']) await expect(gains.locator('li b').getByText(text, { exact: true })).toBeVisible()
  await expect(gains).toContainText('En el ejemplo pagás 14,68 USDC y no 43,68 USDC.')
  await expect(gains).toContainText('No guardás el 85 % de una placa en tu casa.')
  // Delivery is a possibility. No shop agreed to anything.
  await expect(gains).toContainText('Más adelante un envío a tu casa podría costar menos según lo que se acuerde con cada comercio. Hoy no hay envíos ni acuerdos con comercios.')
  await expect(gains).toContainText('Un sobrante puede terminar tirado o arruinarse con el tiempo, la humedad, la lluvia o el calor. Es plata invertida que termina en la basura.')
  await expect(gains).toContainText('Nadie los ahorró todavía con NESTRA.')
  await expect(gains).toContainText('La diferencia no queda inmovilizada en material que quizá nunca uses. La podés usar para el resto de tu proyecto.')
  // What the shop and the workshop get is in the same block, closed until it is asked for.
  await expect(gains.getByText('Vende la placa entera con la plata ya depositada.')).toBeHidden()
  await gains.getByText('Y del otro lado del mostrador').click()
  for (const text of ['Vende la placa entera con la plata ya depositada.', 'Corta una placa completa en un solo trabajo.', 'NESTRA cobra 4 % a quien compra y 4 % a quien vende']) await expect(gains.getByText(text)).toBeVisible()
  await expect(page.getByText('¿Qué gana cada parte?')).toHaveCount(0)

  const real = page.getByTestId('case')
  await expect(real.getByRole('heading')).toHaveText('El caso real que originó NESTRA')
  await expect(real).toContainText('compró una tabla de eucalipto de 0,90 × 2,40 m para un proyecto de la facultad. Pagó unos $ 70.000 de madera y unos $ 20.000 de traslado. El traslado sumó cerca de un 29 % al precio de la madera. Le sobró cerca de la mitad')
  await expect(real).toContainText('Es lo que Lucía recuerda. No hay comprobantes y el sobrante no se midió.')
  await expect(real).toContainText('Las tres le dijeron que usarían NESTRA.')
  await expect(real).toContainText('Son tres conversaciones en una clase y no un estudio. Lo dijeron de palabra y no tenemos esa frase escrita por ellos. No es una compra y no dice cuánto pagarían.')
  await expect(real.getByRole('link', { name: 'Leer las notas de campo, en inglés' })).toHaveAttribute('href', 'https://github.com/jfacundoayala/nestra/blob/main/docs/field-notes.md')
  // The order a visitor meets them in: the example, the real purchase and then the six gains.
  const tops: number[] = []
  for (const part of ['[data-testid=problem]', '[data-testid=case]', '[data-testid=gains]', '.services', '[data-testid=savings]', '.shops']) tops.push((await page.locator(part).first().boundingBox())!.y)
  expect(tops).toEqual([...tops].sort((a, b) => a - b))
  await expect(page.getByTestId('savings').getByRole('heading')).toHaveText('Con precios publicados en pesos, contra la pieza suelta')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(problem.getByRole('heading')).toHaveText('You need one piece and the shop sells the whole sheet')
  for (const text of ['On your own', '85% unused', '43.68 USDC', 'You pay for the whole sheet, uncut', '85% of it stays at your home', 'You carry a 120 × 80 cm sheet']) await expect(alone).toContainText(text)
  for (const text of ['With NESTRA', '14.68 USDC', 'You pay only for your piece, already cut', 'No leftover at your home', 'You carry it by hand']) await expect(shared).toContainText(text)
  await expect(problem.locator('.big')).toHaveText('66% less')
  await expect(problem).toContainText('That is 29.00 USDC less than the whole sheet. Against the same piece ordered on its own and already cut, which costs 22.00 USDC, it is 7.32 USDC less, or 33%.')
  await expect(problem).toContainText('In the demo it drops from 43.68 USDC to 40.56 USDC.')
  await expect(problem).toContainText('It is a calculation and nobody has saved real money yet.')
  await expect(problem).toContainText('The 22.00 USDC for the piece on its own is an example price we set and it does not come from a shop.')
  await expect(problem).toContainText('Without that fee it would be 42.00 USDC and the difference would be 27.32 USDC, or 65%.')
  await expect(gains.getByRole('heading')).toHaveText('What you gain is more than the discount')
  for (const text of ['Money', 'Money tied up', 'Space', 'Transport', 'Time', 'Waste']) await expect(gains.locator('li b').getByText(text, { exact: true })).toBeVisible()
  await expect(gains).toContainText('Later a delivery to your home could cost less depending on what is agreed with each shop. Today there is no delivery and no agreement with any shop.')
  await expect(gains).toContainText('A leftover can end up thrown away or be ruined by time, humidity, rain or heat. That is money invested that ends in the bin.')
  await expect(gains).toContainText('Nobody has saved them with NESTRA yet.')
  await expect(real.getByRole('heading')).toHaveText('The real case behind NESTRA')
  await expect(real).toContainText('She paid about ARS 70,000 for the wood and about ARS 20,000 for transport. The transport added about 29% to the price of the wood.')
  await expect(real).toContainText('All three told her they would use NESTRA.')
  await expect(real).toContainText('These are three conversations in one class and not a study. They said it in conversation and we do not have that sentence in their own writing. It is not a purchase and it does not say what they would pay.')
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
  await expect(page.getByText('Falta 1 lugar en esta placa de la demo.')).toHaveCount(0)
  await expect(savings.getByRole('button', { name: 'Tomar este lugar' })).toHaveCount(0)
  await expect(page.getByTestId('shop').first()).toContainText('Placa completa')
  // The same in the other places that offered it.
  await page.goto('/#/bulk')
  await expect(page.getByRole('button', { name: 'Placa completa · MDF 3 mm' })).toBeVisible()
  await page.goto('/#/explore')
  await expect(page.getByText('Tu lugar · 14,68 USDC')).toBeVisible()
  await expect(page.getByText('si se completan 5 placas')).toHaveCount(0)
  await page.goto('/#/')
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(savings.getByTestId('took')).toContainText('You took the last spot.')
  for (const name of ['See my order', 'Start another order']) await expect(savings.getByRole('button', { name })).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await savings.getByRole('button', { name: 'See my order' }).click()
  await expect(page.getByRole('heading', { name: 'My order' })).toBeVisible()
  await expect(page.getByTestId('paid-demo')).toHaveText('In this demo the shop is our Demo contract and the workshop is an automated account of the same demo. Amounts are rounded to two decimals.')
  await expect(page.getByTestId('holds')).toContainText('13.56 USDC left the program for the shop and the workshop.')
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
    'Emily tomó el lugar 3 de la placa compartida y depositó 20,00 USDC.',
    'La placa compartida se completó. Desde ahora cuenta como una placa más del grupo.',
    'La compra cerró con 5 placas. Sin la placa compartida eran 4 y cada una costaba 43,68 USDC. Con 5 cada placa cuesta 40,56 USDC con el servicio incluido.',
    'Emily recuperó 5,32 USDC.',
    'El comercio avisó que el pedido está listo para retirar.',
    'Emily confirmó que retiró su pedido. Salieron 5,99 USDC para el comercio y 7,56 USDC para el taller. Quedaron 1,13 USDC apartados en el programa por el servicio de NESTRA.',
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
  await expect(page.locator('main .notice')).toHaveText('Esto es una simulación y no pasa por Stellar.')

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
  await expect(story.getByText('Emily confirmed the pickup. 5.99 USDC went to the shop and 7.56 USDC to the workshop. 1.13 USDC stayed set aside in the program for the NESTRA service.', { exact: true })).toBeVisible()
  await expect(page.getByTestId('story-totals')).toContainText('The sums add up. Everything deposited went back or was paid.')
  await page.getByRole('button', { name: /Ver en español/ }).click()

  // The way back, and the other way in: the finished purchase in My project.
  await page.getByRole('button', { name: '← Volver' }).click()
  await expect(page.locator('main h1')).toHaveText('Mi compra')
  await page.goto('/#/project')
  await page.getByTestId('history').getByRole('button', { name: 'Qué pasó en esta compra' }).click()
  await expect(page.getByTestId('story').locator('li')).toHaveCount(21)
  expect(errors).toEqual([])
})

test('Audit: the plan of Cut becomes a shared sheet with one spot per piece, and the simulation says it is one and links nothing', async ({ page }) => {
  const errors: string[] = []
  const asked: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => { if (/stellar-sdk|smart-account-kit|\/stellar\/(?!network)|assets\/(esm|xdr|contract)-/.test(request.url())) asked.push(request.url()) })
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.goto('/#/cut')
  const own = page.getByTestId('own')
  await expect(own.getByText('Tu plano en el contrato')).toBeVisible()
  // Said before anything is tapped: it is a simulation, and whose prices these are.
  await expect(own.getByText('Esto es una simulación y no pasa por Stellar. Con la red de prueba este botón manda estos mismos números al contrato de NESTRA.', { exact: true })).toBeVisible()
  await expect(own.getByText('Precios de ejemplo del comercio con el servicio incluido. 43,68 USDC por placa desde 3 placas y 40,56 USDC desde 5.', { exact: true })).toBeVisible()
  // The biggest piece: 60 % of 42, plus 60 % of the 3.50 of cutting, plus 4 %.
  const deposit = own.locator('.line b')
  await expect(deposit).toHaveText('28,39 USDC')
  await expect(own.getByText('Es lo máximo que puede costar ese lugar. Incluye su parte del corte, con los precios de corte de arriba, y el 4 % de servicio.')).toBeVisible()
  await own.getByLabel('Tu lugar').selectOption({ label: 'C · 460 × 304 mm' })
  await expect(deposit).toHaveText('7,57 USDC')
  // Without a price per pass there is no cutting in the deposit, and the note does not say there is.
  await page.getByLabel('Precio por pasada (en USDC de prueba)').fill('')
  await expect(deposit).toHaveText('6,99 USDC')
  await expect(own.getByText('Es lo máximo que puede costar ese lugar con el 4 % de servicio. No incluye corte porque arriba no hay un costo de corte calculado.', { exact: true })).toBeVisible()
  await expect(own.getByText(/Incluye su parte del corte/)).toHaveCount(0)
  // The cutting is the one of the page: another price per pass is another deposit.
  await page.getByLabel('Precio por pasada (en USDC de prueba)').fill('1')
  await expect(deposit).toHaveText('8,15 USDC')
  await fits()

  await own.getByRole('button', { name: 'Simular esta placa' }).click()
  await expect(own.getByText('Lo que guardaría el contrato')).toBeVisible()
  const spots = own.locator('.own-spots li')
  await expect(spots).toHaveCount(3)
  await expect(spots.nth(0)).toHaveText('A · 690 × 760 mmParte 524400 · Corte 4,20 USDCLugar libre')
  await expect(spots.nth(1)).toHaveText('B · 460 × 456 mmParte 209760 · Corte 1,68 USDCLugar libre')
  await expect(spots.nth(2)).toHaveText('C · 460 × 304 mmParte 139840 · Corte 1,12 USDCTuyo · Depósito 8,15 USDC')
  await expect(own.getByText('El contrato guarda la parte de cada lugar y lo que cobra el taller por él. La parte es el área de la pieza en mm². El dibujo no se guarda. El contrato lo revisa en el paso del plano de corte.')).toBeVisible()
  await expect(own.getByText('Esto es una simulación y no pasa por Stellar. Con la red de prueba este botón manda estos mismos números al contrato de NESTRA.', { exact: true })).toBeVisible()
  // Nothing was sent, so there is no step, no link and no deposit to get back.
  await expect(own.getByRole('link')).toHaveCount(0)
  await expect(own.locator('.own-steps')).toHaveCount(0)
  await expect(own.getByRole('button', { name: /recuperar/ })).toHaveCount(0)
  await fits()
  const big = await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await fits()
  await page.getByRole('button', { name: /View in English/ }).click()
  await expect(own.getByText('What the contract would store')).toBeVisible()
  await expect(spots.nth(0)).toHaveText('A · 690 × 760 mmShare 524400 · Cutting 4.20 USDCOpen spot')
  await expect(spots.nth(2)).toHaveText('C · 460 × 304 mmShare 139840 · Cutting 1.12 USDCYours · Deposit 8.15 USDC')
  await expect(own.getByText('This is a simulation and does not use Stellar. With the test network this button sends these same numbers to the NESTRA contract.', { exact: true })).toBeVisible()
  await fits()
  await own.getByRole('button', { name: 'Try another plan' }).click()
  await expect(own.getByRole('button', { name: 'Simulate this sheet' })).toBeVisible()
  await expect(own.getByText('Example shop prices with the service fee included. 43.68 USDC per sheet from 3 sheets and 40.56 USDC from 5.', { exact: true })).toBeVisible()
  await fits()
  await big.evaluate((style) => (style as HTMLElement).remove())
  await fits()
  await page.getByRole('button', { name: /Ver en español/ }).click()

  // What the contract would refuse is said here, and then there is nothing to tap.
  await page.goto('/#/cut/mdf/690x760')
  await expect(own.getByText('El contrato acepta de 2 a 6 lugares por placa y cada pieza es un lugar. Tu plano tiene 1.')).toBeVisible()
  await expect(own.getByRole('button')).toHaveCount(0)
  await page.goto('/#/cut/mdf/150x100x7')
  await expect(own.getByText('Tu plano tiene 7.')).toBeVisible()
  // Copies of one piece are a spot each, told apart by their number.
  await page.goto('/#/cut/mdf/150x100x2,300x200')
  await expect(own.getByLabel('Tu lugar').locator('option')).toHaveText(['A1 · 150 × 100 mm', 'A2 · 150 × 100 mm', 'B · 300 × 200 mm'])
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
