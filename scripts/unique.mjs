// Searches the public list of entries of Stellar Hacks: Full Orbit for subjects
// close to NESTRA: material that is cut and people who buy together.
// Nothing to install, no key, and it changes nothing.
//
//   node scripts/unique.mjs
//
// It reads names and descriptions, so an unusual wording can escape it.
// Exit code 2 means that the list did not answer.

const LIST = 'https://stellarlight.xyz/api/hackathons/stellar-hacks-full-orbit'
const PAGE = 'https://stellarlight.xyz/hackathons/stellar-hacks-full-orbit'

/** Material that is sold whole and cut into pieces, in the languages we could search. */
const MATERIAL = /\b(sheets?|plywood|mdf|acrylic|melamine|planks?|slabs?|off-?cuts?|cut to size|cutting plan|madera|retazos?|chapa|kayu|papan)\b/i
/** People who buy goods together. */
const TOGETHER = /group[- ]?(buy|order|purchas)|bulk (buy|order|discount|purchas)|wholesale|supplier minimum|buy together|minimum order|compra (grupal|conjunta)/i

async function entries(left = 3) {
  try {
    const answer = await fetch(LIST, { signal: AbortSignal.timeout(20_000) })
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    const { submissions } = await answer.json()
    if (!Array.isArray(submissions) || !submissions.length) throw new Error('the list came back empty')
    // The list can bring the same entry more than once.
    return [...new Map(submissions.map((entry) => [entry.id ?? entry.url ?? entry.name, entry])).values()]
  } catch (error) {
    if (left <= 1) throw error
    await new Promise((resolve) => setTimeout(resolve, 2_000))
    return entries(left - 1)
  }
}

try {
  const all = (await entries()).filter(({ name }) => !/^nestra\b/i.test(name ?? ''))
  const matches = (words) => all.filter(({ name, description }) => words.test(`${name} ${description}`))
  const show = (title, found) => {
    console.log(`\n${title}: ${found.length}`)
    for (const { name, description } of found) console.log(`  ${name}. ${(description ?? '').replace(/\s+/g, ' ').slice(0, 150)}`)
  }
  console.log(`${all.length} other entries read from ${PAGE}`)
  show('They mention material that is sold whole and cut', matches(MATERIAL))
  show('They mention buying goods together', matches(TOGETHER))
  const both = matches(MATERIAL).filter((entry) => TOGETHER.test(`${entry.name} ${entry.description}`))
  show('They mention both, as NESTRA does', both)
} catch (error) {
  console.error(`The public list did not answer (${error.message}). Try again in a minute.`)
  process.exitCode = 2
}
