import { expect, test, type Page } from '@playwright/test'

/** Every screen of the simulation, in the sizes we look at and in both languages (docs/test-guide.md). */
const SCREENS = ['home', 'cut', 'bulk', 'bulk/theater-set', 'explore', 'inspire', 'inspire/mdf-three', 'last-spot', 'purchase', 'seller', 'project', 'post', 'what-if', 'judge', 'cheat', 'agent', 'glossary', 'compare', 'happened', 'offer/eucalyptus', 'shop/dos-tablas', 'sheet/tiles-three', 'sheet/denim-four', 'sheet/leather-four', 'bulk/bike-bags', 'cut/pvc/400x300x2/1220x2440', 'join/xx', 'order/x', 'nowhere']
const SIZES = [[1440, 900], [1280, 800], [960, 720], [768, 1024], [390, 844], [360, 800], [320, 640]] as const

/** What is wrong with the screen that is drawn now. Nothing when it is fine. */
const faults = (phone: boolean) => {
  const found: string[] = []
  const root = document.documentElement
  const say = (element: Element) => `${element.tagName.toLowerCase()} "${(element.textContent || element.getAttribute('aria-label') || '').trim().slice(0, 40)}"`
  if (root.scrollWidth > innerWidth) found.push(`it is ${root.scrollWidth - innerWidth} px wider than the screen`)
  const titles = document.querySelectorAll('h1').length
  if (titles !== 1) found.push(`${titles} titles`)
  const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id)
  for (const id of new Set(ids.filter((one, index) => ids.indexOf(one) !== index))) found.push(`two things called ${id}`)
  for (const name of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for']) {
    for (const element of document.querySelectorAll(`[${name}]`)) for (const id of element.getAttribute(name)!.split(/\s+/)) if (!document.getElementById(id)) found.push(`${say(element)} points to ${id}, which is not there`)
  }
  for (const picture of document.querySelectorAll('img')) {
    if (picture.getAttribute('alt') === null) found.push(`a picture without words: ${picture.src}`)
    if (picture.complete && !picture.naturalWidth) found.push(`a broken picture: ${picture.src}`)
  }
  for (const control of document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary')) {
    if (!control.checkVisibility() || control.matches('.skip')) continue
    const labels = [...((control as HTMLInputElement).labels ?? [])]
    const named = control.textContent?.trim() || control.getAttribute('aria-label') || control.getAttribute('aria-labelledby') || control.title || labels.some((label) => label.textContent?.trim()) || control.querySelector('img[alt]:not([alt=""])')
    if (!named) found.push(`${control.outerHTML.slice(0, 80)} has no name`)
    // A link inside a sentence is as tall as its line. The rest has to be big enough for a finger.
    const inline = control.tagName === 'A' && getComputedStyle(control).display === 'inline'
    const boxes = [control, ...labels].map((one) => one.getBoundingClientRect())
    const [tall, wide] = [Math.max(...boxes.map(({ height }) => height)), Math.max(...boxes.map(({ width }) => width))]
    if (phone && !inline && tall > 0 && Math.min(tall, wide) < 43.5) found.push(`${say(control)} is ${Math.round(wide)} x ${Math.round(tall)} px`)
  }
  // What a field says has to fit in it. Its hint is written in it for a moment, because a search keeps room for its cross and only the browser knows how much.
  for (const field of document.querySelectorAll<HTMLInputElement>('input:not([type=checkbox], [type=radio], [type=range])')) {
    const was = field.value
    field.value ||= field.placeholder
    if (field.scrollWidth > field.clientWidth) found.push(`"${field.value}" does not fit in its field`)
    field.value = was
  }
  // A list shows it whole when it is opened, so there it may end in dots.
  const pen = document.createElement('canvas').getContext('2d')!
  for (const list of document.querySelectorAll('select')) {
    const { font, borderLeftWidth, paddingLeft, textOverflow } = getComputedStyle(list)
    const words = list.selectedOptions[0]?.text ?? ''
    pen.font = font
    if (textOverflow !== 'ellipsis' && pen.measureText(words).width > list.offsetWidth - 2 * (parseFloat(borderLeftWidth) + parseFloat(paddingLeft))) found.push(`"${words}" does not fit in its list`)
  }
  // A word or a price cut in two lines. An address has no better place to be cut.
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (texts.nextNode()) {
    const text = texts.currentNode as Text
    for (const { 0: word, index } of text.data.matchAll(/[^\s\-/–]{3,24}(?=[\s\-/–]|$)/g)) {
      range.setStart(text, index)
      range.setEnd(text, index + word.length)
      if (new Set([...range.getClientRects()].filter(({ width }) => width).map(({ top }) => Math.round(top / 6))).size > 1) found.push(`"${word}" is cut in two lines`)
    }
  }
  if (/undefined|NaN|\[object|\{\w+\}/.test(document.body.innerText)) found.push('a text that was not filled in')
  return found
}

/** What the browser complains about while the page is used. */
function complaints(page: Page) {
  const heard: string[] = []
  page.on('pageerror', (error) => heard.push(error.message))
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type())) heard.push(message.text()) })
  page.on('response', (response) => { if (response.status() >= 400) heard.push(`${response.status()} ${response.url()}`) })
  return heard
}

const goTo = async (page: Page, screen: string) => {
  await page.evaluate((to) => { location.hash = `/${to}` }, screen)
  await expect(page.locator('main h1')).toBeVisible()
  await expect(page.locator('.wait')).toHaveCount(0)
}

for (const [width, height] of SIZES) {
  test(`every screen fits, has its names and complains of nothing at ${width} x ${height}`, async ({ page }) => {
    test.setTimeout(180_000)
    const heard = complaints(page)
    await page.setViewportSize({ width, height })
    await page.goto('/')
    for (const [language, other] of [['es', 'View in English'], ['en', 'Ver en español']] as const) {
      for (const screen of SCREENS) {
        await goTo(page, screen)
        await expect(page.locator('html'), screen).toHaveAttribute('lang', language)
        expect(await page.evaluate(faults, width < 700), `${screen} (${language})`).toEqual([])
      }
      await page.getByRole('button', { name: other }).click()
    }
    expect(heard).toEqual([])
  })
}

test('nothing jumps while a screen arrives', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not measure it')
  await page.addInitScript(() => {
    let jumped = 0
    Object.assign(window, { jumped: () => jumped })
    new PerformanceObserver((list) => { for (const one of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!one.hadRecentInput) jumped += one.value }).observe({ type: 'layout-shift', buffered: true })
  })
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 })
    for (const screen of ['home', 'cut', 'explore', 'inspire', 'last-spot', 'purchase', 'judge', 'agent']) {
      await page.goto('about:blank')
      await page.goto(`/#/${screen}`)
      await expect(page.locator('main h1')).toBeVisible()
      await page.waitForLoadState('networkidle')
      // 0.1 is where the measure stops calling a page stable.
      expect(await page.evaluate(() => (window as unknown as { jumped: () => number }).jumped()), `${screen} at ${width} px`).toBeLessThan(0.1)
    }
  }
})

test('on a low window the price of the last spot is seen whole above the button that stays at the foot', async ({ page }) => {
  for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900]] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('about:blank')
    await page.goto('/#/last-spot')
    const [price, button] = [page.getByTestId('emily'), page.getByRole('button', { name: 'Depositar 20,00' })]
    await expect(price).toBeVisible()
    const [row, foot] = [(await price.boundingBox())!, (await button.boundingBox())!]
    expect(row.y + row.height, `${width} × ${height}`).toBeLessThanOrEqual(foot.y - 12)
    expect(foot.y + foot.height).toBeLessThanOrEqual(height)
  }
})

test('the tab says which screen it shows, also when its title changes and at an address nobody knows', async ({ page }) => {
  await page.goto('/#/cut')
  await expect(page).toHaveTitle('Plan de corte · NESTRA')
  await goTo(page, 'last-spot')
  await expect(page).toHaveTitle('¡Último lugar! · NESTRA')
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page).toHaveTitle('¡Placa completa! · NESTRA')
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page).toHaveTitle('The sheet is full! · NESTRA')
  for (const home of ['nowhere', '']) {
    await goTo(page, home)
    await expect(page, home).toHaveTitle('NESTRA · Buy together and pay only for your part')
  }
})

test('a link that changes the address before the page is listening still opens its screen', async ({ page }) => {
  await page.addInitScript(() => {
    const listen = window.addEventListener.bind(window)
    let changed = false
    // Exactly between the first drawing and the moment the page starts to listen.
    window.addEventListener = ((...rest: Parameters<typeof listen>) => {
      if (rest[0] === 'hashchange' && !changed) { changed = true; history.replaceState(null, '', '#/cut') }
      listen(...rest)
    }) as typeof window.addEventListener
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Plan de corte' })).toBeVisible()
})

test('the language can change in the middle of a purchase, and the purchase goes on where it was', async ({ page }) => {
  const heard = complaints(page)
  const change = (name: string) => page.getByRole('button', { name }).click()
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  await change('View in English')
  // The deposit is still made and the amounts are written as in English.
  await expect(page.getByTestId('units')).toHaveText('5')
  await expect(page.getByTestId('signShop').locator('b')).toHaveText('81.12 USDC')
  await page.getByRole('button', { name: 'See my order' }).click()
  await page.getByRole('button', { name: 'Close the group order' }).click()
  await expect(page.getByText('Your final price is 14.68 USDC.')).toBeVisible()
  await change('Ver en español')
  await expect(page.getByText('Tu precio final es 14,68 USDC.')).toBeVisible()
  await page.getByRole('button', { name: 'Recuperar 5,32' }).click()
  await change('View in English')
  await expect(page.getByRole('button', { name: /^Get .* back$/ })).toHaveCount(0)
  await change('Ver en español')
  await page.getByRole('button', { name: 'Simular aviso del comercio' }).click()
  await page.getByRole('button', { name: 'Ya lo retiré' }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
  await change('View in English')
  await expect(page.getByText('Cómo se repartieron')).toHaveCount(0)
  // The choice stays for the next visit, and so does the purchase.
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('button', { name: 'Start another order' })).toBeVisible()
  expect(heard).toEqual([])
})

test('the language can change while the judge mode runs, and the run ends once', async ({ page }) => {
  const heard = complaints(page)
  await page.goto('/#/judge')
  const lines = page.getByTestId('run').locator('li')
  await page.getByRole('button', { name: 'Empezar', exact: true }).click()
  await expect(lines).not.toHaveCount(0)
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page.getByRole('button', { name: 'In progress…' })).toBeVisible()
  await expect(lines).toHaveCount(10)
  await expect(page.getByRole('heading', { level: 2, name: 'Now one that fails' })).toBeVisible()
  await expect(lines.nth(2)).toHaveText('The sheet filled up. The price per sheet went from 43.68 USDC to 40.56 USDC for everyone.')
  await expect(page.locator('main')).not.toContainText('La placa se completó')
  await expect(page.getByRole('button', { name: 'Watch it again' })).toBeEnabled()
  expect(heard).toEqual([])
})

test('with the letters at twice the size, step 21 of a story does not read as step 1', async ({ page }) => {
  await page.goto('/#/last-spot')
  for (const name of ['Depositar 20,00', 'Ver mi compra', 'Cerrar la compra', 'Recuperar 5,32', 'Simular aviso del comercio', 'Ya lo retiré', 'Qué pasó en esta compra']) await page.getByRole('button', { name }).click()
  const lines = page.getByTestId('story').locator('li')
  await expect(lines).toHaveCount(21)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  // The browser draws the number on the left of its line, outside of it.
  expect(await lines.last().evaluate((line) => {
    const pen = document.createElement('canvas').getContext('2d')!
    pen.font = getComputedStyle(line).font
    return line.getBoundingClientRect().left - pen.measureText('21.').width
  })).toBeGreaterThanOrEqual(0)
})

test('the language changes in Cut without losing the pieces somebody wrote', async ({ page }) => {
  await page.goto('/#/cut/mdf/690x760,460x456,460x304')
  const pieces = page.getByTestId('own').locator('.own-pick label')
  await expect(pieces).toHaveText([/A · 690 × 760 mm/, /B · 460 × 456 mm/, /C · 460 × 304 mm/])
  await page.getByRole('tab', { name: 'Compartir placa' }).click()
  await page.getByTestId('own').getByRole('radio', { name: '7 días' }).check()
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(pieces).toHaveText([/A · 690 × 760 mm/, /B · 460 × 456 mm/, /C · 460 × 304 mm/])
  await expect(page.getByTestId('own').getByRole('radio', { name: '7 days' })).toBeChecked()
})

test('the whole purchase can be done with the keyboard alone, and what has the focus is always seen', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'on a Mac the person chooses whether Tab stops at buttons')
  await page.goto('/#/last-spot')
  await expect(page.locator('main h1')).toBeVisible()
  /** Presses Tab until that button has the focus, as somebody without a mouse does. */
  const reach = async (name: string) => {
    const button = page.locator('main').getByRole('button', { name, exact: name === 'Ya lo retiré' })
    await expect(button).toBeEnabled()
    for (let step = 0; step < 60; step++) {
      if (await button.evaluate((one) => one === document.activeElement)) return button
      await page.keyboard.press('Tab')
    }
    throw new Error(`Tab never arrives at ${name}`)
  }
  for (const name of ['Depositar 20,00', 'Ver mi compra', 'Cerrar la compra', 'Recuperar 5,32', 'Simular aviso del comercio', 'Ya lo retiré']) {
    const button = await reach(name)
    await expect(button).toBeInViewport({ ratio: 0.9 })
    expect(await button.evaluate((one) => { const { outlineStyle, outlineWidth } = getComputedStyle(one); return outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2 }), name).toBe(true)
    await page.keyboard.press('Enter')
  }
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
})
