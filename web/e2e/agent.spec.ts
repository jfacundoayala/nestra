import { existsSync, readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { Asset, Config, Keypair, nativeToScVal, Operation, rpc, scValToNative, Contract, Account, TransactionBuilder, type xdr } from '@stellar/stellar-sdk'
import { wrapFetchWithPaymentFromConfig } from '@x402/fetch'
import { createEd25519Signer } from '@x402/stellar'
import { ExactStellarScheme } from '@x402/stellar/exact/client'
import { phone } from './phone'

/**
 * A14: an agent we did not write buys with x402. It uses only the official x402
 * client and what our public pages say. VITE_NETWORK=local npm run e2e -- chain agent
 */
const file = `../deployments/${process.env.VITE_NETWORK}.json`
test.skip(!existsSync(file), 'needs a deployment')
const net = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
if (net.network === 'local') Config.setAllowHttp(true) // the network inside this computer
const server = () => new rpc.Server(net.rpc, { allowHttp: true })
const addr = (who: string) => nativeToScVal(who, { type: 'address' })

const tx = (from: Account, ...operations: xdr.Operation[]) => {
  const builder = new TransactionBuilder(from, { fee: '100000', networkPassphrase: net.passphrase }).setTimeout(60)
  for (const operation of operations) builder.addOperation(operation)
  return builder.build()
}
async function ask(contract: string, method: string, ...args: xdr.ScVal[]) {
  const answer = await server().simulateTransaction(tx(new Account(Keypair.random().publicKey(), '0'), new Contract(contract).call(method, ...args)))
  if (!rpc.Api.isSimulationSuccess(answer)) throw new Error(JSON.stringify(answer))
  return scValToNative(answer.result!.retval)
}
const balance = (who: string) => ask(net.usdc, 'balance', addr(who))

/** A wallet with USDC, like the one an agent already has. */
/** The giver of test money is not ours, and sometimes it answers late. */
async function fund(address: string, tries = 4): Promise<unknown> {
  try {
    return await server().fundAddress(address, net.friendbot)
  } catch (error) {
    if (tries === 1) throw error
    await new Promise((later) => setTimeout(later, 2_000))
    return fund(address, tries - 1)
  }
}
async function wallet() {
  const key = Keypair.random()
  await fund(key.publicKey())
  const usdc = new Asset('USDC', net.usdcIssuer)
  const buy = tx(await server().getAccount(key.publicKey()), Operation.changeTrust({ asset: usdc }),
    Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: '1000', destination: key.publicKey(), destAsset: usdc, destAmount: '50' }))
  buy.sign(key)
  const { hash } = await server().sendTransaction(buy)
  expect((await server().pollTransaction(hash, { attempts: 60 })).status).toBe('SUCCESS')
  return key
}
const payingFetch = (key: Keypair) =>
  wrapFetchWithPaymentFromConfig(fetch, {
    schemes: [{ network: 'stellar:testnet', client: new ExactStellarScheme(createEd25519Signer(key.secret(), 'stellar:testnet'), { url: net.rpc, horizonUrl: net.network === 'local' ? 'http://localhost:8000' : 'https://horizon-testnet.stellar.org' }) }],
    // The person sets how much their agent may spend: the official client allows
    // 1 dollar. The local USDC is not Circle's, so here it also has to be named.
    spendControls: { allowedAssets: [{ network: 'stellar:testnet', asset: net.usdc, maxAmountPerPayment: '200000000' }] },
  })

type Spot = { purchase: number; order: string }
const spotOf = async (site: string) => (await (await fetch(`${site}/api/agents`)).json()).spots[0]
const linkFor = (spot: Spot, refund: string, owner?: string) => spot.order.replace(/&refund=.*/, `&refund=${refund}${owner ? `&owner=${owner}` : ''}`)
/**
 * Takes the open spot with x402. If someone else got there first (409, with the
 * money already back, or 410, before paying), it takes the next one in the list.
 */
async function takeSpot(site: string, agent: Keypair, owner?: string) {
  for (let tries = 4; ; tries--) {
    const spot: Spot = await spotOf(site)
    const answer = await payingFetch(agent)(linkFor(spot, agent.publicKey(), owner))
    if (tries === 1 || ![409, 410].includes(answer.status)) return { spot, answer }
  }
}

test('A14: an agent finds the open spot, pays with x402 and is in the purchase', async ({ baseURL }) => {
  const [agent, slow] = await Promise.all([wallet(), wallet()])
  const seen = await spotOf(baseURL!)
  expect(seen).toMatchObject({ piece: { widthMm: 460, heightMm: 304 }, youDeposit: '20.00 USDC', expectedCost: '14.68 USDC' })

  // Without paying there is a price and nothing else.
  const price = await fetch(linkFor(seen, agent.publicKey()))
  expect(price.status).toBe(402)
  // It does not have to believe our server: the contract says where to pay.
  const order = { limit: 200_000_000n, owner: agent.publicKey(), purchase: seen.purchase, refund: agent.publicKey(), seat: 2, shared: 0 }
  const asked = nativeToScVal(order, { type: { limit: ['symbol', 'i128'], owner: ['symbol', 'address'], purchase: ['symbol', 'u32'], refund: ['symbol', 'address'], seat: ['symbol', 'u32'], shared: ['symbol', 'u32'] } })
  expect((await price.json()).accepts[0].payTo).toBe(await ask(net.gate, 'address_of', asked))

  const { spot, answer } = await takeSpot(baseURL!, agent)
  const receipt = await answer.json()
  expect(answer.status, JSON.stringify(receipt)).toBe(200)
  expect(receipt.ordered).toBe(true)
  expect(answer.headers.get('PAYMENT-RESPONSE')).toBeTruthy()

  // The purchase closed and the change came back, without anyone asking.
  expect(receipt.change).toBe('5.32 USDC')

  // What the contract says, and not what the receipt says.
  const seat = (await ask(net.nestra, 'get', nativeToScVal(spot.purchase, { type: 'u32' }))).shared[0].seats[2]
  expect(receipt.yourOrderOnStellar.split('/').at(-1)).toBe(seat.buyer)
  expect(await ask(net.nestra, 'quote', nativeToScVal(spot.purchase, { type: 'u32' }))).toBe(405_600_000n)
  expect(await balance(agent.publicKey())).toBe(35_3152000n)

  // The other people pick theirs up too, and nobody confirms for the agent.
  await expect.poll(async () => (await ask(net.nestra, 'get', nativeToScVal(spot.purchase, { type: 'u32' }))).shared[0].seats.map((s: { state: number }) => s.state), { timeout: 60_000 }).toEqual([2, 2, 0])

  // Asking again does not charge again.
  expect((await payingFetch(agent)(linkFor(spot, agent.publicKey()))).status).toBe(200)
  expect(await balance(agent.publicKey())).toBe(35_3152000n)

  // Someone whose refund address cannot hold USDC is told before paying, not after.
  const { spots: [next] } = await (await fetch(`${baseURL}/api/agents`)).json()
  const stuck = await payingFetch(slow)(next.order.replace(/&refund=.*/, `&refund=${Keypair.random().publicKey()}`))
  expect([stuck.status, (await stuck.json()).error]).toEqual([400, expect.stringContaining('cannot receive USDC')])
  expect(await balance(slow.publicKey())).toBe(50_0000000n)

  // The one who comes late is not charged, and there is a new spot to see.
  expect((await payingFetch(slow)(linkFor(spot, slow.publicKey()))).status).toBe(410)
  expect(await balance(slow.publicKey())).toBe(50_0000000n)
  expect((await (await fetch(`${baseURL}/api/agents`)).json()).spots[0].purchase).not.toBe(spot.purchase)
})

test('a spot nobody can take any more is not sold', async ({ baseURL }) => {
  const [other, agent] = await Promise.all([wallet(), wallet()])
  const { spots: [spot] } = await (await fetch(`${baseURL}/api/agents`)).json()
  // Someone buys the last whole sheet: the shared one can no longer be completed.
  const num = (value: number | bigint, type: 'u32' | 'i128') => nativeToScVal(value, { type })
  const join = await server().prepareTransaction(tx(await server().getAccount(other.publicKey()),
    new Contract(net.nestra).call('join', num(spot.purchase, 'u32'), addr(other.publicKey()), num(1, 'u32'), num(405_600_000n, 'i128'))))
  join.sign(other)
  const { hash } = await server().sendTransaction(join)
  expect((await server().pollTransaction(hash, { attempts: 60 })).status).toBe('SUCCESS')

  expect((await payingFetch(agent)(spot.order.replace(/&refund=.*/, `&refund=${agent.publicKey()}`))).status).toBe(410)
  expect(await balance(agent.publicKey())).toBe(50_0000000n)
  expect((await (await fetch(`${baseURL}/api/agents`)).json()).spots[0].purchase).not.toBe(spot.purchase)
})

test('an order that says nonsense is refused before any payment', async ({ baseURL }) => {
  for (const query of ['', 'purchase=0', 'purchase=-1&refund=x', `purchase=0&refund=${Keypair.random().publicKey()}&owner=x`])
    expect((await fetch(`${baseURL}/api/agents/order?${query}`)).status, query).toBe(400)
})

test('G10: the agent pays, and only its person confirms the pickup or complains, with a fingerprint', async ({ page, browser, baseURL }) => {
  const { recognises } = await phone(page)
  await page.goto('/#/agent')
  await page.getByRole('button', { name: 'Entrar con tu huella o tu cara' }).click()
  const request = (await page.getByText('Usá como owner').textContent())!
  const owner = /owner (C[A-Z2-7]{55})/.exec(request)![1]!
  expect(request).toContain('/api/agents')

  const agent = await wallet()
  async function buy() {
    const { spot, answer } = await takeSpot(baseURL!, agent, owner)
    const receipt = await answer.json()
    expect(answer.status, JSON.stringify(receipt)).toBe(200)
    return { ...receipt, state: async () => (await ask(net.nestra, 'get', nativeToScVal(spot.purchase, { type: 'u32' }))).shared[0].seats[2].state } as { seeYourOrder: string; state: () => Promise<number> }
  }
  /** The made-up shop needs a moment to say it is ready. */
  async function open(on: Page, link: string) {
    await expect(async () => {
      await on.goto('/')
      await on.goto(link)
      await expect(on.locator('[aria-current="step"]')).toContainText('Listo para retirar', { timeout: 5_000 })
    }).toPass({ timeout: 60_000 })
  }
  const first = await buy()
  await open(page, first.seeYourOrder)
  await expect(page.locator('.panel')).toContainText('5,32 USDC')

  // Anyone else sees the order and cannot touch it.
  const other = await browser.newPage()
  await open(other, first.seeYourOrder)
  await expect(other.getByText('Solo la persona dueña')).toBeVisible()
  await expect(other.getByRole('button', { name: 'Ya lo retiré' })).toHaveCount(0)
  // A link to something that is not an order of ours says so.
  await other.goto(`/#/order/${net.nestra}`)
  await expect(other.getByRole('alert')).toContainText('No encontramos un pedido')

  await recognises(false)
  await page.getByRole('button', { name: 'Ya lo retiré' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await first.state()).toBe(0)
  await recognises(true)
  await page.getByRole('button', { name: 'Ya lo retiré' }).click()
  await expect(page.getByText('Cobraron el comercio y el taller')).toBeVisible()
  expect(await first.state()).toBe(2)

  const second = await buy()
  await open(page, second.seeYourOrder)
  page.on('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Hay un problema' }).click()
  await expect(page.getByText('Avisaste un problema')).toBeVisible()
  expect(await second.state()).toBe(1)
})

const u32 = (value: number) => nativeToScVal(value, { type: 'u32' })
/** Opens the agent page with a new account that already has its test money. */
async function withAccount(page: Page) {
  const { touches, recognises } = await phone(page)
  await page.goto('/#/agent')
  await page.getByRole('button', { name: 'Entrar con tu huella o tu cara' }).click()
  const panel = page.getByTestId('limit')
  await expect(panel).toContainText('Tenés100,00')
  const owner = /owner (C[A-Z2-7]{55})/.exec((await page.getByText('Usá como owner').textContent())!)![1]!
  return { panel, owner, touches, recognises, left: () => ask(net.permit, 'left', addr(owner)) as Promise<bigint> }
}

test('A19: one approval, the agent buys alone, and Stellar stops it at the limit', async ({ page }) => {
  const { panel, owner, touches, recognises, left } = await withAccount(page)
  const before = touches.count
  // Without the person's finger there is no permission, and it is not told as a failure of the network.
  await recognises(false)
  await panel.getByRole('button', { name: 'Dar el permiso' }).click()
  await expect(panel.getByRole('alert')).toContainText('No se aprobó con tu huella')
  expect(await left()).toBe(0n)
  await recognises(true)
  await panel.getByRole('button', { name: 'Dar el permiso' }).click()
  await expect(panel).toContainText('Tu agente ya puede comprar')
  expect([touches.count - before, await left(), await balance(owner)]).toEqual([1, 30_0000000n, 100_0000000n])

  // It takes the spot with its own key. Nobody asks the person for anything.
  await panel.getByRole('button', { name: 'Que compre el último lugar' }).click()
  await expect(panel).toContainText('tomó el lugar a tu nombre')
  const { agent } = await ask(net.permit, 'get_permit', addr(owner))
  expect([touches.count - before, await left()]).toEqual([1, 10_0000000n])
  // The purchase was full, so it closes by itself and the change comes back to the person.
  await expect.poll(() => balance(owner), { timeout: 120_000 }).toBe(85_3152000n)
  // An account that never held USDC has no line for it, and the token answers with its error 13. That is no money. Any other error fails.
  const never = (error: unknown) => { if (/Contract, #13\)/.test(String(error))) return 0n; throw error }
  expect(await balance(agent).catch(never), 'the agent never had any money').toBe(0n)

  // G19: Stellar keeps the order, so the person finds it again. Only they confirm the pickup.
  await page.reload()
  await panel.getByRole('button', { name: 'Ver el pedido 1' }).click()
  await page.getByRole('button', { name: 'Ya lo retiré' }).click()
  await expect(page.getByText('Cobraron el comercio y el taller')).toBeVisible()

  // The next one costs more than what is left, and the contract refuses.
  await page.goto('/#/agent')
  await panel.getByRole('button', { name: 'Que intente comprar otro' }).click()
  await expect(panel).toContainText('El tope no lo permitió')
  expect([await left(), await balance(owner)]).toEqual([10_0000000n, 85_3152000n])

  await panel.getByRole('button', { name: 'Quitar el permiso' }).click()
  await expect(panel).toContainText('Le quitaste el permiso')
  expect(await left()).toBe(0n)
})

test('G11: an agent we did not write uses the limit with what our public page says', async ({ page, baseURL }) => {
  const agent = Keypair.random()
  await fund(agent.publicKey()) // for the network fee: it has no USDC
  const { panel, owner, left } = await withAccount(page)
  await panel.getByRole('button', { name: 'El mío' }).click()
  await panel.getByLabel('Dirección de Stellar de tu agente').fill(agent.publicKey())
  await panel.getByRole('button', { name: 'Dar el permiso' }).click()
  await expect(panel).toContainText('con el permiso que te di')

  async function buy(tries = 3): Promise<unknown> {
    const { spots: [spot] } = await (await fetch(`${baseURL}/api/agents`)).json()
    const { contract, call, args, then } = spot.withALimitFromYourPerson
    const asked = new Contract(contract).call(call, addr(owner), u32(args.purchase), u32(args.shared), u32(args.seat), nativeToScVal(BigInt(args.limit), { type: 'i128' }))
    const ready = await server().prepareTransaction(tx(await server().getAccount(agent.publicKey()), asked))
    ready.sign(agent)
    const { hash } = await server().sendTransaction(ready)
    const { status } = await server().pollTransaction(hash, { attempts: 60 })
    if (status === 'FAILED' && tries) return buy(tries - 1) // someone else took that spot a second before
    expect(status).toBe('SUCCESS')
    // The network may show the order a moment later. Asking for the receipt never charges.
    let answer: Response
    await expect.poll(async () => (answer = await fetch(then.replaceAll('{address of your user}', owner))).status, { timeout: 60_000 }).toBe(200)
    return answer!.json()
  }
  const receipt = await buy()
  expect(receipt).toMatchObject({ ordered: true, owner, refund: owner, change: '5.32 USDC' })
  expect([await left(), await balance(owner)]).toEqual([10_0000000n, 85_3152000n])
  await expect(panel.getByTestId('left')).toHaveText('10,00 USDC')
  await expect(panel.getByRole('button', { name: 'Ver el pedido 1' })).toBeVisible() // nobody told the page (G19)

  await expect(buy()).rejects.toThrow('Error(Contract, #302)')
  expect(await balance(owner)).toBe(85_3152000n)
})
