/**
 * How many times each person, and everybody together, may use something in a period.
 * Each server counts its own uses, in memory: it stops an insistent program, not an attack.
 * That is why the key of the AI also needs a spending cap at its provider.
 */
export function limit(perPerson: number, inTotal: number, period: number) {
  let current = 0
  let everyone = 0
  let uses = new Map<string, number>()
  return (request: Request): boolean => {
    const now = Math.floor(Date.now() / period)
    if (now !== current) { current = now; everyone = 0; uses = new Map() }
    const who = request.headers.get('x-real-ip') ?? 'local'
    const mine = uses.get(who) ?? 0
    if (mine >= perPerson || everyone >= inTotal) return false
    uses.set(who, mine + 1)
    everyone++
    return true
  }
}
