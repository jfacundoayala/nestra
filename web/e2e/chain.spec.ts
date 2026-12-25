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

test('A1 on Stellar: what the screen says is what the contract says', async ({ page }) => {
  const { demo, nestra, usdc } = net()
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
  await expect(page.locator('.proofs a')).toHaveCount(5)
  await expect(page.getByTestId('cost')).toHaveText(/La red cobró 0,0\d\d XLM de prueba por estos 5 pasos/)
  // The automatic people give back what they have left, for the next visits.
  const { cast } = await ask(demo, 'get_stage')
  for (const person of cast) await expect.poll(() => ask(usdc, 'balance', nativeToScVal(person, { type: 'address' }))).toBe(0n)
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
  await expect(page.getByRole('link', { name: 'O verlo como simulación' })).toHaveAttribute('href', '/?simulation#/last-spot')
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
  await expect(page.getByText('Esto es una simulación y no pasa por Stellar')).toBeVisible()
  const before = asked
  for (const name of ['Depositar 20,00', 'Ver mi compra', 'Cerrar la compra', 'Recuperar 5,32', 'Simular aviso del comercio', 'Ya lo retiré']) await page.getByRole('button', { name, exact: name === 'Ya lo retiré' }).click()
  await expect(page.getByText('Cómo se repartieron tus 14,68')).toBeVisible()
  expect(asked).toBe(before)
  await expect(page.locator('.proofs')).toHaveCount(0)
  await page.getByRole('link', { name: 'Volver a Stellar' }).click()
  await expect(page.getByText('Todavía no te sumaste a ninguna compra.')).toBeVisible()
})

test('A16: with a fingerprint she makes her account, pays in and picks up', async ({ page }) => {
  const { nestra, usdc } = net()
  const { touches, recognises } = await phone(page)
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Entrar con tu huella o tu cara' }).click()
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
  if (net().network === 'testnet') await expect(page.getByRole('link', { name: 'Devolvió la plata' })).toHaveAttribute('href', /\/testnet\/tx\/e0952cf6/)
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

test('W7: on another phone the same fingerprint opens the account and finds the purchase', async ({ page, browser }) => {
  const { nestra } = net()
  const first = await phone(page)
  await page.goto('/#/last-spot')
  await page.getByRole('button', { name: 'Entrar con tu huella o tu cara' }).click()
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
  await expect(stranger.getByText('Esa huella no tiene una cuenta de NESTRA.')).toBeVisible()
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
  await page.getByRole('button', { name: 'Entrar con tu huella o tu cara' }).click()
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
  await page.evaluate(() => new MutationObserver(() => { if (document.querySelector('[role=alert]')) document.body.dataset.alarm = 'yes' }).observe(document.body, { childList: true, subtree: true }))
  const start = Date.now()
  await page.getByRole('button', { name: 'Que el comercio no entregue' }).click()
  await expect(page.getByText('Volvieron a vos 20,00 USDC. El comercio no cobró.')).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Que no se complete el grupo' }).click()
  await expect(page.getByText('Volvieron a Sarah 58,00 USDC.')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('Volvieron a Mike 32,00 USDC.')).toBeVisible()
  if (Date.now() - start < 120_000) expect(await page.evaluate(() => document.body.dataset.alarm)).toBeUndefined()
  // Everything the demo lent goes back to it.
  const { cast } = await ask(demo, 'get_stage')
  for (const person of cast) await expect.poll(() => ask(usdc, 'balance', nativeToScVal(person, { type: 'address' })), { timeout: 60_000 }).toBe(0n)
})

test('A18 on Stellar: the contract refuses a plan with a part on top of another', async ({ page }) => {
  await page.goto('/#/what-if')
  const panel = page.getByTestId('OnTop')
  for (const [button, says] of [[undefined, 'Plano aprobado'], ['Encimar a Emily con Mike', 'Plano rechazado. Dos piezas se pisan'], ['Volver al plano original', 'Plano aprobado']] as const) {
    if (button) await panel.getByRole('button', { name: button }).click()
    await panel.getByRole('button', { name: 'Revisar el plano' }).click()
    await expect(panel).toContainText(says)
  }
  await expect(panel).toContainText('Lo revisa el programa que está en Stellar')
})

test('Cut: their own plan is a shared sheet in the contract, and leaving in the middle or losing an answer never loses the deposit', async ({ page, context }) => {
  test.setTimeout(480_000)
  const { nestra, usdc } = net()
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('nestra-own-sheet')!))
  await page.goto('/#/cut')
  await page.getByRole('button', { name: 'Abrir esta placa en la red de prueba de Stellar' }).click()
  const back = page.getByRole('button', { name: /^Cerrar la placa y recuperar/ })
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
  await expect(back).toBeVisible({ timeout: 200_000 })
  await expect(tab.getByRole('button', { name: /^Cerrar la placa y recuperar/ })).toBeVisible()
  await tab.close()
  const { id, buyer, deposit, pieces, seat } = await kept()
  const { seats } = (await ask(nestra, 'get', nativeToScVal(id, { type: 'u32' }))).shared[0]
  expect(seats.map(({ plan }: { plan: { weight: number } }) => plan.weight)).toEqual(pieces.map(({ w, h }: { w: number; h: number }) => w * h))
  expect([seats[seat].buyer, seats[seat].limit]).toEqual([buyer, BigInt(deposit)])

  // As if the page had been closed before the network answered: the browser does not know of any deposit.
  await page.evaluate(() => {
    const { links: { take, ...links }, stored, asked, done, ...rest } = JSON.parse(localStorage.getItem('nestra-own-sheet')!)
    localStorage.setItem('nestra-own-sheet', JSON.stringify({ ...rest, links, done: done.filter((step: string) => step !== 'take') }))
  })
  await page.reload()
  await expect(back).toBeVisible()
  await expect(another).toHaveCount(0)

  // The offer closes in 10 minutes, or in what VITE_OPEN_MINUTES says in the local network of CI.
  if (!process.env.VITE_OPEN_MINUTES) return
  const balance = () => ask(usdc, 'balance', nativeToScVal(buyer, { type: 'address' }))
  const before = await balance()
  await expect(back).toBeEnabled({ timeout: 180_000 })
  await back.click()
  await expect(page.getByText('a tu cuenta.')).toBeVisible()
  expect(await balance() - before).toBe(BigInt(deposit))
  await expect(another).toBeVisible()
})
