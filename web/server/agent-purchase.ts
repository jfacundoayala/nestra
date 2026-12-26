import { getCache } from '@vercel/functions'
import { EMILY, EMILY_DEPOSIT } from '../src/purchase/demo'
import { net, send } from '../src/stellar/client'
import { pay, unitsSold } from '../src/stellar/contract'
import { prepare } from '../src/stellar/visit'
import { campaignOf, inLine, kept, payer, secret } from './agent-server'
import { during, note } from './timing'

/** The one purchase with an open spot that agents see. It prepares another when that one is taken. */

/** Nobody should pay for a spot without time left to get in. */
const MARGIN_SECS = 120
/** The same questions `take` asks. Only our own shop: anyone can publish in the contract. */
export async function isFree(purchase: number) {
  const c = await campaignOf(purchase)
  if (!c || c.supplier !== net.demo || c.status[0] !== 'Open' || Number(c.deadline) < Date.now() / 1000 + MARGIN_SECS) return false
  return unitsSold(c) < c.stock && c.shared[0]?.seats.length === 3 && !c.shared[0].seats[EMILY]!.buyer
}

/**
 * The demo gives its visitor the deposit, and here the visitor is this server.
 * It never pays in and its key is lost with it, so the USDC goes back at once.
 * A failure is only logged: the purchase is ready all the same.
 */
const returnDeposit = () => send(payer, pay(payer.publicKey(), net.demo, EMILY_DEPOSIT)).catch(console.error)

/** The servers come and go. Each new one looks here before it prepares another purchase. */
const SHARED = `open-purchase-${net.nestra}`
async function find(): Promise<number> {
  const shared = await during('cache_read_ms', () => getCache().get(SHARED).catch(() => undefined)) as number | undefined
  const known = kept.open = shared ?? kept.open
  if (known !== undefined && (await during('is_free_ms', () => isFree(known)))) {
    note({ cache_hit: true })
    return known
  }
  const open = kept.open = await during('prepare_ms', () => prepare({ nestra: net.nestra, demo: net.demo, secret, links: {} }))
  await getCache().set(SHARED, open, { ttl: 20 * 86_400 }).catch(console.error)
  await returnDeposit()
  return open
}

/** Preparing one takes several transactions. Whoever asks meanwhile waits for the same one. Another server does not know of it. */
let finding: Promise<number> | undefined
export async function openPurchase(): Promise<number> {
  const known = kept.open
  if (known !== undefined && (await during('is_free_ms', () => isFree(known)))) {
    note({ cache_hit: true })
    return known
  }
  if (finding) note({ joined: true })
  return (finding ??= inLine(find).finally(() => { finding = undefined }))
}
