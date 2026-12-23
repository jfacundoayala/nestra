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
async function wallet() {
  const key = Keypair.random()
  await server().fundAddress(key.publicKey(), net.friendbot)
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

test('A14: an agent finds the open spot, pays with x402 and is in the purchase', async ({ baseURL }) => {
  const [agent, slow] = await Promise.all([wallet(), wallet()])
  const { spots: [spot] } = await (await fetch(`${baseURL}/api/agents`)).json()
  expect(spot).toMatchObject({ piece: { widthMm: 460, heightMm: 304 }, youDeposit: '20.00 USDC', expectedCost: '14.68 USDC' })

  // Without paying there is a price and nothing else.
  const link = (who: Keypair) => spot.order.replace(/&refund=.*/, `&refund=${who.publicKey()}`)
  const price = await fetch(link(agent))
  expect(price.status).toBe(402)
  // It does not have to believe our server: the contract says where to pay.
  const order = { limit: 200_000_000n, owner: agent.publicKey(), purchase: spot.purchase, refund: agent.publicKey(), seat: 2, shared: 0 }
  const asked = nativeToScVal(order, { type: { limit: ['symbol', 'i128'], owner: ['symbol', 'address'], purchase: ['symbol', 'u32'], refund: ['symbol', 'address'], seat: ['symbol', 'u32'], shared: ['symbol', 'u32'] } })
  expect((await price.json()).accepts[0].payTo).toBe(await ask(net.gate, 'address_of', asked))

  const answer = await payingFetch(agent)(link(agent))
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
  expect((await payingFetch(agent)(link(agent))).status).toBe(200)
  expect(await balance(agent.publicKey())).toBe(35_3152000n)

  // Someone whose refund address cannot hold USDC is told before paying, not after.
  const { spots: [next] } = await (await fetch(`${baseURL}/api/agents`)).json()
  const stuck = await payingFetch(slow)(next.order.replace(/&refund=.*/, `&refund=${Keypair.random().publicKey()}`))
  expect([stuck.status, (await stuck.json()).error]).toEqual([400, expect.stringContaining('cannot receive USDC')])
  expect(await balance(slow.publicKey())).toBe(50_0000000n)

  // The one who comes late is not charged, and there is a new spot to see.
  expect((await payingFetch(slow)(link(slow))).status).toBe(410)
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
  const request = (await page.getByText('Usa como owner').textContent())!
  const owner = /owner (C[A-Z2-7]{55})/.exec(request)![1]!
  expect(request).toContain('/api/agents')

  const agent = await wallet()
  async function buy() {
    const { spots: [spot] } = await (await fetch(`${baseURL}/api/agents`)).json()
    const answer = await payingFetch(agent)(spot.order.replace(/&refund=.*/, `&refund=${agent.publicKey()}&owner=${owner}`))
    const receipt = await answer.json()
    expect(answer.status, JSON.stringify(receipt)).toBe(200)
    return { ...receipt, state: async () => (await ask(net.nestra, 'get', nativeToScVal(spot.purchase, { type: 'u32' }))).shared[0].seats[2].state } as { seeYourOrder: string; state: () => Promise<number> }
  }
  /** The made-up shop needs a moment to say it is ready. */
  async function open(on: Page, link: string) {
    await expect(async () => {
      await on.goto('/')
      await on.goto(link)
      await expect(on.getByText('Listo para retirar')).toBeVisible({ timeout: 5_000 })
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
