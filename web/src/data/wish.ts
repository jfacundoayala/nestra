import type { Size } from '../layout/pack'
import { fitIn, forMaterial, needs, suits, suitsAlike, turnOf, WRITTEN, type Idea, type Proposal, type Purpose } from './ideas'
import { toxicOf, type Toxic } from './laser'
import { isSoft } from './offers'

type Named = Exclude<Toxic, 'pvc'>
type Unsafe = 'weight' | 'food' | 'heat' | 'baby'
/** What the person wants to make. Both are optional. */
export interface Wish { purpose?: Purpose; question?: string }
/** Why they do not get what they asked for. */
export type Note =
  | { why: 'small'; idea: Idea; size: Size }
  | { why: 'material'; idea: Idea; materials: string[] }
  | { why: 'cuts'; idea: Idea }
  | { why: Unsafe | 'crack' | 'price' | 'tools' | 'unknown' }
  /** `of` is what they named or what they have, when it is not PVC, because each one is refused in its own words. */
  | { why: 'hot'; of?: Named }
  /** `also` is what is not safe about the thing itself. Both are said, so nobody makes it with a craft knife instead. */
  | { why: 'laser'; also?: Unsafe; of?: Named }
/** The first `best` proposals answer what they asked for. */
export interface Answer { proposals: Proposal[]; best: number; note?: Note }

export const LONGEST = 120
/** A question without what could say who the person is: e-mails, links and long numbers (rule I4). */
export const clean = (question: string) =>
  question.replace(/\S+@\S+|\b(?:https?:|www\.)\S+|\+?\d[\d\s().-]{5,}\d/gi, ' ').replace(/[^\p{L}\p{N}\s.,;:¿?¡!'%×/-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, LONGEST)

/** Without capitals or accents, so "carton" finds "Cartón". */
export const plain = (text: string) => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
/** Each word, and what it was before "-ito": "cajitas" is also "caja". */
const wordsOf = (text: string) => (plain(text).match(/[a-z0-9]+/g) ?? []).flatMap((word) => {
  const root = word.replace(/c?it[oa]s?$/, '')
  return root === word || root.length < 3 ? [word] : [word, root, `${root}a`, `${root}o`]
})
/** A word counts when it starts as one of the list, and the short ones only whole. "Plantas" is one word, not "planta" and "plant". */
const hits = (words: string[], list: string) => {
  const found = list.split(' ').filter((start) => words.some((word) => (start.length < 4 ? word === start || word === `${start}s` : word.startsWith(start))))
  return found.filter((start) => !found.some((longer) => longer !== start && longer.startsWith(start))).length
}
const has = (words: string[], list: string) => hits(words, list) > 0

const FOR: Record<Purpose, string> = {
  study: 'facultad facu escuela colegio universidad estudi clase tarea entrega college university school student homework',
  gift: 'regal cumple aniversario navidad mama papa novi amig abuel madre padre boda casamiento gift present birthday wedding christmas mother father mom dad friend',
  home: 'casa hogar cocina living dormitorio cuarto pared mesa home house kitchen room bedroom wall table',
  sell: 'vend negocio local tienda feria puesto cliente emprend marca sell shop store business stall market customer',
  play: 'jugar juego jugue nene nena nino nina hijo hija sobrin play game toy kid child',
}
/** What food is put on or cut with. */
const WARE = 'picar plato bandeja vaso cubierto cuchar tenedor cortante asad budin panera frutera tupper bowl chopping plate tray spoon fork bakeware'
/** What we do not propose, and why. */
const NOT_SAFE: [Unsafe, string][] = [
  ['baby', 'bebe bebit beba babero bib portabebe cuna sonajero chupete mordillo nacido corralito baby babies playpen crib rattle pacifier teether newborn toddler'],
  ['food', `${WARE} comida vianda almuerzo desayuno merienda galleta torta tarta pan pizza queso frut verdura especias especiero yerb golosin bombon chocolat alfajor caramelos food lunch breakfast dinner snack cookie sandwich sanguch medialuna empanada pochoclo popcorn sweets bread baking bake cake cupcake cheese meat fruit vegetable spice candy candies serving`],
  ['heat', 'lampara vela portavela velador fuego parrilla horno hornalla anafe estufa chimenea cenicero salpicad candelabr candeler sahum portasahum inciens portainciens posafuente apoyafuente apoyaolla olla sarten pava posapava apoyapava lamp candle fire oven stove cooktop grill ashtray incens burner trivet kettle'],
  ['weight', 'silla sillon banco banqueta mesa escalera peldano rampa repisa estante cama hamaca hammock columpio perchero mueble shelving chair stool bench table ladder stair ramp shelf shelves bed swing furniture'],
]
/** These go near food without touching it: a sign for the cake stall or a label for the cookie jar. Not when they come on something that holds it. */
const BESIDE = 'cartel letrero etiqueta llavero posavaso apoyavaso reloj cuadro mural guirnalda banderin sign label tag keyring keychain coaster clock painting garland bunting'
const HOLDERS = ['box', 'crate', 'organizer', 'planter', 'terrarium', 'display', 'show-base']
/** What sounds like food or like something for a baby and is not. */
const SOUNDS = /\b(bebe(r|deros?)|platead\w*|bowling|color chocolate|chocolate (brown|color)|pan de (oro|plata)|bordes?( \w+){0,3} cortantes?|baby (shower|blue|pink|photos?|pictures?)|(fotos?|photos?|pictures?) (del?|of)( \w+){0,2} (bebe|baby))\b/g
/** A child who still puts things in the mouth. */
const VERY_SMALL = /\b(1|2|one|two)[ -]years?[ -]olds?\b|\b\d+[ -]months?[ -]olds?\b|\b(hij|nen|nin|sobrin|niet|chic)\w+ (\w+ )?de ((1|2|un|dos) anos?|\d+ mes(es)?)\b/
/** Next to a flame nothing of ours is safe, not even what is on the list. */
const BY_THE_FIRE = /\b(atras|detras|cerca|al lado|arriba|encima|sobre|junto|behind|near|next|above|over|around)\b[a-z ]{0,14}\b(hornalla|anafe|horno|estufa|parrilla|fuego|chimenea|stove|oven|cooktop|grill|fire)|\b(atras|detras) de la cocina\b/
/** A hot pot on a coaster of ours is as hot as on anything else. */
const HOT_POT = /\b(ollas?|sarten(es)?|pavas?|trivets?|kettles?)\b/
/** Common glass can crack with a hot mug, so its coasters are for cold drinks. */
const HOT_DRINK = /\b(calient\w*|hot|cafe(cito)?s?|coffee|tea|mate|infusion\w*|tazas?|tacitas?|mugs?|cups?|(de|para|el) te)\b/
const COLD = /\b(fri[oa]s?|helad[oa]s?|cold|iced?)\b/
/** Our open box of glass is only for plants. */
const ANIMAL = /\b(pez|peces|tortug\w*|lagart\w*|iguanas?|serpientes?|viboras?|hamsters?|ranas?|aranas?|hormigas?|animal(es|s)?|mascotas?|fish|turtles?|tortoises?|lizards?|geckos?|snakes?|frogs?|spiders?|ants?|crabs?|pets?|reptil\w*)\b/
/** To sit, stand or climb on. "A frame to stand on my desk" is not one. */
const FOR_A_PERSON = /\b(sit|sitting|stand|standing|step|climb)( up)? on\b(?! (my|your|the|a|an|its|their|our|top)\b)|\b(sentar|subir)(se|me|nos|te)\b|\bparar(se|me|nos|te) (encima|arriba)\b|\b(pued[aeo]n?|podamos|poder) (sentar|parar|subir)\b|\bstepping stones?\b/
/** In English the thing comes last: "a key hook shelf" is a shelf and "a table clock" is a clock. In "a box under my bed" the bed is only where it goes. */
const IS_LAST = /((?:\b(?!(?:an?|the|my|and|or|under|over|above|near|by)\b)\w+ )+)(?:(?:chair|stool|bench|table|ladder|stair|ramp|shelf|shelve|bed|swing|lamp|candle)(?:e?s)?|furniture|candle holders?)\W*$/
/** PVC gives off toxic gases under a laser and when it is heated (rule I9), also when it is named while another material is chosen. */
const TOXIC: [Toxic, string][] = [
  ['pvc', 'pvc foamex sintra espumado foamed foamboard'],
  // "Cola vinílica" is white glue, so it is not one of these.
  ['coated', 'cuerina ecocuero leatherette lona vinilo vinyl tarp'],
  ['leather', 'cuero leather'],
]
/** As people write it, with the name of a well-known machine. */
const LASER = 'laser lazer lasser glowforge'
const HOT = 'calor calent calient soplete heat hot torch'
const PRICE = 'precio cuesta cuanto price cost'
/** How it is cut, glued or painted. The page answers with the tools of the material. */
const HOW = /\b(como|con que|puedo|se puede|how|can i|what)\b.*\b(cort(o|a|ar|arlo|arla)|peg(o|a|ar|arlo|arla)|pint(o|a|ar|arlo|arla)|lij(o|a|ar|arlo|arla)|cos(o|e|er|erlo|erla)|(agujere|perfor)\w+|herramientas?|cut|glue|paint|sand|sew|drill|tools?)\b/
const EASY = 'facil rapido simple sencill easy quick fast'
const WHOLE = /sin (hacer )?cort|no (puedo|quiero|se) cort|(no|without) cut/

/**
 * Ideas for this material, what was asked for first. One that needs cuts only
 * appears if its parts really fit (rule I1), and what cannot be made is said.
 */
export function answer(material: string, sheet: Size, noCuts: boolean, { purpose, question = '' }: Wish = {}, first: Idea[] = []): Answer {
  const said = named(plain(question))
  const words = wordsOf(said)
  // "Something for the table" is not a table, and neither is "something to protect the table" or "something next to the table".
  const thingsIn = (text: string) => wordsOf(text.replace(/\b((para|en|sobre|for|on|in|next to|beside|al lado del?|junto al?)\s+((proteger|cuidar|cubrir)\s+)?|to\s+(protect|cover)\s+)((el|la|los|las|mi|mis|un|una|the|my|a)\s+)?\w+/g, ' '))
  const things = thingsIn(said)
  const whole = noCuts || WHOLE.test(said)
  // "Phone stand" is closer to the stand for the phone than to any other stand, and a "laptop riser" to the one that holds a laptop.
  const near = ({ words: list, holds = '' }: (typeof WRITTEN)[number]) => { const n = hits(words, list); return n && n + (has(words, holds) ? 0.5 : 0) }
  const closest = (ideas: typeof WRITTEN) => {
    const most = Math.max(...ideas.map(near))
    return most ? ideas.filter((idea) => near(idea) === most) : []
  }
  // Tiles, glass and boards have different ideas. First, what this material can be.
  const alike = WRITTEN.filter((idea) => suitsAlike(idea, material))
  const keeps = alike.filter(({ holds = '' }) => has(words, holds) && !has(things, holds))
  const wanted = [closest(alike), keeps, closest(WRITTEN)].find((ideas) => ideas.length) ?? []
  // "A house for my cat" is not something for the house.
  const aHouse = /\b(una|a) (\w+ )?(casa|casita|house)\b/.test(said)
  const purposes = (Object.keys(FOR) as Purpose[]).filter((one) => one === purpose || (has(words, FOR[one]) && !(one === 'home' && aHouse)))
  // In "a box for letters", the box goes before the letters.
  const score = (idea: (typeof WRITTEN)[number]) => (wanted.includes(idea) ? (has(things, idea.words) ? 2.5 : 2) : 0) + (idea.purposes.some((one) => purposes.includes(one)) ? 1 : 0)
  const fitting = WRITTEN.filter((idea) => suits(idea, material))
    .map((idea) => ({ points: score(idea), found: fitIn(forMaterial(idea, material), sheet, whole) }))
    .filter((one): one is { points: number; found: Proposal } => !!one.found)
  const parts = ({ pieces }: Proposal) => pieces.reduce((sum, piece) => sum + piece.count, 0)
  const turn = turnOf(material)
  // Among what they did not ask for, first what the text of the material says it is good for.
  const place = ({ points, found }: { points: number; found: Proposal }) => (points ? 0 : turn({ slug: found.idea.slug! }))
  fitting.sort((a, b) => b.points - a.points || (has(words, EASY) ? parts(a.found) - parts(b.found) : 0) || place(a) - place(b))
  const ofAi = first.flatMap((idea) => fitIn(idea, sheet, whole) ?? [])
  const least = wanted.length ? 2 : purposes.length ? 1 : 0
  const best = least ? ofAi.length + fitting.filter((one) => one.points >= least).length : 3
  return { proposals: [...ofAi, ...fitting.map((one) => one.found)], best, note: ofAi.length ? undefined : noteFor() }

  function noteFor(): Note | undefined {
    const also = unsafe()
    // What they name comes before what they have.
    const toxic = [...TOXIC.filter(([, list]) => has(words, list)).map(([kind]) => kind), toxicOf(material)].filter((kind) => !!kind) as Toxic[]
    const itsKind = (kind: Toxic) => (kind === 'pvc' ? {} : { of: kind })
    // First of all: it is what harms whoever is about to cut.
    if (toxic[0] && has(words, LASER)) return { why: 'laser', also, ...itsKind(toxic[0]) }
    if (also) return { why: also }
    // Leather only shrinks with heat.
    const melts = toxic.find((kind) => kind !== 'leather')
    if (melts && has(words, HOT)) return { why: 'hot', ...itsKind(melts) }
    const glassy = (slug: string) => wanted.some((idea) => idea.slug === slug && suits(idea, material))
    if (glassy('glass-coasters') && HOT_DRINK.test(said) && !COLD.test(said)) return { why: 'crack' }
    if (glassy('terrarium') && ANIMAL.test(said)) return { why: 'unknown' }
    if (!fitting.length && !wanted.length) return whyNot(leastOf(material))
    if (wanted.length) return best ? undefined : whyNot(wanted.find((idea) => suits(idea, material)) ?? wanted[0]!)
    if (has(words, PRICE)) return { why: 'price' }
    if (HOW.test(said) && !whole) return { why: 'tools' }
    if (purposes.length) return best ? undefined : whyNot(WRITTEN.find((idea) => score(idea) && suits(idea, material)) ?? WRITTEN.find((idea) => score(idea))!)
    if (words.some((word) => word.length > 3 && !COMMON.test(word)) && !has(words, EASY) && !whole) return { why: 'unknown' }
  }

  /** Food and babies are refused whatever it is called: a box for cookies is one of our boxes and is not safe for them. */
  function unsafe(): Unsafe | undefined {
    const [risky, risks] = [wordsOf(said.replace(SOUNDS, ' ')), thingsIn(said.replace(SOUNDS, ' '))]
    // The bag or the cushion of a fabric does not make a shelf for them safe in wood.
    const oursIn = (list: string[]) => WRITTEN.filter((idea) => (isSoft(material) || !idea.only.every(isSoft)) && has(list, idea.words))
    const ours = oursIn(things)
    // "A table with a box" is a table, and "a shelf of soaps" a shelf. "A box for the table" is a box.
    const head = said.replace(SOUNDS, ' ').replace(/\b(con|with|de|del|of)\b.*/, ' ')
    const itself = (list: string) => has(thingsIn(head), list) && (!oursIn(thingsIn(head)).length || oursIn(wordsOf(IS_LAST.exec(head)?.[1] ?? '')).length > 0)
    const beside = has(risks, BESIDE) && !has(risks, WARE) && !ours.some(({ slug }) => HOLDERS.includes(slug))
    const is: Record<Unsafe, (list: string) => boolean> = {
      baby: (list) => has(risky, list) || VERY_SMALL.test(said),
      food: (list) => has(risky, list) && !beside,
      // A lamp warms the plants and the glass around them, so a terrarium with one is not only a terrarium.
      heat: (list) => (!ours.some(({ slug }) => slug !== 'terrarium') && has(risky, list)) || itself(list) || BY_THE_FIRE.test(said) || HOT_POT.test(said),
      // Coats weigh more than keys, also on a rack for both.
      weight: (list) => (!ours.length && has(risks, list)) || itself(list) || has(risks, 'perchero') || FOR_A_PERSON.test(said),
    }
    return NOT_SAFE.find(([why, list]) => is[why](list))?.[0]
  }

  function whyNot(written: (typeof WRITTEN)[number]): Note {
    const idea = forMaterial(written, material)
    if (!suits(written, material)) return { why: 'material', idea, materials: written.only }
    return whole && (idea.versions.length || idea.cuts) ? { why: 'cuts', idea } : { why: 'small', idea, size: needs(idea)! }
  }
}
/** The names of two or three words, in one that the lists know. */
const named = (question: string) => question
  // "Una luz para el escritorio" is a lamp. "Que pase la luz" is not.
  .replace(/\b(una|mi) (luz|lucecita) (para|de)\b/g, 'una lampara $3').replace(/\b(an?|my) (\w+ )?(night ?)?light (for|on|next)\b/g, 'a lamp $4')
  // "Can I paint it?" asks how it is worked, and "paint" alone is a picture.
  .replace(/\b(how|can i)\b( \w+){0,2} paint (it|this)\b|\b(como|con que|puedo|se puede)\b( (lo|la|se|puedo|puede))* pint(o|a|ar|arlo|arla)\b(?! \w)/g, 'how tools')
  // Paints to keep are not a painting, and what divides a room is not something for the room.
  .replace(/\b(mis|las) pinturas\b/g, 'mis tubos').replace(/\bmy paints\b/g, 'my tubes').replace(/\b(room|space) (divider|separator)s?\b/g, 'divider')
  // A house for a pet is not one for a scale model.
  .replace(/\b(casas?|casitas?) (para|de|del) ((el|la|los|las|mi|mis) )?((perr|gat|pajar|conej)\w+|mascotas?|aves?)\b/g, 'cucha')
  // "Una tabla para cortar" is a cutting board, whatever it is made of. "Sin cortar" and "laser cutting" are not.
  .replace(/\btabl(a|ita)s?( \w+){0,4} (para|de) (cortar|pan)\b/g, 'tabla de picar')
  .replace(/\bcutting (board|block)s?\b|\bboards?( \w+){0,2} for cutting( on)?(?=\W*$)/g, 'chopping board')
  .replace(/\bfoam[ -]?boards?\b/g, 'foamboard')
  // What looks like leather and is plastic on a fabric.
  .replace(/\b(faux|fake|vegan|synthetic|artificial|imitation) leather\b|\bcuero (sintetico|ecologico|vegano|artificial)\b|\b(simil|eco) ?cuero\b/g, 'cuerina')
  // "Una tapa" alone is a lid. In Argentina a "notebook" is a laptop, and "a notebook cover" is for one of paper.
  .replace(/\b(tapa|funda|forro)s? (para|de) ((el|la|los|las|mi|mis|un|una) )?(cuaderno|libreta|agenda)s?\b|\b(notebook|journal|planner) covers?\b|\bcovers? for ((my|the|a) )?(notebook|journal|planner)s?\b/g, 'notebookcover')
  .replace(/\blaptop (cover|bag|pouch)(e?s)?\b/g, 'laptop sleeve')
  .replace(/\brollos? (para|de) ((los|las|mis) )?(herramientas?|pinceles|gubias)\b|\b(tool|brush) rolls?\b/g, 'toolroll')
  // A place mat goes under the food, and the other mats go on the floor.
  .replace(/\bplace ?mats?\b/g, 'plate').replace(/\b(yoga|bath|door|play|floor) ?mats?\b/g, 'alfombra')
  // It is not something for the wall.
  .replace(/\bwallets?\b/g, 'billetera')
  .replace(/\bta[ -]?te[ -]?ti\b|\btres en raya\b/g, 'tateti').replace(/\btic[ -]?tac[ -]?toe\b/g, 'tictactoe')
  // "Un tablero" and "un juego de mesa" are not tables. "A key ring" does not hang on the wall, and "un llavero de pared" does.
  .replace(/\btabler(o|ito)s?\b/g, 'tablon').replace(/\b(juegos?) de mesa\b/g, '$1').replace(/\bkey[ -](chain|ring)(s?)\b/g, 'key$1$2')
  .replace(/\bllave\b/g, 'llaves').replace(/\bllaveros? (de|para) (la )?pared\b|\bcolga\w+ (de|para) ((los|mis) )?llaveros\b|\bkey(chain|ring)? (holder|rack|hanger|hook)s?\b/g, 'portallave')
  .replace(/\b(subir|levantar|elevar|raise|lift) ((la|mi|my|the) )?(notebook|laptop|compu\w*|monitor|pantalla|screen)\b/g, 'elevador laptop')
  // What holds coats or bags is a coat rack, and ours is only for keys.
  .replace(/\b(coat|hat|bag|backpack|jacket|clothes)s? (rack|hook|hanger|stand|tree)s?\b|\bhooks? for ((my|the|a) )?(coat|hat|bag|backpack|jacket)s?\b|\b(gancho|colgador|percha)(es|s)? (para|de) (colgar )?((el|la|los|las|mi|mis) )?(ropa|(mochila|campera|abrigo|bolso|cartera|bolsa|saco)s?)\b/g, 'perchero')
  // "Something for my bookshelf" goes on it. "A bookshelf" is furniture, and so is "una biblioteca".
  .replace(/\b(for|on|in|to) ((my|the|a) )?book[ -]?(shelf|shelves|cases?)\b/g, '$1 $2library')
  .replace(/\bbook[ -]?(shelf|shelves|cases?)\b|(?<!\b(para|en|de) )\buna biblioteca\b|\b(hacer|armar) (la|mi) biblioteca\b/g, 'shelving')
  // What holds the soap, a plant pot or a ring does not touch food. "Posa vasos" are coasters.
  .replace(/\b(posa|apoya|porta) ?vasos?\b/g, 'posavasos').replace(/\b(ring|jewel\w*|trinket) (tray|dish)(es|s)?\b/g, 'jewel piece').replace(/\bplant trays?\b/g, 'pot piece')
  .replace(/\b(soap|shampoo|lotion|perfume|bath|bathroom|vanity) (tray|dish|plate)(e?s)?\b/g, 'soap piece').replace(/\b(trays?|bases?) for ((the|my) )?(soaps?|lotions?|perfumes?|bathroom)\b/g, 'piece for $2$4')
  .replace(/\b(bandeja|bandejita|base)s? ((para|de|del) ((el|la|los|las|mi|mis) )?(bano|jabon(es)?|cremas?|shampoo|perfumes?|macetas?|plantas?|joyas?))\b/g, 'pieza $2').replace(/\bbandej(a|ita)s? (para|de) ((los|mis) )?(anillos|aros)\b/g, 'pieza para joyas')
  // "Un jardín" is a garden, "una jardinera" is a plant box and "un jardín de infantes" is a school.
  .replace(/\bjardin(es)?\b(?! de infantes)/g, 'huerta')
  // A label for a plant goes in the soil, and a tag for a jar does not.
  .replace(/\b(plant|garden|herb|seedling) (garden )?(label|marker|tag|stake)s?\b|\b((label|marker|tag|stake)s?|signs) for ((my|the) )?((herb|vegetable) )?(garden|plants?|seedlings?|herbs?|pots?)\b/g, 'gardenlabel label')
  .replace(/\b((etiqueta|marcador|senalador|estaca)(es|s)?|carteles) (para|de) ((el|la|las|los|mi|mis) )?(huerta|(planta|maceta|almacigo|hierba|aromatica)s?)\b/g, 'gardenlabel label')
  // What protects a door. "A door plate" with a name on it is a sign.
  .replace(/\b(abajo|parte de abajo|bottom) (de|of) (la|mi|the|my) (puerta|door)\b|\b(scratch|scuff|kick|rasgun|aran|pate|golpe|raye|raya)\w* (la|mi|the|my) (puerta|door)\b/g, 'kickplate')
  .replace(/\b(kick|push)[ -]?plates?\b|\bdoor protectors?\b|\b(protector|zocalo)(es|s)? (de|para) ((la|las|mi) )?puertas?\b/g, 'kickplate')
  // A license plate is a sign and not a dish.
  .replace(/\b(licen[cs]e|number|name|identification|id|door|house|address|metal) plates?\b/g, '$1 plaque')
  // A serving dish, and not a fountain or a power supply.
  .replace(/\bfuentes? (para|de) (servir|horno|mesa|vidrio|ensalada|asado)\b|\bfuentes?(?=\W*$)/g, 'bandeja')
  // Between two pieces of glass there can be a photo or a dried flower.
  .replace(/\b(flor(es)?|hojas?) (secas?|prensadas?)\b|\b(dried|pressed) (flowers?|leaves|leaf)\b/g, 'portarretrato').replace(/\bpaper ?weights?\b/g, 'pisapapeles').replace(/\bcounter ?tops?\b/g, 'table')
  // What a hot pot goes on.
  .replace(/\bhot (pan|pot|plate|dish)(e?s)?\b|\b(frying|cooking|sauce) ?pans?\b|\b(apoya|posa) (olla|pava|fuente)s?\b/g, 'trivet')
  // What touches a hot pot, and what covers a stove. They are refused as the pot and the stove are.
  .replace(/\bagarraderas?\b|\bmanoplas?\b|\bguantes? (de|para) (el )?horno\b|\b(oven|pot|kitchen) ?(mitt|glove|holder)s?\b|\bbolsas? de agua caliente\b|\bhot water bottles?\b/g, 'trivet')
  .replace(/\bfundas? (para|de) ((el|la|mi) )?(parrilla|horno|estufa|anafe|cocina|hornalla|plancha)s?\b|\b(grill|stove|oven|bbq|barbecue|iron) covers?\b/g, 'stove shield')
  // What protects the wall from the stove.
  .replace(/\bheat[ -]?shields?\b|\b(splash ?back|backsplash)(es|s)?\b/g, 'stove shield')
  // "Step by step" holds nobody.
  .replace(/\b(a|the|one|door|porch|front) step\b(?! by)/g, '$1 stair')
  .replace(/\bescalon(es)? (para|de|en) ((la|el|mi) )?(puerta|entrada|casa|vereda|subir|entrar)\b/g, 'escalera')
/** What asks for the smallest piece of this material: something that uses it whole or, when there is none, the idea with the smallest parts. */
function leastOf(material: string) {
  const ours = WRITTEN.filter((idea) => suits(idea, material))
  const area = (idea: (typeof WRITTEN)[number]) => { const { w, h } = needs(forMaterial(idea, material))!; return w * h }
  return ours.reduce((least, idea) => (area(idea) < area(least) ? idea : least))
}
/** Words that ask for nothing in particular: "¿qué puedo hacer con esto?" */
const COMMON = /^(que|puedo|puede|podria|quiero|quisiera|hacer|hago|crear|armar|algo|alguna?|cosas?|ideas?|para|esto|este|esta|material|sobra|sobrante|pieza|chic[oa]|grande|lind[oa]s?|bonit[oa]s?|util|necesito|sugerencias?|ayuda|ayudame|mostrame|decime|what|make|made|could|would|want|with|this|that|some|something|anything|thing|things|have|like|please|small|nice|pretty|cool|know|show|give|help|need|suggestions?|useful|leftover|offcut|piece|vidrio|glass|madera|wood|eucalipto|eucalyptus|carton|cardboard|acrilico|acrylic|ceramicos?|tiles?|marmol|marble|granito|granite|fenolico|plywood|melamina|melamine|placa|cemento|cement|board|sheet|chapas?|aluminio|alumini?um|metal|espumado|foamed|foam|foamex|foamboard|sintra|plastico|plastic|telas?|jean|denim|cuerina|ecocuero|cuero|vacuno|lonas?|vinilic[ao]|vinilo|vinyl|fabric|cloth|canvas|faux|leather|leatherette|tarp|tarpaulin|hide|panos?|rollos?|length|roll|papel(es)?|papers?|hojas?)$/

/** True when it is better not to ask the AI either: what is not safe, and how a material is worked, that has its own checked answer. */
export const notSafe = (note?: Note) => note?.why === 'tools' || note?.why === 'laser' || note?.why === 'hot' || note?.why === 'crack' || NOT_SAFE.some(([why]) => why === note?.why)
