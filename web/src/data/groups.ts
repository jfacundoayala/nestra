import type { Size } from '../layout/pack'
import type { Money } from '../purchase/money'
import type { Tier } from '../purchase/prices'
import { pieceIn, ROWS } from './shops'

type Both = [string, string]
/** People who order whole sheets, lengths or boxes of one material together. */
export interface Group {
  id: string
  material: string
  /** What they are making. */
  title: Both
  /** Who they are and how they use it. */
  who: Both
  /** The units they have already ordered. */
  joined: number
  shop: string
  /** One sheet, or one of the `tiles` of a box. */
  size: Size
  tiles?: number
  /** What the shop asks for one on its own. */
  alone: Money
  /** Below the first one there is no order, and everybody gets everything back. */
  tiers: Tier[]
}

/**
 * From this many units each one costs 10 % less. A shop in Argentina publishes
 * that very step for its melamine board (docs/business-model.md). With our fee
 * the buyer still pays 6 % less than for one on its own.
 */
export const ENOUGH = 10
const lower = (price: Money): Money => (price * 9n) / 10n

/**
 * Made-up cases, one for each material, always shown with that notice. All of them are things that our
 * materials are good for (USES in ideas.ts): nothing that holds a person, goes near food or gets hot.
 */
const CASES: Pick<Group, 'id' | 'material' | 'title' | 'who' | 'joined'>[] = [
  {
    id: 'tile-mural', material: 'ceramic', joined: 7, title: ['Mural de cerámicos en una escuela', 'Tile mural at a school'],
    who: ['Cada familia pinta un cerámico y entre todas arman el mural de la entrada.', 'Each family paints a tile and together they make the mural at the entrance.'],
  },
  {
    id: 'theater-set', material: 'mdf', joined: 8, title: ['Escenografía para una obra de teatro', 'Set for a theater play'],
    who: ['Dos grupos de teatro pintan las casas y los árboles del escenario.', 'Two theater groups are painting the houses and trees on the stage.'],
  },
  {
    id: 'design-fair', material: 'acrylic', joined: 9, title: ['Llaveros para una feria de diseño', 'Keychains for a design fair'],
    who: ['Tres estudios cortan con láser llaveros y soportes para el celular.', 'Three studios are laser cutting keychains and phone stands.'],
  },
  {
    id: 'trophies', material: 'eucalyptus', joined: 6, title: ['Trofeos para un torneo de barrio', 'Trophies for a local tournament'],
    who: ['Cuatro clubes hacen sus propios trofeos de madera y los barnizan.', 'Four clubs are making and varnishing their own wooden trophies.'],
  },
  {
    id: 'street-fair', material: 'pvc', joined: 8, title: ['Carteles para una feria en la plaza', 'Signs for a street fair'],
    who: ['Los puestos hacen carteles livianos que el agua no daña.', 'The stalls are making light signs that water does not harm.'],
  },
  {
    id: 'city-block', material: 'greyboard', joined: 9, title: ['Maqueta de una manzana entera', 'Scale model of a city block'],
    who: ['Un curso de arquitectura hace un edificio por persona.', 'In an architecture class each person is making one building.'],
  },
  {
    id: 'house-numbers', material: 'aluminium', joined: 7, title: ['Números para las casas de un barrio', 'House numbers for a neighborhood'],
    who: ['Los vecinos de tres cuadras hacen los números de sus casas.', 'Neighbors from three blocks are making their house numbers.'],
  },
  {
    id: 'plant-boxes', material: 'plywood', joined: 8, title: ['Cajones para plantas de un vivero', 'Plant boxes for a nursery'],
    who: ['Un vivero y dos florerías arman cajones para mostrar sus macetas.', 'A nursery and two florists are building boxes to show their potted plants.'],
  },
  {
    id: 'photo-show', material: 'glass', joined: 6, title: ['Portarretratos para una muestra de fotos', 'Frames for a photo exhibition'],
    who: ['Un club de fotografía enmarca sus fotos con vidrio que corta la vidriería.', 'A photography club is framing its pictures. The glass shop cuts the glass.'],
  },
  {
    id: 'shared-store', material: 'melamine', joined: 9, title: ['Exhibidores para una tienda compartida', 'Display stands for a shared store'],
    who: ['Cinco marcas chicas arman escalones para mostrar lo que hacen.', 'Five small brands are building stepped stands to show what they make.'],
  },
  {
    id: 'photo-backdrop', material: 'osb', joined: 7, title: ['Fondo de fotos para un recital', 'Photo backdrop for a concert'],
    who: ['Dos bandas pintan un fondo enorme para un recital bajo techo.', 'Two bands are painting a huge backdrop for an indoor concert.'],
  },
  {
    id: 'pottery-wall', material: 'fibercement', joined: 8, title: ['Pared nueva para un taller de cerámica', 'New wall for a pottery studio'],
    who: ['Dos talleres cubren la pared de las piletas porque esta placa aguanta la humedad.', 'Two studios are covering the wall by their sinks because this board stands up well to damp.'],
  },
  {
    id: 'class-bags', material: 'denim', joined: 7, title: ['Bolsos para una materia de diseño', 'Bags for a design class'],
    who: ['Un curso de diseño cose un bolso por persona y le hace los bolsillos a su manera.', 'In a design class each person is sewing a bag with pockets of their own.'],
  },
  {
    id: 'book-fair', material: 'fauxleather', joined: 9, title: ['Tapas de cuadernos para una feria editorial', 'Notebook covers for a book fair'],
    who: ['Tres editoriales chicas hacen tapas para los cuadernos que venden.', 'Three small publishers are making covers for the notebooks they sell.'],
  },
  {
    id: 'bike-bags', material: 'tarp', joined: 6, title: ['Bolsos que aguantan la lluvia para un club de ciclismo', 'Bags that stand the rain for a cycling club'],
    who: ['Los socios cosen bolsos y rollos para llevar las herramientas de la bici. Sellan las costuras para que no entre agua.', 'The members are sewing bags and rolls to carry their bike tools. They seal the seams to keep the water out.'],
  },
  {
    id: 'craft-fair', material: 'leather', joined: 8, title: ['Llaveros y estuches para una feria de artesanos', 'Keychains and pouches for a craft fair'],
    who: ['Cuatro talleres cosen estuches y con los recortes hacen llaveros.', 'Four workshops are sewing pouches and making keychains from the scraps.'],
  },
]

/** With the sheet, the shop and the price of the first open sheet of that material, so the page never gives two prices for the same thing. */
export const GROUPS: Group[] = CASES.map((one) => {
  const row = ROWS.find(({ material }) => material === one.material)!
  return {
    ...one, shop: row.shop, alone: row.price, tiers: [{ minUnits: ENOUGH, price: lower(row.price) }],
    ...(row.box ? { size: pieceIn(row, 0).size, tiles: row.spots.reduce((sum, { parts }) => sum + parts.length, 0) } : { size: row.sheet }),
  }
})
