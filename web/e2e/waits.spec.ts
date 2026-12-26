import { expect, test, type Page } from '@playwright/test'
import { phone } from './phone'

/** The long waits: what they say while they last, two taps at once, and leaving in the middle and coming back. What fails is in trouble.spec.ts. */
const onStellar = ['testnet', 'local'].includes(process.env.VITE_NETWORK ?? '')

/** Writes down each thing that the page says it is doing. A step that is said twice in a row is there twice. */
const listen = (page: Page) => page.evaluate(() => {
  const said: string[] = []
  let now: string | undefined
  new MutationObserver(() => {
    const next = document.querySelector('[data-testid=doing]')?.textContent ?? undefined
    if (next !== now && next) said.push(next.replaceAll('\u00a0', ' '))
    now = next
    document.body.dataset.said = JSON.stringify(said)
  }).observe(document.querySelector('#root')!, { childList: true, subtree: true, characterData: true })
})
const said = (page: Page): Promise<string[]> => page.evaluate(() => JSON.parse(document.body.dataset.said ?? '[]'))

test('What if: two taps in the same instant are one case, and the screen does not break', async ({ page }) => {
  await page.goto('/?simulation#/what-if')
  const panel = page.getByTestId('NoDelivery')
  await panel.getByRole('button', { name: 'Que el comercio no entregue' }).evaluate((button: HTMLButtonElement) => { button.click(); button.click() })
  await expect(panel.getByText('Volvieron a vos 20,00 USDC. El comercio no cobró.')).toBeVisible()
  await page.waitForTimeout(1200)
  await expect(panel.locator('li')).toHaveCount(3)
  await expect(page.getByRole('heading', { name: '¿Y si algo sale mal?' })).toBeVisible()
})

test('What if: whoever leaves in the middle of a case and comes back finds it where it is', async ({ page }) => {
  await page.goto('/?simulation#/what-if')
  const panel = page.getByTestId('NobodyCame')
  await panel.getByRole('button', { name: 'Que no se complete el grupo' }).click()
  await expect(panel.locator('li')).toHaveCount(1)
  await page.evaluate(() => { location.hash = '#/glossary' })
  await expect(page.getByRole('heading', { level: 1, name: '¿Y si algo sale mal?' })).toHaveCount(0)
  await page.goBack()
  // The same case, and neither of the two can start again while it goes on.
  await expect(panel.locator('li')).not.toHaveCount(0)
  await expect(page.getByTestId('NoDelivery').getByRole('button')).toBeDisabled()
  await expect(panel.getByText('Volvieron a Mike 32,00 USDC.')).toBeVisible()
  await expect(panel.locator('li')).toHaveCount(4)
})

test('What if on Stellar: each step names what is really on its way, also when the language changes in the middle', async ({ page }) => {
  test.skip(!onStellar, 'needs a deployment')
  await page.goto('/#/what-if')
  await listen(page)
  const late = page.getByTestId('NoDelivery')
  await late.getByRole('button', { name: 'Que el comercio no entregue' }).click()
  await expect(late.locator('li')).toHaveCount(1)
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(late.locator('li')).toHaveCount(3)
  // One line for each thing, and none again. The page was loading the library when the first one began.
  expect((await said(page)).filter((one) => !one.includes('Adding more') && !one.includes('Cargando más'))).toEqual([
    'Paso 1 de 3 · Preparando una compra de prueba…', 'Paso 1 de 3 · Pidiendo XLM de prueba para usar la red…', 'Paso 1 de 3 · Armando una compra de prueba en Stellar…',
    'Paso 2 de 3 · Esperando que venza el plazo para pedir la devolución…',
    'Step 2 of 3 · Waiting for the deadline to pass to ask for the refund…',
    'Step 3 of 3 · Taking 20.00 USDC out of the contract on Stellar…',
  ])
  await expect(late.getByTestId('doing')).toHaveCount(0)
})

test('a deposit with a fingerprint says when it checks, when it waits for the person and when it is on Stellar', async ({ page }) => {
  test.skip(!onStellar, 'needs a deployment')
  await phone(page)
  await page.goto('/#/last-spot')
  await listen(page)
  await page.getByRole('button', { name: 'Creá tu cuenta de Stellar con tu huella o tu cara' }).click()
  const pay = page.getByRole('button', { name: 'Depositar 20,00' })
  await expect(pay).toBeEnabled()
  // The test XLM was asked for as the page opened, so that step can be over by the time she taps.
  expect((await said(page)).filter((one) => !one.includes('XLM') && !one.includes('Cargando más'))).toEqual(['Paso 2 de 4 · Esperando tu huella o tu cara…', 'Paso 3 de 4 · Creando tu cuenta en Stellar…', 'Paso 4 de 4 · Armando una compra de prueba en Stellar…'])
  await pay.click()
  await expect(page.getByTestId('units')).toHaveText('5')
  expect((await said(page)).slice(-3)).toEqual(['Paso 1 de 3 · Revisando lo que vas a aprobar…', 'Paso 2 de 3 · Esperando tu huella o tu cara…', 'Paso 3 de 3 · Depositando 20,00 USDC de prueba en Stellar…'])
  // Closing asks nobody for a fingerprint, so there is nothing to count. The button says it, in a part of the page that is read aloud.
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  await page.locator('.panel .cta').click()
  await expect(page.locator('.panel[aria-live=polite] .cta')).toHaveText('Cerrando la compra en Stellar…')
})

test('opening on this phone an account made on another one says what it is doing', async ({ page, browser }) => {
  test.skip(!onStellar, 'needs a deployment')
  const first = await phone(page)
  await page.goto('/#/agent')
  await page.getByRole('button', { name: 'Entrar con tu huella o tu cara' }).click()
  await expect(page.getByTestId('limit')).toBeVisible()
  const other = await (await browser.newContext()).newPage()
  await (await phone(other)).receive(await first.kept())
  await other.goto('/#/purchase')
  await listen(other)
  await other.getByRole('button', { name: 'Ya tengo una cuenta' }).click()
  await expect(other.locator('.known')).toHaveCount(0) // it is open
  // The phone of the test approves in an instant, so the step before this one may not be drawn.
  expect((await said(other)).at(-1)).toBe('Buscando tu cuenta y tu compra en Stellar…')
})

test('Cut: opening a sheet says which of its eight steps goes on', async ({ page }) => {
  test.skip(!onStellar, 'needs a deployment')
  await page.goto('/#/cut')
  await listen(page)
  await page.getByRole('tab', { name: 'Compartir placa' }).click()
  await page.getByRole('button', { name: 'Abrir esta placa en la red de prueba de Stellar' }).click()
  await expect(page.getByTestId('own-now')).toContainText('Falta que la otra persona tome su lugar', { timeout: 200_000 })
  const steps = await said(page)
  expect(steps.map((one) => one.split(' · ')[0])).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Paso ${n} de 8`))
  expect(steps.at(-1)).toMatch(/Depositando .* USDC de prueba en Stellar…$/)
  // The list of proofs is not read aloud: the line above already says each step.
  await expect(page.locator('.own-steps')).toHaveAttribute('aria-live', 'off')
})
