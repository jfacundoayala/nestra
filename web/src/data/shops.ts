import { GAP, type Placed, type Size } from '../layout/pack'
import { money, type Money } from '../purchase/money'
import { seatDeal, type Seat } from '../purchase/prices'

/** Who cuts what the shop sells: the shop itself, a workshop some metres away, or nobody (tiles, paint). Example data. */
export type CutPlace = { where: 'same' } | { where: 'near'; metres: number } | { where: 'none' }
export interface Shop {
  id: string
  name: string
  sells: [string, string]
  cut: CutPlace
  /** Example distance from the city centre. */
  km: number
}
/** Made-up shops, people and prices, always shown with that notice. Only the sheet of the last spot uses Stellar. */
export const SHOPS: Shop[] = [
  { id: 'taller-norte', name: 'Taller Norte', sells: ['Maderas y corte', 'Wood and cutting'], cut: { where: 'same' }, km: 2 },
  { id: 'dos-tablas', name: 'Dos Tablas', sells: ['Maderas', 'Wood'], cut: { where: 'near', metres: 200 }, km: 4 },
  { id: 'cuatro-esquinas', name: 'Cuatro Esquinas', sells: ['Cerámicos', 'Ceramic tiles'], cut: { where: 'none' }, km: 3 },
  { id: 'la-veta', name: 'La Veta', sells: ['Mármol', 'Marble'], cut: { where: 'same' }, km: 6 },
  { id: 'luz-clara', name: 'Luz Clara', sells: ['Acrílicos', 'Acrylic'], cut: { where: 'near', metres: 350 }, km: 5 },
  { id: 'papel-y-punto', name: 'Papel y Punto', sells: ['Cartón para maquetas', 'Cardboard for models'], cut: { where: 'same' }, km: 1 },
  { id: 'medio-balde', name: 'Medio Balde', sells: ['Pinturas', 'Paint'], cut: { where: 'none' }, km: 3 },
]
/** The farthest a workshop may be from the shop, in metres, for its offers to be listed. */
export const NEAR = 500
/** The sheet barely travels: the shop cuts it, or a workshop close by does, or nothing is cut. */
export const cutsNear = ({ cut }: Pick<Shop, 'cut'>) => cut.where !== 'near' || cut.metres <= NEAR

type Part = Omit<Placed, 'piece'>
/** One person's part. Without a name, the spot is open. */
interface Spot { who?: string; parts: Part[] }
/** A sheet, a slab or a box of tiles that several people are filling. */
export interface Row {
  id: string
  shop: string
  material: string
  sheet: Size
  /** What the shop asks for all of it. */
  price: Money
  /** What each person's cutting costs. A box of tiles has none. */
  cut: Money
  box?: true
  /** A bucket of paint: the litres each person takes, in a pot of their own. `cut` is that pot. */
  litres?: number
  spots: Spot[]
}

/** The part from one column and row of an even grid, `wide` × `tall` cells big. */
function cells({ w, h }: Size, columns: number, rows: number) {
  const [across, down] = [Math.floor((w - GAP) / columns), Math.floor((h - GAP) / rows)]
  return (x: number, y: number, wide = 1, tall = 1): Part => ({ x: GAP + x * across, y: GAP + y * down, w: wide * across - GAP, h: tall * down - GAP })
}
const BOARD: Size = { w: 1200, h: 800 }
const SLAB: Size = { w: 1200, h: 600 }
const ACRYLIC: Size = { w: 1000, h: 600 }
const CARD: Size = { w: 1000, h: 700 }
/** A bucket, drawn as four equal parts. */
const BUCKET: Size = { w: 1200, h: 500 }
/** Sold by the litre and never cut, so it is not one of the materials to post or to plan. */
export const PAINT = 'paint'
/** Twelve tiles of 300 × 300 mm. */
const TILES: Size = { w: 1250, h: 940 }

/** People in the order of the parts. An empty name is an open spot. */
const shared = (people: string[], parts: Part[][]): Spot[] => parts.map((one, i) => ({ who: people[i] || undefined, parts: one }))
const halves = (sheet: Size) => [0, 1].map((x) => [cells(sheet, 2, 1)(x, 0)])
const thirds = (sheet: Size) => [0, 1, 2].map((x) => [cells(sheet, 3, 1)(x, 0)])
const columns = (sheet: Size) => [0, 1, 2, 3].map((x) => [cells(sheet, 4, 1)(x, 0)])
const quarters = (sheet: Size) => [0, 1, 2, 3].map((n) => [cells(sheet, 2, 2)(n % 2, n >> 1)])
const bigAndTwo = (sheet: Size) => [[cells(sheet, 2, 2)(0, 0, 1, 2)], [cells(sheet, 2, 2)(1, 0)], [cells(sheet, 2, 2)(1, 1)]]
/** Whole columns of three tiles each. */
const tiles = (...columns: number[]) => columns.map((many, i) => {
  const from = columns.slice(0, i).reduce((sum, one) => sum + one, 0)
  return Array.from({ length: many * 3 }, (_, n) => cells(TILES, 4, 3)(from + Math.floor(n / 3), n % 3))
})

/** The ones for 4 people go first: fewer spots fill up sooner. */
export const ROWS: Row[] = [
  { id: 'mdf-three', shop: 'taller-norte', material: 'mdf', sheet: BOARD, price: money('42'), cut: money('4'), spots: shared(['Olivia'], thirds(BOARD)) },
  { id: 'wood-four', shop: 'dos-tablas', material: 'eucalyptus', sheet: BOARD, price: money('68'), cut: money('4'), spots: shared(['Noah', 'Grace', 'Ben'], quarters(BOARD)) },
  { id: 'wood-three', shop: 'dos-tablas', material: 'eucalyptus', sheet: BOARD, price: money('68'), cut: money('4'), spots: shared(['Chloe', 'Ryan'], bigAndTwo(BOARD)) },
  { id: 'mdf-two', shop: 'dos-tablas', material: 'mdf', sheet: BOARD, price: money('42'), cut: money('4'), spots: shared(['Zoe'], halves(BOARD)) },
  { id: 'tiles-four', shop: 'cuatro-esquinas', material: 'ceramic', sheet: TILES, price: money('36'), cut: money('0'), box: true, spots: shared(['Adam', 'Ella', 'Jack'], tiles(1, 1, 1, 1)) },
  { id: 'tiles-three', shop: 'cuatro-esquinas', material: 'ceramic', sheet: TILES, price: money('36'), cut: money('0'), box: true, spots: shared(['Nora'], tiles(2, 1, 1)) },
  { id: 'marble-four', shop: 'la-veta', material: 'marble', sheet: SLAB, price: money('160'), cut: money('12'), spots: shared(['Ivy', 'Leo', 'Ruth'], quarters(SLAB)) },
  { id: 'marble-two', shop: 'la-veta', material: 'marble', sheet: SLAB, price: money('160'), cut: money('12'), spots: shared(['Sam'], halves(SLAB)) },
  { id: 'acrylic-four', shop: 'luz-clara', material: 'acrylic', sheet: ACRYLIC, price: money('54'), cut: money('4'), spots: shared(['Alice', 'Tom'], quarters(ACRYLIC)) },
  { id: 'acrylic-two', shop: 'luz-clara', material: 'acrylic', sheet: ACRYLIC, price: money('54'), cut: money('4'), spots: shared(['Max'], halves(ACRYLIC)) },
  { id: 'card-four', shop: 'papel-y-punto', material: 'greyboard', sheet: CARD, price: money('9'), cut: money('0.5'), spots: shared(['Kate', 'Finn', 'Dora'], quarters(CARD)) },
  { id: 'paint-four', shop: 'medio-balde', material: PAINT, sheet: BUCKET, price: money('150'), cut: money('2'), litres: 5, spots: shared(['Hugo', 'Mia'], columns(BUCKET)) },
]

/** Who comes in the simulation, after you. */
const NEXT = ['Amy', 'Luke', 'Rose']
/** The people on each spot. `arrived` are the spots taken since you came: yours is the first one. */
export const peopleOf = (row: Row, arrived: number[] = []) => row.spots.map((spot, i) => {
  const turn = arrived.indexOf(i)
  return { who: spot.who ?? (turn > 0 ? NEXT[turn - 1] : undefined), you: turn === 0 }
})
export const openSpots = (row: Row, arrived: number[] = []) => row.spots.flatMap((spot, i) => (spot.who || arrived.includes(i) ? [] : [i]))
/** What the browser had saved, without anything that is not an open spot of these sheets. */
export function savedSpots(saved: unknown): Record<string, number[]> {
  const of = (saved ?? {}) as Record<string, unknown>
  return Object.fromEntries(ROWS.flatMap((row) => {
    const spots = of[row.id]
    const open = openSpots(row)
    return Array.isArray(spots) && spots.length && new Set(spots).size === spots.length && spots.every((spot) => open.includes(spot)) ? [[row.id, spots]] : []
  }))
}
/** The first open spot, the one a person would take. */
export const mineOf = (row: Row, arrived: number[] = []) => arrived[0] ?? openSpots(row)[0]!

const area = (sizes: Size[]) => sizes.reduce((sum, { w, h }) => sum + w * h, 0)
const seatsOf = (row: Row): Seat[] => row.spots.map(({ who, parts }) => ({ who: who ?? '', weight: BigInt(area(parts)), work: row.cut }))
/** What one spot costs, with its cutting and the service fee. The same sums as the contract. */
export const costOf = (row: Row, spot: number): Money => seatDeal(seatsOf(row), spot, row.price).cost
/** The whole sheet and the same cutting, straight from the shop. A whole bucket needs no pot. */
export const aloneOf = (row: Row): Money => (row.litres ? row.price : row.price + row.cut)
/** How much less it is, in whole percent. */
export const lessOf = (row: Row, spot: number) => Math.floor(100 - (Number(costOf(row, spot)) / Number(aloneOf(row))) * 100)
/** The part of the sheet that goes home with somebody. The tiles of a box are all used. */
export const usedOf = (row: Row) => (row.box || row.litres ? 100 : Math.floor((area(row.spots.flatMap(({ parts }) => parts)) / area([row.sheet])) * 100))
export const placedOf = (row: Row): Placed[] => row.spots.flatMap(({ parts }, piece) => parts.map((part) => ({ ...part, piece })))
/** Every piece of a spot measures the same. */
export const pieceIn = ({ spots }: Row, spot: number) => {
  const { parts } = spots[spot]!
  return { size: { w: parts[0]!.w, h: parts[0]!.h }, count: parts.length }
}
