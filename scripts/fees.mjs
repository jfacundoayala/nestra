// What Stellar charged for the operations in docs/transactions.md. Anyone can repeat it: node scripts/fees.mjs
import { readFileSync } from 'node:fs'

const text = readFileSync(new URL('../docs/transactions.md', import.meta.url), 'utf8')

async function charged(hash) {
  const answer = await fetch(`https://horizon-testnet.stellar.org/transactions/${hash}`)
  if (!answer.ok) throw new Error(`${hash}: Stellar answered ${answer.status}. The test network may have been reset`)
  return Number((await answer.json()).fee_charged) / 1e7
}

for (const section of text.split('\n## ').slice(1)) {
  const hashes = [...section.matchAll(/testnet\/tx\/([0-9a-f]{64})/g)].map(([, hash]) => hash)
  if (!hashes.length) continue
  const fees = await Promise.all(hashes.map(charged))
  console.log(`${section.split('\n')[0]}: ${fees.length} operations, ${fees.reduce((a, b) => a + b, 0).toFixed(3)} XLM`)
  fees.forEach((xlm, i) => console.log(`  ${hashes[i].slice(0, 8)}…  ${xlm.toFixed(4)}`))
}
