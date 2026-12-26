// What Stellar's test network charged for real transactions of our contracts, step by step. It only reads.
// node scripts/costs.mjs   (needs `npm ci` in web/)
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const { Address, rpc } = createRequire(new URL('../web/package.json', import.meta.url))('@stellar/stellar-sdk')
const net = JSON.parse(readFileSync(new URL('../deployments/testnet.json', import.meta.url), 'utf8'))
const server = new rpc.Server(net.rpc)
const names = new Map(['nestra', 'demo', 'gate', 'permit'].map((name) => [net[name], name]))
/** Up to this many of each step, the newest ones. */
const MOST = 20
/** The network keeps a week. Two days are enough. */
const LEDGERS = 34_000
const PAGE = 10_000

const { sequence } = await server.getLatestLedger()
const hashes = []
// From the newest stretch to the oldest one.
for (let end = sequence; end > sequence - LEDGERS; end -= PAGE) {
  const found = []
  let cursor
  for (let page = 0; page < 6; page++) {
    const filters = [{ type: 'contract', contractIds: [...names.keys()] }]
    const answer = await server.getEvents(cursor ? { filters, cursor, limit: PAGE } : { filters, startLedger: end - PAGE, endLedger: end, limit: PAGE })
    found.push(...answer.events.map(({ txHash }) => txHash))
    if (!answer.events.length || cursor === answer.cursor) break
    cursor = answer.cursor
  }
  hashes.push(...new Set(found.reverse()))
}

const steps = new Map()
let unread = 0
async function look(hash) {
  const tx = await server.getTransaction(hash)
  if (tx.status !== 'SUCCESS') return
  const sent = (tx.envelopeXdr.v1 ?? tx.envelopeXdr.feeBump?.tx.innerTx.v1).tx
  const call = sent.operations[0].body.invokeHostFunctionOp?.hostFunction.invokeContract
  const contract = call && names.get(Address.fromScAddress(call.contractAddress).toString())
  if (!contract) return
  const step = `${contract}.${new TextDecoder().decode(call.functionName.bytes)}`
  const list = steps.get(step) ?? steps.set(step, []).get(step)
  if (list.length >= MOST) return
  list.push({
    fee: Number(tx.resultXdr.feeCharged),
    rent: Number(tx.resultMetaXdr.v4.sorobanMeta.ext.v1.rentFeeCharged),
    cpu: sent.ext.sorobanData.resources.instructions,
  })
}
const unique = [...new Set(hashes)].slice(0, 1400)
for (let i = 0; i < unique.length; i += 20) await Promise.all(unique.slice(i, i + 20).map((hash) => look(hash).catch(() => { unread++ })))
if (unread) console.log(`${unread} transactions could not be read`)

const middle = (list) => { const s = [...list].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const of = (step, what) => middle((steps.get(step) ?? []).map((one) => one[what]))
console.log('step, how many, middle fee in XLM, part of it that is rent, instructions asked for')
for (const step of [...steps.keys()].sort()) console.log(`${step}, ${steps.get(step).length}, ${(of(step, 'fee') / 1e7).toFixed(4)}, ${((100 * of(step, 'rent')) / of(step, 'fee')).toFixed(1)}%, ${of(step, 'cpu')}`)

const sum = (...list) => list.reduce((total, step) => total + of(step, 'fee'), 0) / 1e7
/** The rent of the transaction whose fee is the middle one. With an even count, of the two in the middle. */
const rentOf = (step) => { const s = [...(steps.get(step) ?? [])].sort((a, b) => a.fee - b.fee); const m = s.length >> 1; return s.length % 2 ? s[m].rent : (s[m - 1].rent + s[m].rent) / 2 }
const rent = (...list) => list.reduce((total, step) => total + rentOf(step), 0) / 1e7
const stored = (part, total) => `${((100 * part) / total).toFixed(1)}% of it is storage`
const VISIT = ['demo.prepare', 'nestra.take', 'nestra.settle', 'nestra.claim', 'demo.ready', 'demo.finish', 'nestra.confirm']
const OPEN = ['nestra.create', 'nestra.set_workshop', 'nestra.open_shared']
const EACH = ['nestra.take', 'nestra.claim', 'nestra.confirm']
const CLOSE = ['nestra.settle', 'nestra.deliver']
const visit = sum(...VISIT)
const sheet = sum(...OPEN) + 3 * sum(...EACH) + sum(...CLOSE)
const each = sum(...EACH)
console.log(`\nA whole visit to the demo: ${visit.toFixed(4)} XLM, ${stored(rent(...VISIT), visit)}`)
console.log(`A shared sheet for three people, from opening it to the last pickup: ${sheet.toFixed(4)} XLM, ${stored(rent(...OPEN) + 3 * rent(...EACH) + rent(...CLOSE), sheet)}`)
console.log(`Each buyer in it: ${each.toFixed(4)} XLM, ${stored(rent(...EACH), each)}`)
