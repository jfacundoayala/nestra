import { GoogleGenAI, type GoogleGenAIOptions } from '@google/genai'
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Idea } from '../src/data/ideas'

/** What Inspire shares: the key, the limits and the seal. The key lives only in this server. */

export const hasKey = () => !!process.env.GEMINI_API_KEY
/** Google charges for every picture, so they are off unless somebody turns them on. The ideas fit in its free use. */
export const hasPictures = () => hasKey() && process.env.INSPIRE_PICTURES === 'on'
export const gemini = (options: GoogleGenAIOptions = {}) => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, ...options })

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

/** Each server counts its own uses, in memory. That is why the key also needs a spending cap at Google. */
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

/** Proves that an idea came out of this server, so nobody can ask for a picture of anything else (rule I4). */
export const seal = (material: string, title: string, how: string) =>
  createHmac('sha256', process.env.GEMINI_API_KEY || 'no key').update(JSON.stringify([material, title, how])).digest('base64url')

export const sealed = (material: string, idea: Idea): Idea => ({ ...idea, seal: seal(material, idea.title[1], idea.how[1]) })

export function isSealed(material: string, title: string, how: string, given: string): boolean {
  const [right, got] = [Buffer.from(seal(material, title, how)), Buffer.from(given)]
  return right.length === got.length && timingSafeEqual(right, got)
}
