import { pack, type Piece, type Placed, type Size } from '../layout/pack'

/** Sample ideas, several by Lucía Paz. They are also the fallback for when the AI does not answer. */
type Both = [string, string]
export interface Idea {
  title: Both
  how: Both
  /** The parts to cut, from the biggest version to the smallest. Empty: it uses the material whole. */
  versions: Piece[][]
  /** The AI thought of it, not us. */
  ai?: boolean
  /** Our server's proof that the idea is its own. Needed to ask for the picture. */
  seal?: string
}

export const IDEAS: Idea[] = [
  {
    title: ['Base para maqueta', 'Base for a model'], how: ['Una hoja A3, A4 o A5 para apoyar tu maqueta.', 'An A3, A4 or A5 base for your model.'],
    versions: [[{ w: 420, h: 297, count: 1 }], [{ w: 297, h: 210, count: 1 }], [{ w: 210, h: 148, count: 1 }]],
  },
  {
    title: ['Juego de posavasos', 'Set of coasters'], how: ['Lija los bordes y protege la superficie.', 'Sand the edges and seal the surface.'],
    versions: [6, 4, 2].map((count) => [{ w: 90, h: 90, count }]),
  },
  {
    title: ['Carteles para tu puesto', 'Signs for your stall'], how: ['Pinta precios o tu marca. Usa pinturas aptas para la superficie.', 'Paint prices or your brand. Use paint that suits the surface.'],
    versions: [[{ w: 200, h: 140, count: 3 }], [{ w: 150, h: 100, count: 3 }], [{ w: 120, h: 80, count: 2 }]],
  },
  {
    title: ['Dos paneles decorativos', 'Two decorative panels'], how: ['Cuélgalos juntos, con el mismo dibujo partido en dos.', 'Hang them together, with one drawing split in two.'],
    versions: [[{ w: 300, h: 200, count: 2 }], [{ w: 180, h: 130, count: 2 }], [{ w: 120, h: 90, count: 2 }]],
  },
  { versions: [], title: ['Cuadro en relieve', 'Relief art'], how: ['Superpone recortes de papel con adhesivo compatible.', 'Layer paper scraps with suitable glue.'] },
  { versions: [], title: ['Cartel pintado', 'Painted sign'], how: ['Usa pinturas aptas para la superficie.', 'Use paint that suits the surface.'] },
  { versions: [], title: ['Panel de fotos', 'Photo display'], how: ['Sujeta fotos con cinta removible.', 'Hold photos with removable tape.'] },
]

/** What the AI answers, or what our server passes on. Anything with another shape is left out. */
export function readIdeas(answer: unknown): Idea[] {
  const list = Array.isArray(answer) ? answer : (answer as { ideas?: unknown } | null)?.ideas
  if (!Array.isArray(list)) return []
  const short = (value: unknown, most: number): value is string => typeof value === 'string' && value.trim() !== '' && value.length <= most
  return list.flatMap((one): Idea[] => {
    if (one?.ai) return [one as Idea] // already read by our server
    const { titleEs, titleEn, howEs, howEn, pieces } = one ?? {}
    if (!short(titleEs, 60) || !short(titleEn, 60) || !short(howEs, 200) || !short(howEn, 200)) return []
    if (!Array.isArray(pieces) || pieces.length > 6) return []
    const parts = pieces.map((p) => ({ w: p?.w, h: p?.h, count: p?.count }))
    return [{ ai: true, title: [titleEs, titleEn], how: [howEs, howEn], versions: parts.length ? [parts] : [] }]
  })
}

export interface Proposal { idea: Idea; pieces: Piece[]; placed: Placed[] }

/** Three ideas for this material, starting with `first`. One that needs cuts only appears if its parts really fit (rule I1). */
export function propose(sheet: Size, noCuts: boolean, first: Idea[] = []): Proposal[] {
  const found: Proposal[] = []
  for (const idea of [...first, ...IDEAS]) {
    if (!idea.versions.length) {
      found.push({ idea, pieces: [], placed: [] })
    } else if (!noCuts) {
      for (const pieces of idea.versions) {
        const placed = pack(pieces, true, sheet)
        if (placed) { found.push({ idea, pieces, placed }); break }
      }
    }
  }
  return found.slice(0, 3)
}
