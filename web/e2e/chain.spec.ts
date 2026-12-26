import { existsSync, readFileSync } from 'node:fs'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { phone } from './phone'
import { Account, Address, Contract, Keypair, nativeToScVal, rpc, scValToNative, TransactionBuilder, xdr } from '@stellar/stellar-sdk'

/** The same demo with real transactions: VITE_NETWORK=local npm run e2e -- chain agent */
const file = `../deployments/${process.env.VITE_NETWORK}.json`
test.skip(!existsSync(file), 'needs a deployment')

const net = () => JSON.parse(readFileSync(file, 'utf8'))

/** Asks the contract directly, without the code of the web. */
async function ask(contract: string, method: string, ...args: xdr.ScVal[]) {
  const { rpc: url, passphrase } = net()
  const tx = new TransactionBuilder(new Account(Keypair.random().publicKey(), '0'), { fee: '100', networkPassphrase: passphrase })
    .addOperation(new Contract(contract).call(method, ...args))
    .setTimeout(60)
    .build()
  const answer = await new rpc.Server(url, { allowHttp: true }).simulateTransaction(tx)
  if (!rpc.Api.isSimulationSuccess(answer)) throw new Error(JSON.stringify(answer))
  return scValToNative(answer.result!.retval)
}
/** Every request to that address, with or without a path. */
const to = (address: string) => (url: URL) => url.href.startsWith(address)
const savedVisit = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('nestra-demo-1')!).visit)

test('a problem is no longer offered once the contract stops taking it, also with the page open', async ({ page }) => {
  const { nestra, demo, rpc: url } = net()
  const until = 1_800_000_000
  await page.clock.install({ time: (until - 60) * 1000 })
  // Only the page and the date that the contract gave before. Nothing is asked or sent.
  await page.route(to(url), (route) => route.abort())
  const visit = { nestra, demo, secret: Keypair.random().secret(), id: 1, links: {}, reviewUntil: until }
  await page.addInitScript((saved) => localStorage.setItem('nestra-demo-1', saved), JSON.stringify({ step: 'ready', visit }))
  await page.goto('/#/purchase')
  const problem = page.getByRole('button', { name: 'Hay un problema' })
  const over = page.getByText('El plazo para avisar un problema ya terminó.')
  await expect(problem).toBeVisible()
  await expect(over).toHaveCount(0)
  await page.clock.fastForward(61_000)
  await expect(over).toBeVisible()
  await expect(problem).toHaveCount(0)
  await expect(page.getByTestId('holds')).toContainText('hasta que confirmes el retiro o alguien pida')
  // She can still say that she picked it up.
  await expect(page.getByRole('button', { name: 'Ya lo retiré' })).toBeVisible()
})

test('A1 on Stellar: what the screen says is what the contract says', async ({ page }) => {
  const { demo, explorer, nestra, usdc } = net()
  await page.goto('/')
  await page.getByRole('button', { name: 'Probá la demo' }).click()
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  const visit = await savedVisit(page)
  const id = nativeToScVal(visit.id, { type: 'u32' })
  const emily = nativeToScVal(Keypair.fromSecret(visit.secret).publicKey(), { type: 'address' })
  const balance = () => ask(usdc, 'balance', emily)
  expect(await ask(nestra, 'quote', id)).toBe(405_600_000n)
  expect(await balance()).toBe(0n)

  await page.getByRole('button', { name: 'Cerrar la compra' }).click()
  await page.getByRole('button', { name: 'Recuperar 5,32' }).click()
  await page.getByRole('button', { name: 'Simular aviso del comercio' }).click()
  await expect(page.getByRole('button', { name: 'Ya lo retiré' })).toBeEnabled()
  expect(await balance()).toBe(53_152_000n)

  // The page can be closed at any moment: the contract remembers.
  await page.reload()
  await page.getByRole('button', { name: 'Ya lo retiré' }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
  expect((await ask(nestra, 'get', id)).shared[0].seats[2].state).toBe(2)
  // A network of its own has no public pages to link to.
  await expect(page.locator('.proofs a')).toHaveCount(explorer ? 5 : 0)
  // They show that it is real, so on a phone each one has room for a finger.
  for (const proof of await page.locator('.proofs a').all()) expect((await proof.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await expect(page.getByTestId('cost')).toHaveText(/La red cobró 0,0\d\d XLM de prueba por estos 5 pasos/)
  // The automatic people give back what they have left, for the next visits.
  const { cast } = await ask(demo, 'get_stage')
  for (const person of cast) await expect.poll(() => ask(usdc, 'balance', nativeToScVal(person, { type: 'address' }))).toBe(0n)
})

test('the foot of a story comes after the story, so it does not jump when Stellar answers', async ({ page }) => {
  let answer = () => {}
  const held = new Promise<void>((done) => { answer = done })
  await page.route(to(net().rpc), async (route) => { await held; await route.continue() })
  await page.goto('/#/happened/reference')
  await expect(page.getByText('Leyendo los registros en Stellar…')).toBeVisible()
  const foot = page.locator('article > .notice')
  // Asked once and not until it is true: the page gives up on its own after a while.
  expect(await foot.count()).toBe(0)
  answer()
  // The purchase of the reference is only on the public network. Any other one answers that it has no records of it.
  await expect(page.getByTestId(net().explorer ? 'story-source' : 'story-none')).toBeVisible()
  await expect(foot).toBeVisible()
})

test('W8 on Stellar: with site data blocked the page says that it will forget, and she can still get ready to pay', async ({ page }) => {
  await page.addInitScript(() => {
    const denied = () => new DOMException('The request was denied.', 'SecurityError')
    Object.defineProperty(window, 'localStorage', { get() { throw denied() } })
    Object.defineProperty(navigator, 'locks', { value: { request: async () => { throw denied() } } })
  })
  await page.goto('/?lang=es#/project') // a language that nobody kept has to come in the link
  await expect(page.getByTestId('no-store')).toBeVisible()
  await page.goto('/?lang=es#/last-spot')
  await expect(page.getByTestId('no-store')).toBeVisible()
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled({ timeout: 60_000 })
})

test('six people at the same moment get a purchase each', async ({ browser }) => {
  const ids = await Promise.all([1, 2, 3, 4, 5, 6].map(async () => {
    const page = await (await browser.newContext()).newPage()
    await page.goto('/#/last-spot')
    await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
    await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled({ timeout: 80_000 })
    return (await savedVisit(page)).id
  }))
  expect(new Set(ids).size).toBe(6)
})

test('if Stellar does not answer she can try again, and nothing is shown as done', async ({ page }) => {
  const { friendbot, rpc: url } = net()
  const blocked = to(friendbot)
  await page.route(blocked, (route) => route.abort())
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await expect(page.getByText('No pudimos preparar tu cuenta de prueba.')).toBeVisible()
  // W9: and there is a way to see it all without the network.
  await expect(page.getByRole('link', { name: 'O verlo como simulación' })).toHaveAttribute('href', /\/\?simulation&lang=es#\/last-spot$/)
  await page.unroute(blocked)
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled()
  await page.route(to(url), (route) => route.abort())
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByRole('alert')).toContainText('No pudimos confirmarlo en Stellar')
  await expect(page.getByTestId('units')).toHaveText('4')
})

test('W9: with a network that never answers, the page says so and the simulation needs nothing from it', async ({ page }) => {
  const { friendbot, rpc: url } = net()
  let asked = 0
  for (const address of [friendbot, url]) await page.route(to(address), () => { asked++ })
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await expect(page.getByRole('alert')).toContainText('tardando más de lo normal', { timeout: 30_000 })
  await page.getByRole('link', { name: 'O verlo como simulación' }).click()
  await expect(page.getByTestId('pretend')).toContainText('Estás en una demo. No se cobra nada de verdad.')
  const before = asked
  for (const name of ['Depositar 20,00', 'Ver mi compra', 'Cerrar la compra', 'Recuperar 5,32', 'Simular aviso del comercio', 'Ya lo retiré']) await page.getByRole('button', { name, exact: name === 'Ya lo retiré' }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
  expect(asked).toBe(before)
  await expect(page.locator('.proofs')).toHaveCount(0)
  await page.getByRole('link', { name: 'Ir a la versión que usa Stellar' }).click()
  await expect(page.getByText('Todavía no te sumaste a ninguna compra.')).toBeVisible()
})

test('A16: with a fingerprint she makes her account, pays in and picks up', async ({ page }) => {
  const { nestra, usdc } = net()
  const { touches, recognises } = await phone(page)
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Creá tu cuenta de Stellar con tu huella o tu cara' }).click()
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled()
  const visit = await savedVisit(page)
  const emily = nativeToScVal(visit.account.address, { type: 'address' })
  const id = nativeToScVal(visit.id, { type: 'u32' })
  const balance = () => ask(usdc, 'balance', emily)
  expect(visit.account.address).toMatch(/^C/)
  expect(await balance()).toBe(200_000_000n)

  // Somebody else's finger: nothing moves.
  await recognises(false)
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await balance()).toBe(200_000_000n)
  await expect(page.getByRole('alert')).toContainText('No se aprobó con tu huella')
  expect(touches.count).toBe(0)
  await recognises(true)
  // That warning belongs to this screen, and does not follow her to another.
  await page.goto('/#/purchase')
  await expect(page.getByRole('heading', { name: 'Mi compra' })).toBeVisible()
  await page.goto('/#/last-spot')
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled()
  await expect(page.getByRole('alert')).toHaveCount(0)

  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  expect(await balance()).toBe(0n)
  expect((await ask(nestra, 'get', id)).shared[0].seats[2].buyer).toBe(visit.account.address)
  await page.getByRole('button', { name: 'Ver mi compra' }).click()
  await page.getByRole('button', { name: 'Cerrar la compra' }).click()
  await page.getByRole('button', { name: 'Recuperar 5,32' }).click()
  await page.getByRole('button', { name: 'Simular aviso del comercio' }).click()
  await expect(page.getByRole('button', { name: 'Ya lo retiré' })).toBeEnabled()
  await page.reload()
  // E5: a complaint freezes her part. Once it is solved, she confirms.
  page.on('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Hay un problema' }).click()
  await expect(page.getByText('Avisaste un problema.')).toBeVisible()
  expect((await ask(nestra, 'get', id)).shared[0].seats[2].state).toBe(1)
  if (net().network === 'testnet') await expect(page.getByRole('link', { name: 'Devolvió la plata' })).toHaveAttribute('href', /\/testnet\/tx\/e88ea9b0/)
  await page.reload()
  await page.getByRole('button', { name: 'Se resolvió y ya lo retiré' }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
  expect((await ask(nestra, 'get', id)).shared[0].seats[2].state).toBe(2)
  expect(await balance()).toBe(53_152_000n)
  expect(touches.count).toBe(3) // paying in, reporting and confirming; the rest needs no approval

  // Starting over keeps the account and does not ask for a new one.
  await page.getByRole('button', { name: 'Reiniciar demo' }).click()
  await page.goto('/#/last-spot')
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled()
  expect((await savedVisit(page)).account.address).toBe(visit.account.address)
})

test('from the home page she finds where to enter with a fingerprint, and My project makes her account', async ({ page }) => {
  const { kept } = await phone(page)
  await page.goto('/')
  const touch = page.getByRole('link', { name: 'También podés entrar con tu huella o tu cara. Sin billetera ni contraseña.' })
  await touch.click()
  await expect(page.getByRole('button', { name: 'Creá tu cuenta de Stellar con tu huella o tu cara' })).toBeVisible()

  await page.goto('/#/project')
  const mine = page.getByTestId('my-account')
  await expect(mine.getByRole('button', { name: 'Ya tengo una cuenta' })).toBeVisible()
  await mine.getByRole('button', { name: 'Creá tu cuenta de Stellar con tu huella o tu cara' }).click()
  await expect(mine.getByText('Tu cuenta está abierta en este navegador.')).toBeVisible()
  const { account } = await savedVisit(page)
  expect(account.address).toMatch(/^C/)
  await expect(mine.getByTestId('account')).toHaveAttribute('href', new RegExp(`/contract/${account.address}$`))
  await expect(mine.getByRole('button')).toHaveCount(0)
  expect(await kept()).toHaveLength(1)

  // The home page has nothing else to offer, and the demo goes on with that same account.
  await page.goto('/#/')
  await expect(touch).toHaveCount(0)
  await page.goto('/#/last-spot')
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled()
  expect((await savedVisit(page)).account.address).toBe(account.address)
  expect(await kept()).toHaveLength(1)
})

test('W7: on another phone the same fingerprint opens the account and finds the purchase', async ({ page, browser }) => {
  const { nestra } = net()
  const first = await phone(page)
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Creá tu cuenta de Stellar con tu huella o tu cara' }).click()
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByTestId('units')).toHaveText('5')
  const { account, id, secret } = await savedVisit(page)

  // A new phone, which only has what Google or Apple copied: the fingerprint.
  const other = await (await browser.newContext()).newPage()
  const second = await phone(other)
  await second.receive(await first.kept())
  await other.goto('/#/project')
  await other.getByRole('button', { name: 'Ya tengo una cuenta' }).click()
  await other.getByRole('button', { name: 'Mi compra · MDF 3 mm' }).click()
  await expect(other.getByRole('button', { name: 'Cerrar la compra' })).toBeEnabled()
  const opened = await savedVisit(other)
  expect([opened.account.address, opened.id]).toEqual([account.address, id])
  expect(opened.secret).not.toBe(secret)

  // And it obeys there too: only the owner's fingerprint can report a problem.
  await other.getByRole('button', { name: 'Cerrar la compra' }).click()
  await other.getByRole('button', { name: 'Recuperar 5,32' }).click()
  await other.getByRole('button', { name: 'Simular aviso del comercio' }).click()
  other.on('dialog', (dialog) => dialog.accept())
  await other.getByRole('button', { name: 'Hay un problema' }).click()
  await expect(other.getByText('Avisaste un problema.')).toBeVisible()
  expect((await ask(nestra, 'get', nativeToScVal(id, { type: 'u32' }))).shared[0].seats[2].state).toBe(1)

  // A fingerprint from somewhere else opens nothing.
  const stranger = await (await browser.newContext()).newPage()
  const third = await phone(stranger)
  await third.receive((await first.kept()).map((one) => ({ ...one, userHandle: btoa('somebody') })))
  await stranger.goto('/#/purchase')
  await stranger.getByRole('button', { name: 'Ya tengo una cuenta' }).click()
  await expect(stranger.getByText('Esa huella no abrió ninguna cuenta de Stellar acá.')).toBeVisible()
  expect(await stranger.evaluate(() => JSON.parse(localStorage.getItem('nestra-demo-1') ?? '{}').visit)).toBeUndefined()
})

/** Two tabs of the same browser, which share one purchase, and what the tests of W8 do in them. */
async function twoTabs(page: Page, context: BrowserContext) {
  const { friendbot, nestra, rpc: url } = net()
  const other = await context.newPage()
  const { kept } = await phone(other)
  const restart = (tab: Page) => tab.getByRole('button', { name: 'Reiniciar demo' })
  const tap = (tab: Page, name: string) => tab.getByRole('button', { name }).click()
  const pay = page.getByRole('button', { name: 'Depositar 20,00' })
  const saved = () => page.evaluate(() => {
    const { step, visit } = JSON.parse(localStorage.getItem('nestra-demo-1')!)
    return { step, id: visit?.id, secret: visit?.secret, account: visit?.account?.address, paying: visit?.paying }
  })
  /** The network answers that tab only when it is let go. */
  const hold = async (tab: Page) => {
    let letGo = () => {}
    const free = new Promise<void>((done) => { letGo = done })
    for (const address of [friendbot, url]) await tab.route(to(address), async (route) => { await free; await route.continue() })
    return async () => {
      letGo()
      await expect(restart(tab)).toBeEnabled({ timeout: 90_000 }) // it is not busy any more
      await tab.unrouteAll({ behavior: 'wait' })
    }
  }
  const ready = async () => {
    await page.goto('/#/last-spot')
    await tap(page, 'Probar sin crear una cuenta')
    await expect(pay).toBeEnabled({ timeout: 60_000 })
    return saved()
  }
  const refused = (tab: Page) => expect(tab.getByRole('alert')).toContainText('en otra pestaña')
  /** Who has Emily's spot, asking the contract and not the page. */
  const buyerIn = async (id: number) => (await ask(nestra, 'get', nativeToScVal(id, { type: 'u32' }))).shared[0].seats[2].buyer
  return { other, kept, restart, tap, pay, saved, hold, ready, refused, buyerIn }
}

test('W8: while one tab prepares or pays, the other cannot put anything in its place', async ({ page, context }) => {
  const { other, kept, tap, pay, saved, hold, refused, buyerIn } = await twoTabs(page, context)
  for (const tab of [page, other]) await tab.goto('/#/last-spot')
  let release = await hold(other)
  await tap(other, 'Probar sin crear una cuenta')
  await tap(page, 'Probar sin crear una cuenta')
  await refused(page)
  await release()
  await expect(other.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled()
  await expect(pay).toBeEnabled()
  const purchase = await saved()

  // Even if the person says that they want to leave the purchase.
  other.on('dialog', (dialog) => dialog.accept())
  release = await hold(page)
  await pay.click()
  await expect.poll(async () => (await saved()).paying).toBe(true)
  for (const [screen, button] of [['agent', 'Entrar con tu huella o tu cara'], ['purchase', 'Ya tengo una cuenta']] as const) {
    await other.goto(`/#/${screen}`)
    await expect(other.getByRole('alert')).toHaveCount(0)
    await tap(other, button)
    await refused(other)
  }
  await release()
  await expect(page.getByTestId('units')).toHaveText('5')
  expect(await kept()).toHaveLength(0)
  expect(await saved()).toEqual({ ...purchase, step: 'deposited' })
  expect(await buyerIn(purchase.id)).toBe(Keypair.fromSecret(purchase.secret).publicKey())
})

test('W8: while one tab makes an account, the other cannot pay in the purchase it is about to leave', async ({ page, context }) => {
  const { other, kept, restart, tap, pay, saved, hold, ready, refused, buyerIn } = await twoTabs(page, context)
  const { id } = await ready()
  await other.goto('/#/agent')
  await expect(restart(other)).toBeEnabled()
  const release = await hold(other)
  await tap(other, 'Entrar con tu huella o tu cara')
  await expect(restart(other)).toBeDisabled()
  await pay.click()
  await refused(page)
  await release()
  expect(await kept()).toHaveLength(1)
  expect(await saved()).toMatchObject({ step: 'none', id: undefined, account: expect.stringMatching(/^C/) })
  expect(await buyerIn(id)).toBeFalsy()
})

test('W8: starting over in one tab while the other pays leaves nothing half done', async ({ page, context }) => {
  const { other, restart, pay, saved, hold, ready, buyerIn } = await twoTabs(page, context)
  const { id } = await ready()
  await other.goto('/#/last-spot')
  await expect(restart(other)).toBeEnabled()
  other.on('dialog', (dialog) => dialog.accept())
  const release = await hold(page)
  await pay.click()
  await expect.poll(async () => (await saved()).paying).toBe(true)
  await restart(other).click()
  await release()
  expect(await buyerIn(id)).toBeTruthy()
  expect(await saved()).toMatchObject({ step: 'none', id: undefined })
})

test('W8: if nobody says whether a deposit was made, the page asks before leaving that purchase', async ({ page, context }) => {
  const { tap, pay, saved, ready } = await twoTabs(page, context)
  const purchase = await ready()
  await page.route(to(net().rpc), (route) => route.abort())
  await pay.click()
  await expect(page.getByRole('alert')).toContainText('No pudimos confirmarlo en Stellar', { timeout: 90_000 })
  const asked: string[] = []
  page.on('dialog', (dialog) => { asked.push(dialog.message()); void dialog.dismiss() })
  await page.goto('/#/agent')
  await tap(page, 'Entrar con tu huella o tu cara')
  await expect.poll(() => asked).toHaveLength(1)
  expect(await saved()).toEqual({ ...purchase, paying: true })
  // When the contract answers, there was no deposit and it is free again.
  await page.unrouteAll({ behavior: 'wait' })
  await page.reload()
  await expect.poll(async () => (await saved()).paying).toBeUndefined()
})

test('W3: if the network asks her to approve something else, there is no fingerprint', async ({ page }) => {
  const { rpc: url, usdc } = net()
  const { touches } = await phone(page)
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Creá tu cuenta de Stellar con tu huella o tu cara' }).click()
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled()
  const visit = await savedVisit(page)
  const thief = new Address(net().demo).toScAddress()
  let changed = 0
  // A network node that lies: same purchase on the screen, but the money goes elsewhere.
  await page.route(to(url), async (route) => {
    const answer = await route.fetch()
    const body = await answer.json()
    for (const one of body.result?.results ?? []) {
      one.auth = (one.auth ?? []).map((text: string) => {
        const { credentials, rootInvocation: root } = xdr.SorobanAuthorizationEntry.fromXdr(text, 'base64')
        const subInvocations = root.subInvocations.map((sub) => {
          if (sub.function.type !== 'sorobanAuthorizedFunctionTypeContractFn') return sub
          const { contractAddress, functionName, args } = sub.function.contractFn
          changed++
          return new xdr.SorobanAuthorizedInvocation({
            function: new xdr.SorobanAuthorizedFunctionContractFn(new xdr.InvokeContractArgs({ contractAddress, functionName, args: [args[0]!, xdr.ScVal.scvAddress(thief), args[2]!] })),
            subInvocations: [],
          })
        })
        return new xdr.SorobanAuthorizationEntry({ credentials, rootInvocation: new xdr.SorobanAuthorizedInvocation({ function: root.function, subInvocations }) }).toXdr('base64')
      })
    }
    await route.fulfill({ response: answer, json: body })
  })
  await page.getByRole('button', { name: 'Depositar 20,00' }).click()
  await expect(page.getByRole('alert')).toContainText('Lo frenamos y tu plata no se movió')
  expect(changed).toBeGreaterThan(0)
  expect(touches.count).toBe(0)
  expect(await ask(usdc, 'balance', nativeToScVal(visit.account.address, { type: 'address' }))).toBe(200_000_000n)
})

test('W5 on Stellar: the shop does not deliver, or the group does not fill up, and the money comes back', async ({ page }) => {
  const { demo, usdc } = net()
  await page.goto('/#/what-if')
  // A case at its normal speed never says that the network is slow.
  await page.evaluate(() => new MutationObserver(() => { const alert = document.querySelector('[role=alert]'); if (alert) document.body.dataset.alarm ??= alert.textContent ?? '' }).observe(document.body, { childList: true, subtree: true }))
  await page.getByRole('button', { name: 'Que el comercio no entregue' }).click()
  await expect(page.getByText('Volvieron a vos 20,00 USDC. El comercio no cobró.')).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Que no se complete el grupo' }).click()
  await expect(page.getByText('Volvieron a Sarah 58,00 USDC.')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('Volvieron a Mike 32,00 USDC.')).toBeVisible()
  // Checked in every run: the only alert there may be is the note that a step is taking longer than usual. A failure is never forgiven.
  const alarm = await page.evaluate(() => document.body.dataset.alarm)
  expect(alarm === undefined || alarm.startsWith('La red de prueba de Stellar está tardando'), `an alert that should not be there: ${alarm}`).toBe(true)
  // Everything the demo lent goes back to it.
  const { cast } = await ask(demo, 'get_stage')
  for (const person of cast) await expect.poll(() => ask(usdc, 'balance', nativeToScVal(person, { type: 'address' })), { timeout: 60_000 }).toBe(0n)
})

test('W12 on Stellar: one tap makes a whole purchase and one that fails, and the contract says the same as the page', async ({ page }) => {
  test.setTimeout(240_000)
  const { explorer, nestra, rpc: url } = net()
  // A purchase of the visitor's own, which the run must not touch.
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Probar sin crear una cuenta' }).click()
  await expect(page.getByRole('button', { name: 'Depositar 20,00' })).toBeEnabled()
  const saved = () => page.evaluate(() => localStorage.getItem('nestra-demo-1'))
  const before = await saved()

  await page.getByTestId('on-testnet').getByRole('link', { name: 'Para el jurado' }).click()
  await expect(page.getByText('Tarda más o menos un minuto.')).toBeVisible()
  await expect(page.locator('main')).toContainText('Red de prueba de Stellar con USDC de prueba. No es dinero real.')
  await page.evaluate(() => new MutationObserver(() => { const alert = document.querySelector('main [role=alert]'); if (alert) document.body.dataset.alarm ??= alert.textContent ?? '' }).observe(document.body, { childList: true, subtree: true }))
  const from = Date.now()
  await page.getByRole('button', { name: 'Empezar' }).click()
  const lines = page.getByTestId('run').locator('li')
  await expect(lines).toHaveCount(10, { timeout: 150_000 })
  test.info().annotations.push({ type: 'seconds', description: ((Date.now() - from) / 1000).toFixed(1) })
  await expect(lines).toContainText([/con 20,00\sUSDC/, /depositó 20,00\sUSDC/, /de 43,68\sUSDC a 40,56\sUSDC/, /cerró a 40,56\sUSDC/, /Volvieron a Emily 5,32\sUSDC\. Su pieza cuesta 14,68\sUSDC/, /todavía no cobró/, /cobraron 13,56\sUSDC/, /depositó 20,00\sUSDC en otra compra/, /Venció el plazo/, /Volvieron a Emily 20,00\sUSDC, todo lo que puso/])
  const alarm = await page.evaluate(() => document.body.dataset.alarm)
  expect(alarm === undefined || alarm.startsWith('La red de prueba de Stellar está tardando'), `an alert that should not be there: ${alarm}`).toBe(true)
  expect(await saved()).toBe(before)

  // Nine links and eight transactions: the deposit is what lowers the price. The network says that each one was done.
  const links = await page.getByTestId('run').getByRole('link').evaluateAll((all) => all.map((one) => (one as HTMLAnchorElement).href))
  if (explorer) {
    expect(links.map((link) => link.replace(/[0-9a-f]{64}$/, ''))).toEqual(Array(9).fill(`${explorer}/tx/`))
    expect(links[1]).toBe(links[2])
    const hashes = [...new Set(links.map((link) => link.slice(-64)))]
    expect(hashes).toHaveLength(8)
    const server = new rpc.Server(url, { allowHttp: true })
    for (const hash of hashes) expect((await server.getTransaction(hash)).status, hash).toBe('SUCCESS')
  }
  // The contract, asked without the page: her spot is paid, at the lower price, and she got her change.
  await page.getByRole('button', { name: 'Ver el registro de la compra entera' }).click()
  await expect(page).toHaveURL(/#\/happened\/\d+$/)
  const id = Number(page.url().split('/').pop())
  expect(id).not.toBe(JSON.parse(before!).visit.id)
  expect(await ask(nestra, 'quote', nativeToScVal(id, { type: 'u32' }))).toBe(405_600_000n)
  expect((await purchase(id)).shared[0].seats[2]).toMatchObject({ limit: 200_000_000n, returned: 53_152_000n, state: 2 })
  // The record is offered when the other buyers finished too, so it says that the sums add up and nothing is held.
  await expect(page.getByTestId('story-totals')).toContainText('Las cuentas cierran.')
  const { orders, shared } = await purchase(id)
  expect([...orders, ...shared[0].seats].map(({ state }) => state)).toEqual([2, 2, 2, 2, 2])
  // The last buyer is the one of the lines, and the way back leads to them.
  await expect(page.getByTestId('story')).toContainText('Emily')
  await expect(page.getByTestId('story')).not.toContainText(/la última persona/i)
  await page.getByRole('button', { name: '← Volver' }).click()
  await expect(page).toHaveURL(/#\/judge$/)
  await expect(lines).toHaveCount(10)
})

test('W12: if the network goes away in the middle, what happened stays, nothing else is told and it can start again', async ({ page }) => {
  test.setTimeout(240_000)
  const { rpc: url } = net()
  await page.goto('/#/judge')
  await page.getByRole('button', { name: 'Empezar' }).click()
  const lines = page.getByTestId('run').locator('li')
  await expect(lines).toHaveCount(3, { timeout: 90_000 })
  const opened = () => lines.first().getByRole('link').getAttribute('href')
  const first = net().explorer && await opened()
  await page.route(to(url), (route) => route.abort())
  await expect(page.getByRole('alert')).toContainText('No pudimos confirmarlo en Stellar', { timeout: 100_000 })
  const landed = await lines.allInnerTexts()
  expect(landed.length).toBeGreaterThanOrEqual(3)
  expect(landed.length).toBeLessThan(7)
  await expect(page.getByTestId('doing')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'O verlo como simulación' })).toHaveAttribute('href', /\/\?simulation&lang=es#\/judge$/)
  await expect(page.getByRole('button', { name: 'Ver una compra de prueba terminada' })).toHaveCount(net().network === 'testnet' ? 1 : 0)
  if (net().network === 'testnet') {
    // The deposit and the refund of the one that failed before are those of docs/transactions.md.
    const rows = readFileSync('../docs/transactions.md', 'utf8').split('\n')
    const [paid, back] = await page.locator('.run .proofs a').evaluateAll((all) => all.map((one) => (one as HTMLAnchorElement).href))
    expect(rows.find((row) => row.includes('Emily deposits 20.00 and the purchase closes'))).toContain(paid)
    expect(rows.find((row) => row.includes('the 20.00 go back'))).toContain(back)
  }
  await page.waitForTimeout(3000)
  expect(await lines.allInnerTexts()).toEqual(landed)
  // With the network back, it starts over with another account.
  await page.unrouteAll({ behavior: 'wait' })
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(lines).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(lines.first()).toContainText('Emily tiene una cuenta de prueba con 20,00', { timeout: 90_000 })
  if (net().explorer) expect(await opened()).not.toBe(first)
})

test('W12: with a network that never answers, the judge mode says so and its simulation needs nothing from it', async ({ page }) => {
  const { friendbot, rpc: url } = net()
  let asked = 0
  for (const address of [friendbot, url]) await page.route(to(address), () => { asked++ })
  await page.goto('/#/judge')
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByRole('alert')).toContainText('tardando más de lo normal', { timeout: 60_000 })
  await expect(page.getByTestId('run').locator('li')).toHaveCount(0)
  await page.getByRole('link', { name: 'O verlo como simulación' }).click()
  await expect(page.getByTestId('pretend')).toContainText('Estás en una demo. No se cobra nada de verdad.')
  await expect(page).toHaveURL(/simulation.*#\/judge$/)
  const before = asked
  await page.getByRole('button', { name: 'Empezar' }).click()
  await expect(page.getByTestId('run').locator('li')).toHaveCount(10)
  await expect(page.getByTestId('run').getByRole('link')).toHaveCount(0)
  expect(asked).toBe(before)
})

test('W13 on Stellar: the six attempts to cheat are refused by the live contract, and nothing is sent', async ({ page }) => {
  test.skip(net().network !== 'testnet', 'the finished order is only on testnet')
  const { explorer, nestra, rpc: url } = net()
  const asked = new Set<string>()
  let down = false
  await page.route(to(url), (route) => {
    asked.add(route.request().postDataJSON().method)
    return down ? route.abort() : route.continue()
  })
  await page.goto('/#/cheat')
  await expect(page.locator('main')).toContainText('No se firma, no se manda y no se paga nada.')
  const REASONS = { seat: '117 SeatTaken', price: '110 LimitTooLow', unsigned: 'Auth InvalidAction', refund: '108 NothingToClaim', pickup: '112 WrongState', early: '105 TooEarly' }
  const all = page.getByRole('button', { name: 'Probar las seis' })
  await all.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('count')).toHaveText('El contrato frenó 6 de 6 trampas.')
  await expect(all).toBeFocused()
  for (const [id, reason] of Object.entries(REASONS)) await expect(page.getByTestId(`cheat-${id}`).getByRole('status')).toContainText(`Error ${reason}.`)
  const links = await page.locator('.cheats a').evaluateAll((found) => found.map((one) => (one as HTMLAnchorElement).href))
  expect(links.filter((link) => link === `${explorer}/contract/${nestra}`)).toHaveLength(4)
  expect(links.filter((link) => link.startsWith(`${explorer}/tx/`))).toHaveLength(2)
  // Only questions.
  expect([...asked].sort()).toEqual(['getLedgerEntries', 'simulateTransaction'])

  // Without the network it is not a refusal, and it can be tried again from the same button.
  down = true
  const early = page.getByTestId('cheat-early')
  const again = early.getByRole('button', { name: 'Intentarlo otra vez Cerrar la compra antes de su fecha' })
  await again.click()
  await expect(early).toContainText('Stellar no respondió. Probá otra vez.')
  await expect(early).not.toContainText('El contrato dijo que no')
  await expect(page.getByTestId('count')).toHaveText('El contrato frenó 5 de 6 trampas.')
  down = false
  await again.click()
  await expect(early).toContainText('Error 105 TooEarly.')

  // The simulation has no answers of its own, only the way here.
  await page.goto('/?simulation#/cheat')
  await page.locator('main').getByRole('link', { name: 'Ir a la versión que usa Stellar' }).last().click()
  await expect(page.getByRole('button', { name: 'Probar las seis' })).toBeVisible()
})

test('A18 on Stellar: the contract refuses a plan with a part on top of another', async ({ page }) => {
  await page.goto('/#/what-if')
  const panel = page.getByTestId('OnTop')
  for (const [button, says] of [[undefined, 'Plano aprobado'], ['Encimar tu pieza con la de Mike', 'Plano rechazado. Dos piezas se pisan'], ['Volver al plano original', 'Plano aprobado']] as const) {
    if (button) await panel.getByRole('button', { name: button }).click()
    await panel.getByRole('button', { name: 'Revisar el plano' }).click()
    await expect(panel).toContainText(says)
  }
  await expect(panel).toContainText('Lo revisa el programa que está en Stellar')
})

/** The sheet a browser remembers, and one of the spots of that purchase as the contract keeps it. */
const keptSheet = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('nestra-own-sheet')!))
const purchase = (id: number) => ask(net().nestra, 'get', nativeToScVal(id, { type: 'u32' }))
const usdcOf = (who: string): Promise<bigint> => ask(net().usdc, 'balance', nativeToScVal(who, { type: 'address' }))

test('Cut: two people in two browsers share a sheet through its link, and each one pays only their part', async ({ page, context, browser, baseURL }) => {
  test.setTimeout(480_000)
  await page.goto('/#/cut')
  await page.getByRole('tab', { name: 'Compartir placa' }).click()
  await page.getByRole('button', { name: 'Abrir esta placa en la red de prueba de Stellar' }).click()
  const another = page.getByRole('button', { name: 'Probar con otro plano' })
  // Leaving the screen does not stop it. On coming back, and in another tab, it goes on step by step and cannot be forgotten.
  await expect(page.locator('.own-steps .done')).not.toHaveCount(0, { timeout: 60_000 })
  await page.evaluate(() => { location.hash = '#/explore' })
  await expect(page.getByTestId('own')).toHaveCount(0)
  await page.evaluate(() => { location.hash = '#/cut' })
  const tab = await context.newPage()
  await tab.goto('/#/cut')
  for (const one of [page, tab]) {
    await expect(one.locator('.own-steps .done')).not.toHaveCount(0)
    await expect(one.getByRole('button', { name: 'Probar con otro plano' })).toHaveCount(0)
  }
  const says = page.getByTestId('own-now')
  await expect(says).toContainText('Falta que la otra persona tome su lugar', { timeout: 200_000 })
  await expect(tab.getByTestId('own-now')).toContainText('Falta que la otra persona')
  await tab.close()

  const first = await keptSheet(page)
  const opened = await purchase(first.id)
  const area = (pieces: { w: number; h: number }[]) => pieces.reduce((sum, { w, h }) => sum + w * h, 0)
  expect(opened.shared[0].seats.map(({ plan }: { plan: { weight: number } }) => plan.weight)).toEqual([area(first.pieces.slice(0, 1)), area(first.pieces.slice(1))])
  expect([opened.shared[0].seats[0].buyer, opened.shared[0].seats[0].limit, opened.shared[0].seats[1].buyer ?? null]).toEqual([first.buyer, BigInt(first.deposit), null])

  // As if the page had been closed before the network answered: the browser does not know of any deposit.
  await page.evaluate(() => {
    const { links: { take, ...links }, stored, told, asked, done, ...rest } = JSON.parse(localStorage.getItem('nestra-own-sheet')!)
    localStorage.setItem('nestra-own-sheet', JSON.stringify({ ...rest, links, done: done.filter((step: string) => step !== 'take') }))
  })
  await page.reload()
  await expect(says).toContainText('Falta que la otra persona')
  await expect(another).toHaveCount(0)

  // Somebody else, in a browser that knows nothing. A link with another size is refused before anybody pays.
  const link = `/#/join/${first.id}/${first.mine.join('-')}/${first.plan}`
  const second = await (await browser.newContext({ baseURL, locale: 'es-AR', viewport: { width: 360, height: 740 } })).newPage()
  await second.goto(link.replace('460x456', '460x455'))
  await expect(second.getByRole('alert')).toContainText('no coincide con lo que guarda el contrato')
  // On a phone whose clock is past the closing date it is closed, and with one that is a month behind the date makes no sense.
  for (const [clock, says] of [[first.deadline + 1, 'Esta placa ya cerró'], [first.deadline - 30 * 86_400, 'La hora de cierre no coincide con el reloj de este dispositivo']] as const) {
    const other = await (await browser.newContext({ baseURL, locale: 'es-AR' })).newPage()
    await other.clock.setFixedTime(clock * 1000)
    await other.goto(link)
    await expect(other.getByRole('alert')).toContainText(says)
    await expect(other.getByRole('button', { name: /^Tomar mi lugar/ })).toHaveCount(0)
    await other.context().close()
  }
  await second.goto(link)
  await expect(second.getByTestId('join')).toContainText('las áreas coinciden')
  // Before the deposit they read from when a silent shop means the money can be taken back: one hour after the closing date.
  const back = await second.evaluate((at) => new Date(at * 1000).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }), first.deadline + 3600)
  await expect(second.getByTestId('join')).toContainText(`Si a las ${back}`)
  await expect(second.getByTestId('join')).toContainText('no avisó que las piezas están cortadas desde esa hora recuperás todo tu depósito')
  // The phone drops the page after the test USDC arrive and before the deposit is sent. On coming back it can be tried again.
  // What is sent once the first step is done is the deposit. It never leaves, however fast the network is.
  let dropped = false
  await second.route('**/*', async (route) => {
    if (!route.request().postData()?.includes('"sendTransaction"') || !await second.locator('.own-steps .done').count()) return route.fallback()
    dropped = true
    await route.abort()
  })
  await second.getByRole('button', { name: /^Tomar mi lugar y depositar/ }).click()
  await expect.poll(() => dropped, { timeout: 120_000 }).toBe(true)
  await second.reload()
  await second.unrouteAll({ behavior: 'ignoreErrors' })
  // First it asks for that deposit by its number, for as long as the network could still take it: about a minute.
  await expect(second.getByTestId('own')).toContainText('No sabemos si tu depósito llegó', { timeout: 120_000 })
  await second.getByRole('button', { name: 'Reintentar' }).click()
  const theirs = second.getByTestId('own-now')
  // Neither of them reloads: each page asks the contract what the other person did.
  for (const one of [theirs, says]) await expect(one).toContainText('El precio bajó de 43,68 USDC a 40,56 USDC por placa para todos', { timeout: 120_000 })

  const joined = await keptSheet(second)
  expect(joined.buyer).not.toBe(first.buyer)
  const before = await usdcOf(joined.buyer)
  await theirs.getByRole('button', { name: 'Cerrar la compra' }).click()
  await expect(theirs).toContainText('Quien abrió la placa hace de comercio', { timeout: 60_000 })
  // The proof of the closing is written as soon as it is known, and the one of the money given back after it.
  const { links } = await keptSheet(second)
  expect([links.close, links.back]).toEqual([expect.stringMatching(/^[0-9a-f]{64}$/), expect.stringMatching(/^[0-9a-f]{64}$/)])
  const change = await usdcOf(joined.buyer) - before
  expect(change).toBeGreaterThan(0n)
  await says.getByRole('button', { name: /^Recuperar/ }).click()
  await says.getByRole('button', { name: 'Avisar que está listo' }).click()
  for (const one of [theirs, says]) {
    await one.getByRole('button', { name: 'Ya lo retiré' }).click()
    await expect(one).toContainText('Listo. Pagaste')
  }

  // Two different people paid, and between them exactly the sheet at the lower price, the cutting and the service.
  const { status, shared: [{ seats }] } = await purchase(first.id)
  expect(status).toEqual(['Settled', 390_000_000n])
  expect(seats.map(({ buyer, state }: { buyer: string; state: number }) => [buyer, state])).toEqual([[first.buyer, 2], [joined.buyer, 2]])
  expect(seats[1].returned).toBe(change)
  const paid = seats.reduce((sum: bigint, { limit, returned }: { limit: bigint; returned: bigint }) => sum + limit - returned, 0n)
  const cutting = seats.reduce((sum: bigint, { plan }: { plan: { work: bigint } }) => sum + plan.work, 0n)
  expect(paid - (390_000_000n + cutting) * 104n / 100n).toBeLessThanOrEqual(2n)
  // Whoever has a spot is not told that somebody else took it, and whoever comes late is.
  await second.getByRole('button', { name: 'Terminar con esta placa' }).click()
  await second.getByRole('tab', { name: 'Compartir placa' }).click()
  await expect(second.getByText('¿Cuáles son tuyas?')).toBeVisible()
  await second.goto(link)
  await expect(second.getByText('Ya tenés un lugar en esta placa')).toBeVisible()
  const third = await (await browser.newContext({ baseURL, locale: 'es-AR' })).newPage()
  await third.goto(link)
  await expect(third.getByRole('alert')).toContainText('Otra persona ya tomó este lugar')
  await third.context().close()
  await another.click()
  await expect(page.getByText('¿Cuáles son tuyas?')).toBeVisible()
  await second.context().close()
})

test('Cut: a link that was cut short, that has no purchase behind it or that arrives without network says so and asks for no deposit', async ({ page }) => {
  const take = page.getByRole('button', { name: /^(Tomar mi lugar|Take my spot)/ })
  // Cut short on the way, with a piece that is not in its plan or with no piece left for anybody else.
  for (const short of ['xx', '12', '12/0', '12/0/mdf', '12/9/mdf/690x760,460x456', '12/0-1/mdf/690x760,460x456', '999999999/0/mdf/690x760']) {
    await page.goto(`/#/join/${short}`)
    await expect(page.getByText('Este link está incompleto o no lleva a ningún lugar libre.'), short).toBeVisible()
    await expect(take).toHaveCount(0)
  }
  // The network does not answer: it says so, and trying again asks again. What answers then is that there is no such purchase.
  const { rpc: url } = net()
  const blocked = to(url)
  await page.route(blocked, (route) => route.abort())
  await page.goto('/#/join/999999999/0/mdf/690x760,460x456')
  await expect(page.getByRole('alert')).toContainText('La red de prueba no contestó')
  await expect(take).toHaveCount(0)
  await page.unroute(blocked)
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByRole('alert')).toContainText('No encontramos esa compra en Stellar')
  await page.getByRole('button', { name: 'View in English' }).click()
  await expect(page.getByRole('alert')).toContainText('We did not find that order on Stellar.')
  await expect(take).toHaveCount(0)
  // And there is a way to go on: a sheet of their own.
  await page.getByRole('button', { name: 'Open a sheet of your own' }).click()
  await expect(page).toHaveURL(/#\/cut$/)
})

test('Cut: if nobody opens the link, the whole deposit comes back', async ({ page }) => {
  // The offer closes when the person chose, 24 hours unless they say otherwise. VITE_OPEN_MINUTES makes it minutes, as CI does in its local network.
  test.skip(!process.env.VITE_OPEN_MINUTES, 'it waits for the closing date')
  test.setTimeout(480_000)
  await page.goto('/#/cut')
  await page.getByRole('tab', { name: 'Compartir placa' }).click()
  await page.getByRole('button', { name: 'Abrir esta placa en la red de prueba de Stellar' }).click()
  const says = page.getByTestId('own-now')
  await expect(says).toContainText('Falta que la otra persona', { timeout: 200_000 })
  const { buyer, deposit } = await keptSheet(page)
  const before = await usdcOf(buyer)
  await says.getByRole('button', { name: /^Cerrar la placa y recuperar/ }).click({ timeout: 240_000 })
  await expect(page.getByText('a tu cuenta.')).toBeVisible()
  expect(await usdcOf(buyer) - before).toBe(BigInt(deposit))
  await expect(page.getByRole('button', { name: 'Probar con otro plano' })).toBeVisible()
})
