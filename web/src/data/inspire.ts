import type { Size } from '../layout/pack'
import { propose, readIdeas, type Idea, type Proposal } from './ideas'

/** Where the picture of an idea is. Only the ideas of the AI have one. */
export const pictureOf = (material: string, { title, how, seal }: Idea) =>
  seal && `/api/picture?${new URLSearchParams({ material, title: title[1], how: how[1], seal })}`

/** Asks the AI and checks what it says. Without an answer, the written ideas (rules I1 and I3). */
export async function askIdeas(material: string, size: Size, noCuts: boolean): Promise<Proposal[]> {
  try {
    const answer = await fetch('/api/inspire', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // Material and size, and nothing about the person (rule I4).
      body: JSON.stringify({ material, w: size.w, h: size.h, noCuts }),
      signal: AbortSignal.timeout(30_000),
    })
    if (!answer.ok) throw new Error(`inspire: ${answer.status}`)
    return propose(size, noCuts, readIdeas(await answer.json()))
  } catch (error) {
    console.warn(error)
    return propose(size, noCuts)
  }
}
