import { isMaterial, nameForAi } from '../src/data/offers'
import { gemini, hasPictures, isSealed, json } from './gemini'
import { keep } from './keep'
import { limit } from './limit'

/** The picture of one idea, only when somebody asks to see it (rule I5). */
const MODEL = process.env.INSPIRE_PICTURE_MODEL || 'gemini-nano-banana-2.1'
const DAY = 86_400_000
const mayAsk = limit(5, 40, DAY)

export interface Picture { data: string; type: string }
interface Wanted { material: string; title: string; how: string }
type Draw = (wanted: Wanted) => Promise<Picture>

export async function draw({ material, title, how }: Wanted, ai = gemini()): Promise<Picture> {
  const answer = await ai.interactions.create({
    model: MODEL,
    store: false,
    input: `A realistic photo of a small handmade object, finished and in use on a plain table, in daylight. Object: ${title}. How it is made: ${how} Material: ${nameForAi(material)}; show its real color, thickness and edges. No people, no text, no logos.`,
    response_format: { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '4:3', image_size: '1K' },
  }, { timeout_ms: 50_000, retries: { strategy: 'none' } })
  const picture = answer.output_image
  if (!picture?.data) throw new Error(`no picture: ${answer.status}`)
  return { data: picture.data, type: picture.mime_type ?? 'image/jpeg' }
}

const known = keep<Picture>(50)

/**
 * GET /api/picture?material&title&how&seal. It is a GET so the hosting keeps the
 * picture and the next person sees it without paying again.
 */
export async function handle(request: Request, paint: Draw | undefined = hasPictures() ? draw : undefined): Promise<Response> {
  if (request.method !== 'GET') return json(405, { error: 'GET' }, { allow: 'GET' })
  const query = new URL(request.url).searchParams
  const [material, title, how, given] = ['material', 'title', 'how', 'seal'].map((name) => query.get(name) ?? '') as [string, string, string, string]
  if (!paint) return json(503, { error: 'Pictures are off on this server' })
  if (!isMaterial(material) || !isSealed(material, title, how, given)) return json(403, { error: 'Only for ideas from NESTRA Inspire' })
  const before = known.get(given)
  if (!before && !mayAsk(request)) return json(429, { error: 'No more pictures today' }, { 'retry-after': String(DAY / 1000) })
  let picture: Picture
  try {
    picture = await (before ?? known.make(given, () => paint({ material, title, how })))
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return json(502, { error: 'The AI did not answer' })
  }
  return new Response(Buffer.from(picture.data, 'base64'), {
    headers: { 'content-type': picture.type, 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=86400, s-maxage=2592000' },
  })
}
