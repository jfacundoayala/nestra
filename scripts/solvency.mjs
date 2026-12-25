// Does the contract on testnet hold what it owes? It reads every purchase and adds up what
// is still inside for each buyer, the fees nobody collected and what workshops are waiting for.
// Then it compares the sum with the contract's USDC balance. It only reads and needs no key.
//   cd web && npm ci && cd .. && node scripts/solvency.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { Account, Address, Contract, Keypair, nativeToScVal, rpc, scValToNative, TransactionBuilder, xdr } = createRequire(new URL('../web/package.json', import.meta.url))('@stellar/stellar-sdk')
const net = JSON.parse(readFileSync(new URL('../deployments/testnet.json', import.meta.url), 'utf8'))
const server = new rpc.Server(net.rpc)
const PAID = 2 // `OrderState::Paid`

async function ask(contract, method, ...args) {
  const call = new TransactionBuilder(new Account(Keypair.random().publicKey(), '0'), { fee: '100', networkPassphrase: net.passphrase })
    .addOperation(new Contract(contract).call(method, ...args)).setTimeout(60).build()
  const answer = await server.simulateTransaction(call)
  if (answer.error) throw new Error(answer.error)
  return scValToNative(answer.result.retval)
}

const record = (key) => xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({ contract: new Address(net.nestra).toScAddress(), key, durability: xdr.ContractDataDurability.persistent }))
const named = (name, value) => record(xdr.ScVal.scvVec([nativeToScVal(name, { type: 'symbol' }), value]))
/** The network answers up to 200 records at once. */
async function records(keys) {
  const found = []
  for (let from = 0; from < keys.length; from += 200) {
    const { entries } = await server.getLedgerEntries(...keys.slice(from, from + 200))
    found.push(...entries.map(({ val }) => scValToNative(val.contractData.val)))
  }
  return found
}

/** What a buyer pays for this amount: the fee is added and rounded up, as in the contract. */
const withFee = (amount, bps) => (amount * (10_000n + bps) + 9_999n) / 10_000n
const total = (list) => list.reduce((sum, one) => sum + one, 0n)

/** What each buyer of a purchase still has inside. The spots of a sheet split its price by weight, rounded down, and the last takes the rest. */
function inside({ status: [, price], orders, shared }, bps) {
  const whole = orders.map(({ qty, max_price, returned, state }) =>
    max_price * BigInt(qty) - returned - (state === PAID ? withFee(price, bps) * BigInt(qty) : 0n))
  const spots = shared.flatMap(({ seats }) => {
    const weight = total(seats.map(({ plan }) => BigInt(plan.weight)))
    return seats.map(({ plan, limit, returned, state }, index) => {
      if (state !== PAID) return limit - returned
      const part = (one) => (price * BigInt(one.plan.weight)) / weight
      const mine = index < seats.length - 1 ? part(seats[index]) : price - total(seats.slice(0, -1).map(part))
      return limit - returned - withFee(mine + plan.work, bps)
    })
  })
  return total([...whole, ...spots])
}

async function look() {
  const { val } = (await server.getLedgerEntries(record(xdr.ScVal.scvLedgerKeyContractInstance()))).entries[0]
  const settings = new Map(val.contractData.val.instance.storage.map(({ key, val }) => [scValToNative(key)[0], scValToNative(val)]))
  const count = settings.get('Next') ?? 0
  const bps = BigInt(settings.get('Config').buyer_fee_bps)
  const purchases = await records(Array.from({ length: count }, (_, id) => named('Campaign', nativeToScVal(id, { type: 'u32' }))))
  const workshops = [...new Set(purchases.flatMap(({ workshop }) => workshop ?? []))]
  const held = total(purchases.map((one) => inside(one, bps)))
  const fees = settings.get('Fees') ?? 0n
  const owed = total(await records(workshops.map((who) => named('Owed', new Address(who).toScVal()))))
  const balance = await ask(net.usdc, 'balance', new Address(net.nestra).toScVal())
  return { count, read: purchases.length, held, fees, owed, balance, spare: balance - held - fees - owed }
}

// Somebody can buy while it reads, and then the two halves are from different moments. A real difference stays.
let seen = await look()
for (let tries = 1; seen.spare !== 0n && tries < 4; tries++) seen = await look()

const usdc = (amount) => `${(Number(amount) / 1e7).toLocaleString('en', { minimumFractionDigits: 4, maximumFractionDigits: 7 })} test USDC`
console.log(`Purchases read: ${seen.read} of ${seen.count}, most of them our own tests
Still inside for buyers: ${usdc(seen.held)}
Fees not collected yet:  ${usdc(seen.fees)}
Waiting for workshops:   ${usdc(seen.owed)}
The contract holds:      ${usdc(seen.balance)}
Difference:              ${usdc(seen.spare)}`)
if (seen.read !== seen.count) { console.error('Some purchases could not be read, so this proves nothing.'); process.exitCode = 1 }
// Anyone can send USDC to a contract, so more than it owes is not a mistake. Less is.
if (seen.spare > 0n) console.log('It holds more than it owes. Anyone can send it USDC.')
if (seen.spare < 0n) { console.error('The contract holds less than it owes.'); process.exitCode = 1 }
