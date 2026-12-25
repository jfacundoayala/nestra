// Are our claims true right now? It asks the live Stellar testnet and the live site.
// It needs Node 22 or newer and nothing installed. It has no key, so it cannot sign, send or pay.
// Asking /api/agents may make the live site prepare a test purchase with its own test account.
//   node scripts/judge.mjs
// It ends with 0 if everything is ok, 1 if something FAILS and 2 if something could not be checked.
import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const here = (path) => new URL(`../${path}`, import.meta.url)
const net = JSON.parse(readFileSync(here('deployments/testnet.json'), 'utf8'))
const SITE = 'https://nestramarket.vercel.app'

// The finished order in the README. The addresses are in docs/transactions.md.
const ORDER = 496
const EMILY = 'CCVTQB3HJO4F2AGWDP4R6HWD4NWYW5FN6UZJSOG5I5PLHXS42JZM25AX'
const README = { deposit: '20.00', back: '5.32', paid: '14.68' }
/** The mailbox of the published x402 order in docs/transactions.md. */
const MAILBOX = 'CB7AWFOHUDH6M2GYQOG77YFRZSOBYN2D7SERDJNGACCDQCAF26LBUK46'

// ---------- The network ----------

/** Something could not be checked. That is different from a check that fails. */
class NotChecked extends Error {}

/** One question to a server, with 15 seconds to answer and a second try. */
async function reach(name, url, options, secondTry = false) {
  try {
    const answer = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) })
    if (answer.status === 429 || answer.status >= 500) throw new Error(`it answered ${answer.status}`)
    return { status: answer.status, headers: answer.headers, text: await answer.text() }
  } catch (error) {
    if (!secondTry) return reach(name, url, options, true)
    throw new NotChecked(`could not reach ${name} (${error.cause?.code ?? error.message})`)
  }
}

/** A page from a hotel network or a proxy is not an answer. */
function read(name, { text }) {
  try { return JSON.parse(text) } catch { throw new NotChecked(`could not reach ${name} (something else answered)`) }
}

async function rpc(method, params) {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: { ...params, xdrFormat: 'json' } })
  const { result, error } = read('the Stellar RPC', await reach('the Stellar RPC', net.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body }))
  if (!result) throw new NotChecked(`the Stellar RPC did not take the question (${error?.message})`)
  return result
}

// ---------- Contract calls as Stellar reads them (XDR), by hand so nothing has to be installed ----------

const int = (n) => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b }
const join = (...parts) => Buffer.concat(parts.map((part) => (typeof part === 'number' ? int(part) : part)))
const word = (s) => join(s.length, Buffer.from(s.padEnd(Math.ceil(s.length / 4) * 4, '\0')))
/** The 32 bytes inside a G… or C… address, which is base32 with a version before and a checksum after. */
const inside = (address) => {
  const bits = [...address].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('')
  return Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2))).subarray(1, 33)
}
const place = (address) => (address[0] === 'C' ? join(1, inside(address)) : join(0, 0, inside(address)))

// The number in front says the type of each value.
const bool = (yes) => join(0, yes ? 1 : 0)
const u32 = (n) => join(3, n)
const i128 = (n) => { const b = Buffer.alloc(16); b.writeBigUInt64BE(n, 8); return join(10, b) }
const symbol = (s) => join(15, word(s))
const list = (values) => join(16, 1, values.length, ...values)
/** A struct is a map with its fields in alphabetical order. */
const struct = (fields) => join(17, 1, Object.keys(fields).length, ...Object.keys(fields).sort().flatMap((key) => [symbol(key), fields[key]]))
const address = (who) => join(18, place(who))

const call = (contract, method, ...args) => ({ contract, method, args })
/** A transaction with this one call. Its account is all zeros and it has no signature, so nobody could send it. */
const unsigned = ({ contract, method, args }) => join(
  2, 0, Buffer.alloc(32), 100, Buffer.alloc(8), 0, 0, // kind, account, fee, sequence, no conditions, no memo
  1, 0, 24, 0, place(contract), word(method), args.length, ...args, 0, // one operation that calls a contract
  0, 0, // nothing else, no signatures
).toString('base64')

/** The names of the errors come from the source of the contract. */
const ERRORS = Object.fromEntries([...readFileSync(here('contracts/nestra/src/lib.rs'), 'utf8').matchAll(/^ {4}(\w+) = (1\d\d),/gm)].map(([, name, code]) => [code, name]))

/** Runs a call on the simulator of Stellar, with the code and the data that are on testnet. Nothing is saved. */
async function simulate(what, options = {}) {
  const { error, results } = await rpc('simulateTransaction', { transaction: unsigned(what), ...options })
  if (!error) return { value: results[0].returnValueJson }
  const [, kind, code] = /Error\((\w+), #?(\w+)\)/.exec(error) ?? []
  if (!kind) throw new Error(`the simulator gave an error we do not know: ${error.split('\n')[0]}`)
  return { refused: kind === 'Contract' ? ERRORS[code] ?? code : kind, shown: kind === 'Contract' ? `error ${code} ${ERRORS[code] ?? ''}`.trim() : `Error(${kind}, ${code})` }
}
const ask = async (...question) => {
  const { value, shown } = await simulate(call(...question))
  if (shown) throw new Error(`${question[1]} answered ${shown}`)
  return value
}
const field = (value, name) => value.map.find(({ key }) => key.symbol === name).val

// ---------- The checks ----------

const sections = []
const section = (title) => sections.push({ title, checks: [] })
/** Everything starts at once and is printed in order. `run` returns what to add to the line, or throws. */
const check = (claim, run) => {
  const result = run().then((more = '') => ({ mark: 'ok', line: `${claim}${more}` }), (error) => (
    error instanceof NotChecked ? { mark: '??', line: `${claim}: ${error.message}` } : { mark: 'FAIL', line: `${claim}: ${error.message}` }))
  sections.at(-1).checks.push(result)
}
const must = (yes, problem) => { if (!yes) throw new Error(problem) }
const link = (kind, id) => `\n        ${net.explorer}/${kind}/${id}`
const usdc = (amount) => (Number(amount) / 1e7).toFixed(2)

section('The six contracts on testnet run the code recorded in deployments/testnet.json')

async function codeOf(contract) {
  const key = join(6, place(contract), 20, 1).toString('base64') // the record that says which code a contract runs
  const { entries } = await rpc('getLedgerEntries', { keys: [key] })
  must(entries?.length, `${contract} is not on testnet. The test network may have been reset`)
  return entries[0].dataJson.contract_data.val.contract_instance.executable.wasm
}
const runs = (name, what, find) => check(`${name}, ${what}`, async () => {
  const contract = await find()
  const code = await codeOf(contract)
  must(code === net.wasm[name], `it runs ${code} and the recorded one is ${net.wasm[name]}`)
  return `: ${code.slice(0, 8)}…${link('contract', contract)}`
})
runs('nestra', 'which holds the money', async () => net.nestra)
runs('demo', 'which plays the other people', async () => net.demo)
runs('gate', 'for orders paid with x402', async () => net.gate)
runs('permit', 'the limit for an agent', async () => net.permit)
runs('mailbox', 'one for each order of an agent (this is a published one)', async () => {
  const makes = field(await ask(net.gate, 'get_setup'), 'mailbox').bytes
  must(makes === net.wasm.mailbox, `the gate now makes ${makes} and the recorded one is ${net.wasm.mailbox}`)
  return MAILBOX
})
runs('person', 'an automatic buyer (this is the first one the demo names)', async () => field(await ask(net.demo, 'get_stage'), 'cast').vec[0].address)

check('The demo has test USDC for the next visit', async () => {
  const has = BigInt(await ask(net.usdc, 'balance', address(net.demo)).then((value) => value.i128))
  // One visit takes 284.72 and the page buys more below 1,500. Both are in web/src/stellar/visit.ts.
  must(has >= 2_847_200_000n, `it has ${usdc(has)} and one visit takes 284.72`)
  return `: ${usdc(has)}${has < 15_000_000_000n ? ', and the next visit buys more' : ''}`
})

section(`The finished order in the README happened on testnet (order ${ORDER} of the contract)`)

/** A transaction of the order: it went through, and it is this call to this contract. */
async function happened(hash, what) {
  const answer = await reach('the Stellar history (Horizon)', `${net.history}/transactions/${hash}/operations`)
  must(answer.status === 200, `Stellar answered ${answer.status} for this transaction. The test network may have been reset`)
  const [operation, ...others] = read('the Stellar history (Horizon)', answer)._embedded.records
  must(operation.transaction_successful === true, 'this transaction did not go through')
  const expected = [address(what.contract), symbol(what.method), ...what.args].map((value) => value.toString('base64'))
  must(!others.length && operation.parameters?.map(({ value }) => value).join() === expected.join(), 'this transaction is a different call')
  return (operation.asset_balance_changes ?? []).filter((one) => one.asset_code === 'USDC' && one.asset_issuer === net.usdcIssuer)
}
const step = (hash, ...question) => {
  const what = call(...question)
  const moves = happened(hash, what)
  moves.catch(() => {}) // each check that waits for it reports the problem
  return { hash, what, moves }
}
const order = u32(ORDER)
const deposit = step('b04f4d8a5e03266743b22586269ec4779c3607eb1aee66651fd279d32791f2ed', net.nestra, 'take', order, u32(0), u32(2), address(EMILY), i128(200_000_000n))
const close = step('ff8cf1d488b94062d847e31b523f622fbeed15de0fe009513201da5e899ae2c6', net.nestra, 'settle', order)
const refund = step('ba01e527bb55b03ec52b644023c1e15a7ca4b898d7c78a78f517a94ad08fe26c', net.nestra, 'claim', order, address(EMILY))
const ready = step('1210d8a9654f432db5bbc48e54ade7722c80db62541ad61094fd54efeb602820', net.demo, 'ready', order)
const pickup = step('2fc084665281401210f15703b0b29978649d3fc827a14edf90a038f061ceeffc', net.nestra, 'confirm', order, address(EMILY))

/** How much USDC went from one address to another in a step, in units of 0.0000001. */
const moved = async ({ moves }, from, to) => (await moves)
  .filter((one) => one.type === 'transfer' && one.from === from && (!to || one.to === to))
  .reduce((sum, { amount }) => sum + BigInt(amount.replace('.', '')), 0n)

const inOrder = (claim, one) => check(claim, async () => { await one.moves; return link('tx', one.hash) })
inOrder('Emily made her deposit', deposit)
inOrder('The order closed', close)
inOrder('Emily got money back', refund)
inOrder('The shop said it was ready, through our demo contract', ready)
inOrder('Emily confirmed the pickup', pickup)
check(`${README.deposit} went in, ${README.back} came back, so Emily paid ${README.paid}`, async () => {
  const [put, back] = await Promise.all([moved(deposit, EMILY, net.nestra), moved(refund, net.nestra, EMILY)])
  const seen = [put, back, put - back].map(usdc)
  must(seen.join() === Object.values(README).join(), `Stellar says ${seen[0]} in, ${seen[1]} back and ${seen[2]} paid`)
})
check('The pickup paid the shop and the workshop, and never more than Emily paid', async () => {
  const [put, back, shop, out] = await Promise.all([moved(deposit, EMILY, net.nestra), moved(refund, net.nestra, EMILY), moved(pickup, net.nestra, net.demo), moved(pickup, net.nestra)])
  const [workshop, stayed] = [out - shop, put - back - out]
  must(shop > 0n && workshop > 0n && stayed >= 0n, `shop ${usdc(shop)}, workshop ${usdc(workshop)}, left ${usdc(stayed)}`)
  return `: ${usdc(shop)} to the shop, ${usdc(workshop)} to the workshop, ${usdc(stayed)} stayed in the contract`
})

section(`Try to break it. These calls go to the deployed contract and it must say no
   The simulator of Stellar runs them as if the signatures were there, so a no comes from the rule.
   Only the last one runs without them`)

/** The contract must refuse `what` for this reason, and `proof` shows that the call itself is well made. */
const refuses = (claim, what, reason, proof, options) => check(claim, async () => {
  const because = await proof()
  const { refused, shown } = await simulate(await what(), options)
  must(refused, 'the contract ACCEPTED it')
  must(refused === reason, `refused with ${shown} and we expected ${reason}`)
  return `: refused, ${shown}. ${because}`
})
const accepts = async (what, because) => {
  const { refused, shown } = await simulate(what)
  // Anybody can take the open spot while this runs.
  if (['SeatTaken', 'Full', 'Closed'].includes(refused)) throw new NotChecked('could not be checked because someone just took the open spot. Run it again')
  must(!refused, `the valid call was refused too, with ${shown}, so this proves nothing`)
  return because
}

/** Two pieces of 460 x 304 mm on the sheet of the demo, 1200 x 800 mm with 10 mm between pieces. The second starts at x. */
const plan = (x) => {
  const piece = struct({ w: u32(460), h: u32(304) })
  const at = (left) => struct({ x: u32(left), y: u32(10), rotated: bool(false) })
  return call(net.nestra, 'check_layout', u32(1200), u32(800), u32(10), list([piece, piece]), list([at(10), at(x)]))
}
const apart = () => accepts(plan(480), 'With the second piece moved to a free place it says yes')
refuses('Two pieces that overlap', () => plan(300), 'Overlap', apart)
refuses('A piece that sticks out of the sheet', () => plan(900), 'OutOfSheet', apart)

const once = (one) => async () => { await one.moves; return `The same call worked once, in ${one.hash.slice(0, 8)}…` }
refuses('Deposit in the finished order', () => deposit.what, 'Closed', once(deposit))
refuses('Close it a second time', () => close.what, 'Closed', once(close))
refuses('Take the same money back twice', () => refund.what, 'NothingToClaim', once(refund))
refuses('Confirm the pickup again and pay the shop twice', () => pickup.what, 'WrongState', once(pickup))

/** The open spot that the site offers to agents. */
const spot = reach('the live site', `${SITE}/api/agents`).then((answer) => {
  must(answer.status === 200, `/api/agents answered ${answer.status}`)
  return read('the live site', answer).spots[0]
})
spot.catch(() => {}) // each check that waits for it reports the problem
// The buyer is the account that issues the test USDC, because it never runs out. It signs nothing.
const take = async (seat, amount) => call(net.nestra, 'take', u32((await spot).purchase), u32(0), u32(seat), address(net.usdcIssuer), i128(amount))
const free = async () => accepts(await take(2, 200_000_000n), 'With 20.00 for the free spot it says yes')
refuses('Take a spot that somebody has', () => take(0, 200_000_000n), 'SeatTaken', free)
refuses('Take the free spot for 1.00', () => take(2, 10_000_000n), 'LimitTooLow', free)
refuses('Close an open order before its date', async () => call(net.nestra, 'settle', u32((await spot).purchase)), 'TooEarly', async () => {
  await free() // with all its spots taken it could close early
  await close.moves
  return `A full order accepted the same call, in ${close.hash.slice(0, 8)}…`
})
refuses('Take the free spot with the money of somebody who did not sign', () => take(2, 200_000_000n), 'Auth',
  async () => accepts(await take(2, 200_000_000n), 'With the signature taken as given it says yes'), { authMode: 'enforce' })

section('The live site and its door for agents')

check(`${SITE} answers`, async () => {
  const { status, text } = await reach('the live site', SITE)
  must(status === 200 && /<title>[^<]*NESTRA/.test(text), `it answered ${status} without our page`)
})
check('An agent that asks for the open spot without paying gets a 402', async () => {
  const { purchase } = await spot
  // The same link as "See the real 402" on the page, with our demo contract as the buyer.
  const { status, headers } = await reach('the live site', `${SITE}/api/agents/order?purchase=${purchase}&refund=${net.demo}&owner=${net.demo}`)
  if (status === 410) throw new NotChecked('could not be checked because someone just took the open spot. Run it again')
  must(status === 402, `it answered ${status}`)
  const [{ amount, asset, network, payTo }] = JSON.parse(Buffer.from(headers.get('payment-required') ?? '', 'base64').toString() || '{"accepts":[{}]}').accepts
  must(amount === '200000000' && asset === net.usdc && network === 'stellar:testnet', `it asks for ${amount} of ${asset} on ${network}`)
  const mailbox = (await ask(net.gate, 'address_of', struct({ purchase: u32(purchase), shared: u32(0), seat: u32(2), limit: i128(BigInt(amount)), owner: address(net.demo), refund: address(net.demo) }))).address
  must(payTo === mailbox, `it asks to pay ${payTo} and the gate contract says ${mailbox}`)
  return `. Price: ${usdc(amount)} test USDC\n        Pay to ${payTo}, the address that the gate contract gives for that order`
})

section('The contract holds what it owes (scripts/solvency.mjs)')

if (existsSync(here('web/node_modules/@stellar/stellar-sdk'))) check('It adds up every purchase and compares it with the balance', () => new Promise((done, fail) => {
  execFile(process.execPath, [fileURLToPath(here('scripts/solvency.mjs'))], { timeout: 45_000 }, (error, out) => {
    const lines = out.trim().split('\n').map((line) => line.trim().replace(/ {2,}/g, ' '))
    // It prints the difference only when it could read the network.
    if (!lines.some((line) => line.startsWith('Difference'))) fail(new NotChecked('could not reach the Stellar RPC or finish in 45 seconds'))
    else if (error) fail(new Error(`${lines.join('. ')}. Run it alone to see more`))
    else done(lines.map((line) => `\n        ${line}`).join(''))
  })
}))
else sections.at(-1).checks.push({ mark: 'skip', line: 'It needs one install. To include it, run npm ci in web first' })

// ---------- The answer ----------

console.log('NESTRA on Stellar testnet. This only reads. It signs nothing, sends nothing and pays nothing.')
const count = { ok: 0, FAIL: 0, '??': 0, skip: 0 }
for (const [index, { title, checks }] of sections.entries()) {
  console.log(`\n${index + 1}. ${title}`)
  for (const result of checks) {
    const { mark, line } = await result
    count[mark]++
    console.log(`  ${mark.padEnd(4)}  ${line}`)
  }
}
console.log(`\n${count.ok} ok, ${count.FAIL} FAIL, ${count['??']} could not be checked, ${count.skip} skipped. It took ${Math.round(performance.now() / 1000)} seconds.`)
process.exitCode = count.FAIL ? 1 : count['??'] ? 2 : 0
