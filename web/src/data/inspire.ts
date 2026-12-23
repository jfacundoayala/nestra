import type { Size } from '../layout/pack'
import { readIdeas, type Idea } from './ideas'
import { answer, clean, notSafe, type Answer, type Wish } from './wish'

/** Where the AI's picture of an idea is. Only its own ideas have one, and only when it is turned on. */
export const pictureOf = (material: string, { title, how, seal }: Idea) =>
  seal && `/api/picture?${new URLSearchParams({ material, title: title[1], how: how[1], seal })}`

/** Asks the AI and checks what it says. Without an answer, the written ideas (rules I1 and I3). */
export async function askIdeas(material: string, size: Size, noCuts: boolean, wish: Wish): Promise<Answer> {
  const ours = answer(material, size, noCuts, wish)
  if (notSafe(ours.note)) return ours
  try {
    const question = clean(wish.question ?? '')
    const reply = await fetch('/api/inspire', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // The material, the size and what they want to make. Nothing about the person (rule I4).
      body: JSON.stringify({ material, w: size.w, h: size.h, noCuts, ...(wish.purpose && { purpose: wish.purpose }), ...(question && { question }) }),
      signal: AbortSignal.timeout(30_000),
    })
    if (!reply.ok) throw new Error(`inspire: ${reply.status}`)
    return answer(material, size, noCuts, wish, readIdeas(await reply.json()))
  } catch (error) {
    console.warn(error)
    return ours
  }
}
