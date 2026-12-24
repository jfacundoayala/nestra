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
    for (const screen of ['home', 'cut', 'bulk', 'explore', 'inspire', 'last-spot', 'purchase', 'project', 'post', 'what-if', 'agent', 'glossary', 'offer/eucalyptus', 'shop/dos-tablas', 'sheet/tiles-three', 'sheet/paint-four']) {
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
  for (const screen of ['home', 'cut', 'bulk', 'explore', 'inspire', 'last-spot', 'purchase', 'project', 'post', 'what-if', 'agent', 'glossary', 'offer/eucalyptus', 'shop/dos-tablas', 'sheet/tiles-three', 'sheet/paint-four']) {
    await page.evaluate((to) => { location.hash = `/${to}` }, screen)
    await expect(page.locator('main h1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0)
  }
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

test('P1: my project is at hand on the phone and starts with an empty history', async ({ page }) => {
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

test('P2: the history tells what happened here, can be seen by state and cleared with a question in the page', async ({ page }) => {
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

test('P2: without a purchase under way, clearing the history does not speak of one', async ({ page }) => {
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
