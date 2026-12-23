import { propose, readIdeas, type Idea } from '../src/data/ideas'
import { MATERIALS } from '../src/data/offers'
import { GAP } from '../src/layout/pack'
import { gemini, hasKey, hasPictures, json, limit, sealed } from './gemini'

/**
 * NESTRA Inspire: the AI proposes and our code checks that every part fits.
 * The key lives only in this server (GEMINI_API_KEY). Without it, or when the
 * AI does not answer, the web shows the written ideas (rule I3).
 */
const MODEL = process.env.INSPIRE_MODEL || 'gemini-4-hydrogen'

export interface Question { material: string; w: number; h: number; noCuts: boolean }
type Ask = (question: Question) => Promise<unknown>

const text = { type: 'string' } as const
const whole = { type: 'integer' } as const
const SCHEMA = {
  type: 'object',
  properties: {
    ideas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          titleEs: text, titleEn: text, howEs: text, howEn: text,
          pieces: { type: 'array', items: { type: 'object', properties: { w: whole, h: whole, count: whole }, required: ['w', 'h', 'count'], additionalProperties: false } },
        },
        required: ['titleEs', 'titleEn', 'howEs', 'howEn', 'pieces'],
        additionalProperties: false,
      },
    },
  },
  required: ['ideas'],
  additionalProperties: false,
}

const SYSTEM = `You suggest things to make from one flat piece of material, for makers, students and small workshops. The goal is to use what they already have and waste little.
Give 5 different ideas, the most useful first. For each one:
- titleEs and titleEn: up to 40 characters.
- howEs and howEn: one plain sentence, up to 120 characters, saying how to make it with common hand tools. Spanish uses "tú".
- pieces: the flat rectangles to cut, in whole millimetres, up to 6 kinds and 10 copies of each. All of them must fit together in the piece, leaving ${GAP} mm at every edge and between parts. Use most of the area.
Only things that are safe to make at home. Nothing that touches food, holds a person's weight, is for babies, or needs heat on the material. No brand names.`

export async function askGemini({ material, w, h, noCuts }: Question, ai = gemini()): Promise<unknown> {
  const name = MATERIALS.find((m) => m.id === material)!.name[1]
  const answer = await ai.interactions.create({
    model: MODEL,
    store: false,
    system_instruction: SYSTEM,
    input: `Material: ${name}. Piece: ${w} × ${h} mm.${noCuts ? ' They cannot cut it: use it whole and leave "pieces" empty.' : ''}`,
    generation_config: { thinking_level: 'low', max_output_tokens: 8000 },
    response_format: { type: 'text', mime_type: 'application/json', schema: SCHEMA },
  }, { timeout_ms: 25_000, retries: { strategy: 'none' } })
  if (answer.status !== 'completed') throw new Error(`the AI stopped: ${answer.status}`)
  return JSON.parse(answer.output_text ?? '')
}

function readQuestion(body: string): Question | undefined {
  try {
    const { material, w, h, noCuts } = JSON.parse(body)
    const size = (n: unknown) => Number.isInteger(n) && (n as number) >= 20 && (n as number) <= 5000
    // Only our own list: no free text reaches the AI (rule I4).
    if (MATERIALS.some((m) => m.id === material) && size(w) && size(h) && typeof noCuts === 'boolean') return { material, w, h, noCuts }
  } catch { /* not ours */ }
}

const mayAsk = limit(10, 200, 3_600_000)

/** The same question gets the same ideas, without paying for them again. */
const known = new Map<string, Idea[]>()

/** POST /api/inspire */
export async function handle(request: Request, ask: Ask | undefined = hasKey() ? askGemini : undefined): Promise<Response> {
  if (request.method !== 'POST' || !request.headers.get('content-type')?.startsWith('application/json')) return json(405, { error: 'POST with JSON' })
  const question = readQuestion((await request.text()).slice(0, 500))
  if (!question) return json(400, { error: 'material, w, h (20 to 5000 mm) and noCuts' })
  if (!ask) return json(503, { error: 'There is no AI key in this server' })
  const { material, w, h, noCuts } = question
  const key = [material, w, h, noCuts].join()
  const before = known.get(key)
  if (before) return json(200, before)
  if (!mayAsk(request)) return json(429, { error: 'Too many questions. Try again in an hour.' })
  try {
    const right = propose({ w, h }, noCuts, readIdeas(await ask(question))).flatMap(({ idea }) => (idea.ai ? [hasPictures() ? sealed(material, idea) : idea] : []))
    if (!right.length) return json(502, { error: 'No idea fits' })
    if (known.size > 500) known.clear()
    known.set(key, right)
    return json(200, right)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return json(502, { error: 'The AI did not answer' })
  }
}
