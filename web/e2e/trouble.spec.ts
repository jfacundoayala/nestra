import { existsSync, readFileSync } from 'node:fs'
import { expect, test, type Page, type Route } from '@playwright/test'
import { Account, Contract, Keypair, nativeToScVal, rpc, scValToNative, TransactionBuilder, type xdr } from '@stellar/stellar-sdk'
import { phone } from './phone'

/** What happens to somebody whose network fails in the middle. VITE_NETWORK=testnet npm run e2e -- trouble */
const file = `../deployments/${process.env.VITE_NETWORK}.json`
test.skip(!existsSync(file), 'needs a deployment')
const net = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}

/** Asks the contract directly, without the code of the web. */
async function ask(contract: string, method: string, ...args: xdr.ScVal[]) {
  const tx = new TransactionBuilder(new Account(Keypair.random().publicKey(), '0'), { fee: '100', networkPassphrase: net.passphrase })
    .addOperation(new Contract(contract).call(method, ...args)).setTimeout(60).build()
  const answer = await new rpc.Server(net.rpc, { allowHttp: true }).simulateTransaction(tx)
  if (!rpc.Api.isSimulationSuccess(answer)) throw new Error(JSON.stringify(answer))
  return scValToNative(answer.result!.retval)
}
const addr = (who: string) => nativeToScVal(who, { type: 'address' })
const savedVisit = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('nestra-demo-1')!).visit)
const toNetwork = (url: URL) => url.href.startsWith(net.rpc)
const asks = (route: Route) => (route.request().postDataJSON() as { method?: string } | null)?.method
const deposit = (page: Page) => page.getByRole('button', { name: 'Depositar 20,00' })

async function withFingerprint(page: Page) {
  const finger = await phone(page)
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Creá tu cuenta de Stellar con tu huella o tu cara' }).click()
  await expect(deposit(page)).toBeEnabled()
  return finger
}

test('a deposit approved with a fingerprint whose answers get lost is looked up and not told as a failure', async ({ page }) => {
  const { touches } = await withFingerprint(page)
  let [sent, busy] = [0, 0]
  // The network takes the transaction and its answer never arrives. Then it says twice that it has too many questions.
  await page.route(toNetwork, async (route) => {
    const what = asks(route)
    if (what === 'sendTransaction' && !sent++) { await route.fetch(); return route.abort() }
    if (what === 'getTransaction' && busy++ < 2) return route.fulfill({ status: 429, body: 'Too Many Requests' })
    return route.continue()
  })
  await page.evaluate(() => new MutationObserver(() => { const alert = document.querySelector('[role=alert]'); if (alert) document.body.dataset.alarm ??= alert.textContent ?? '' }).observe(document.body, { childList: true, subtree: true }))
  await deposit(page).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  expect(await page.evaluate(() => document.body.dataset.alarm)).toBeUndefined()
  expect(touches.count).toBe(1)
  expect((await savedVisit(page)).links.deposited).toMatch(/^[0-9a-f]{64}$/)
})

test('with a fingerprint and a network that stops answering, the button comes back and says what happened', async ({ page }) => {
  const { touches } = await withFingerprint(page)
  await page.route(toNetwork, () => {})
  await deposit(page).click()
  await expect(page.getByRole('alert')).toContainText('No pudimos confirmarlo en Stellar', { timeout: 120_000 })
  await expect(deposit(page)).toBeEnabled()
  expect(touches.count).toBe(0)
})

test('a deposit whose page closed before the answer came is asked for by its number, and nobody pays twice', async ({ page }) => {
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await expect(deposit(page)).toBeEnabled()
  const journal = () => page.evaluate(() => JSON.parse(localStorage.getItem('nestra-pending') ?? '[]') as { hash: string; step: string }[])
  let [sent, taken] = [0, false]
  // The network takes the deposit, and from then on nothing gets in or out.
  await page.route(toNetwork, async (route) => {
    if (sent) return route.abort()
    if (asks(route) !== 'sendTransaction') return route.continue()
    sent++
    await route.fetch()
    taken = true
    return route.abort()
  })
  await deposit(page).click()
  await expect.poll(() => taken).toBe(true)
  const [written] = await journal()
  expect(written).toMatchObject({ step: 'deposited', hash: expect.stringMatching(/^[0-9a-f]{64}$/) })
  await page.reload()
  const unanswered = page.getByTestId('unanswered')
  await expect(unanswered).toBeVisible({ timeout: 90_000 })
  await expect(unanswered.getByRole('link')).toHaveAttribute('href', new RegExp(`/tx/${written!.hash}$`))
  await page.unroute(toNetwork)
  await unanswered.getByRole('button', { name: 'Preguntar otra vez' }).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  await expect(unanswered).toHaveCount(0)
  await expect.poll(async () => (await savedVisit(page)).links.deposited).toBe(written!.hash)
  await expect.poll(journal).toEqual([])
})

test('while another tab is still sending a step this one says nothing of it, and if that tab closes it does', async ({ page, context }) => {
  const hash = 'ab'.repeat(32)
  const visit = { nestra: net.nestra, demo: net.demo, secret: Keypair.random().secret(), id: 1, links: {} }
  const sent = { network: net.network, contract: net.nestra, method: 'take', purchase: 1, step: 'deposited', hash, expiresAt: Date.now() + 60_000, createdAt: Date.now() }
  await context.route(toNetwork, (route) => route.abort())
  const other = await context.newPage()
  await other.goto('/#/glossary')
  await other.evaluate(([visit, sent]) => {
    localStorage.setItem('nestra-demo-1', JSON.stringify({ step: 'none', visit }))
    localStorage.setItem('nestra-pending', JSON.stringify([sent]))
    void navigator.locks.request('nestra', () => new Promise(() => {})) // it is in the middle of sending
  }, [visit, sent] as const)
  await page.goto('/#/last-spot')
  await expect(deposit(page)).toBeEnabled()
  await expect(page.getByTestId('unanswered')).toHaveCount(0)
  await other.close()
  await expect(page.getByTestId('unanswered').getByRole('link')).toHaveAttribute('href', new RegExp(`/tx/${hash}$`))
})

test('an account whose creation has no answer is looked up, and nobody is asked for a second fingerprint', async ({ page }) => {
  const { kept } = await phone(page)
  let lost = 0
  // The account is the first transaction with a fingerprint: the test XLM comes from somewhere else.
  await page.route(toNetwork, async (route) => {
    if (asks(route) !== 'sendTransaction' || lost++) return route.continue()
    await route.fetch()
    return route.abort()
  })
  await page.goto('/#/agent')
  await page.getByRole('button', { name: 'Entrar con tu huella o tu cara' }).click()
  await expect(page.getByTestId('limit')).toBeVisible({ timeout: 90_000 })
  expect(await kept()).toHaveLength(1)
})

test('a network that refuses one question of every four, as a busy one does, does not make her tap again', async ({ page }) => {
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await expect(deposit(page)).toBeEnabled()
  let asked = 0
  await page.route(toNetwork, (route) => (asked++ % 4 === 0 ? route.fulfill({ status: asked % 8 === 1 ? 429 : 503, body: 'busy' }) : route.continue()))
  await deposit(page).click()
  await expect(page.getByTestId('units').filter({ hasText: '5' }).or(page.getByRole('alert'))).toBeVisible({ timeout: 90_000 })
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByTestId('units')).toHaveText('5')
})

test('two taps at once on each step of a purchase send one transaction', async ({ page }) => {
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await expect(deposit(page)).toBeEnabled()
  // The same transaction can be sent again when its answer gets lost, so what counts is how many different ones there are.
  const sent = new Set<string>()
  await page.route(toNetwork, (route) => {
    if (asks(route) === 'sendTransaction') sent.add((route.request().postDataJSON() as { params: { transaction: string } }).params.transaction)
    return route.continue()
  })
  const twice = (name: string) => page.getByRole('button', { name }).evaluate((button: HTMLButtonElement) => { button.click(); button.click() })
  await twice('Depositar 20,00')
  await expect(page.getByTestId('units')).toHaveText('5')
  expect(sent.size).toBe(1)
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  for (const [name, after, all] of [['Cerrar la compra', 'Recuperar', 2], ['Recuperar', 'Simular', 3], ['Simular', 'Ya lo retiré', 4]] as const) {
    await twice(name)
    await expect(page.getByRole('button', { name: after })).toBeEnabled()
    expect(sent.size, name).toBe(all)
  }
  // After the pickup the other buyers finish too, and that is another two.
  await twice('Ya lo retiré')
  await expect(page.getByText('Cobraron el comercio y el taller')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(sent.size).toBeLessThanOrEqual(7)
})

/** The agent screen of a new account that already has its test money. */
async function withAgent(page: Page) {
  const finger = await phone(page)
  await page.goto('/#/agent')
  await page.getByRole('button', { name: 'Entrar con tu huella o tu cara' }).click()
  const panel = page.getByTestId('limit')
  await expect(panel).toContainText('Tenés100,00', { timeout: 120_000 })
  const { account } = await savedVisit(page)
  const orders = () => ask(net.permit, 'get_orders', addr(account.address)) as Promise<string[]>
  const left = () => ask(net.permit, 'left', addr(account.address)) as Promise<bigint>
  return { ...finger, panel, orders, left }
}

test('the agent: two taps at once are one approval', async ({ page }) => {
  const { panel, touches } = await withAgent(page)
  const before = touches.count
  await panel.getByRole('button', { name: 'Dar el permiso' }).evaluate((button: HTMLButtonElement) => { button.click(); button.click() })
  await expect(panel).toContainText('Tu agente ya puede comprar')
  await expect(panel.getByRole('alert')).toHaveCount(0)
  expect(touches.count - before).toBe(1)
})

test('the agent: with a network that stops answering, the page says that it is slow and offers another way', async ({ page }) => {
  const { panel, touches } = await withAgent(page)
  const before = touches.count
  await page.route(toNetwork, () => {})
  await panel.getByRole('button', { name: 'Dar el permiso' }).click()
  await expect(panel.getByRole('alert')).toContainText('tardando más de lo normal')
  await expect(panel.getByRole('link', { name: 'O verlo como simulación' })).toBeVisible()
  expect(touches.count).toBe(before)
})

test('the agent: a reload in the middle of its purchase does not buy twice, and a lost answer to the pickup is not a failure', async ({ page }) => {
  const { panel, touches, orders, left } = await withAgent(page)
  await panel.getByRole('button', { name: '100 USDC' }).click()
  await panel.getByRole('button', { name: 'Dar el permiso' }).click()
  await expect(panel).toContainText('Tu agente ya puede comprar')

  // The page goes away just after the purchase was sent, and nobody heard the answer.
  let sent = () => {}
  const gone = new Promise<void>((done) => { sent = done })
  await page.route(toNetwork, async (route) => {
    if (asks(route) !== 'sendTransaction') return route.continue()
    await route.fetch()
    sent()
  })
  await panel.getByRole('button', { name: 'Que compre el último lugar' }).click()
  await gone
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.reload()
  await panel.getByRole('button', { name: /^Que (compre el último lugar|intente comprar otro)$/ }).or(panel.getByText('tomó el lugar a tu nombre')).first().waitFor({ timeout: 100_000 })
  if (!(await panel.getByText('tomó el lugar a tu nombre').count())) await panel.getByRole('button', { name: /^Que (compre el último lugar|intente comprar otro)$/ }).click()
  await expect(panel).toContainText('tomó el lugar a tu nombre', { timeout: 100_000 })
  expect([(await orders()).length, await left()]).toEqual([1, 80_0000000n])

  // The order: two taps at once and a lost answer are one pickup, and it is not told as a failure.
  await panel.getByRole('button', { name: 'Ver el pedido 1' }).click()
  const picked = page.getByRole('button', { name: 'Ya lo retiré' })
  await expect(picked).toBeEnabled({ timeout: 120_000 })
  const until = touches.count
  let lost = 0
  await page.route(toNetwork, async (route) => {
    if (asks(route) !== 'sendTransaction' || lost++) return route.continue()
    await route.fetch()
    return route.abort()
  })
  await picked.evaluate((button: HTMLButtonElement) => { button.click(); button.click() })
  await expect(page.getByText('Cobraron el comercio y el taller')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(touches.count - until).toBe(1)
})
