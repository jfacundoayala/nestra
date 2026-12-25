import type { Post } from '../store'
import type { TextKey } from '../i18n/texts'
import { afterFee, money, withFee, type Money } from '../purchase/money'
import { cutsNear, mineOf, PAINT, pieceIn, ROWS, SHOPS, type Row, type Shop } from './shops'

export const MATERIALS = [
  { id: 'mdf', mm: 3, name: ['MDF · 3 mm', 'MDF · 3 mm'] },
  { id: 'eucalyptus', mm: 15, name: ['Eucalipto · 15 mm', 'Eucalyptus wood · 15 mm'] },
  { id: 'greyboard', mm: 2, name: ['Cartón gris · 2 mm', 'Gray cardboard · 2 mm'] },
  { id: 'acrylic', mm: 3, name: ['Acrílico · 3 mm', 'Acrylic · 3 mm'] },
  { id: 'ceramic', mm: 8, name: ['Cerámico · 8 mm', 'Ceramic tile · 8 mm'] },
  { id: 'marble', mm: 20, name: ['Mármol · 20 mm', 'Marble · 20 mm'] },
] as const

/** The paper of the group of reams. It is sold by the ream and nobody cuts it with others, so it is not one of the materials to post. */
export const PAPER = 'reams'
const A4 = { w: 210, h: 297 }
export const isMaterial = (id: unknown) => id === PAPER || MATERIALS.some((m) => m.id === id)
/** For the AI, that reads English. */
export const nameForAi = (id: string) => (id === PAPER ? 'A4 printer paper, as many sheets as needed' : MATERIALS.find((m) => m.id === id)!.name[1])

export type Look = 'sheet' | 'wood' | 'paper' | 'dark' | 'acrylic'
export type Kind = 'spot' | 'row' | 'group' | 'offcut'
export interface Split { pays: Money; owner: Money }
export interface Offer {
  id: string
  kind: Kind
  look: Look
  material: string
  size?: { w: number; h: number }
  tag: TextKey
  place?: TextKey
  /** Free text, only for what the person posted. */
  ownPlace?: string
  split?: Split
  /** The shop that opened it. */
  shop?: string
  /** The sheet that people are filling, only in the simulation. */
  row?: Row
}

/** Handing something over has a fixed contribution: 2.00, of which 1.50 is for the owner. */
export const HAND_OVER: Split = { pays: money('2'), owner: money('1.5') }
export const sale = (base: Money): Split => ({ pays: withFee(base), owner: afterFee(base) })

/** Made-up examples, always shown with the "Example" or "Simulated" notice. */
const EXAMPLES: Offer[] = [
  { id: 'last-spot', kind: 'spot', look: 'sheet', material: 'mdf', size: { w: 460, h: 304 }, tag: 'lastSpot', place: 'northWorkshop', shop: 'taller-norte' },
  { id: 'eucalyptus', kind: 'offcut', look: 'wood', material: 'eucalyptus', size: { w: 300, h: 200 }, tag: 'contribution', place: 'unused', split: HAND_OVER },
  { id: 'reams', kind: 'group', look: 'paper', material: PAPER, tag: 'openGroup', place: 'reamsDetail' },
  { id: 'eucalyptus-sale', kind: 'offcut', look: 'dark', material: 'eucalyptus', size: { w: 400, h: 250 }, tag: 'forSale', place: 'lightMarks', split: sale(money('10')) },
  { id: 'acrylic', kind: 'offcut', look: 'acrylic', material: 'acrylic', size: { w: 320, h: 210 }, tag: 'surplus', place: 'clear', split: sale(money('6')) },
]

const fromRow = (row: Row): Offer => ({ id: row.id, kind: 'row', look: 'sheet', material: row.material, size: row.litres ? undefined : pieceIn(row, mineOf(row)).size, tag: row.litres ? 'openBucket' : row.box ? 'openBox' : 'openSheet', shop: row.shop, row })

const fromPost = (post: Post): Offer => ({
  id: post.id, kind: 'offcut', look: 'wood', material: post.material, size: { w: post.w, h: post.h },
  tag: post.sale ? 'forSale' : 'contribution', ownPlace: post.place,
  split: post.sale ? sale(money(post.price)) : HAND_OVER,
})

/** Paint is not cut into things, so Inspire has no ideas for it. */
export const hasIdeas = ({ material }: Offer) => material !== PAINT
/** Only what a shop with its cutting close by offers. What a person posts has no shop and stays. */
export const listed = (offers: Offer[], shops: Pick<Shop, 'id' | 'cut'>[] = SHOPS) => offers.filter(({ shop }) => !shop || shops.some((one) => one.id === shop && cutsNear(one)))
export const allOffers = (posts: Post[]): Offer[] => listed([...EXAMPLES, ...ROWS.map(fromRow), ...posts.map(fromPost)])

/** The piece somebody would work with. */
export const pieceOf = (offer: Offer) => offer.size ?? A4
/** Where each one is seen and bought. */
export const pageOf = ({ kind, id }: Offer) => (kind === 'spot' ? 'last-spot' : kind === 'group' ? 'bulk' : kind === 'row' ? `sheet/${id}` : `offer/${id}`) as 'last-spot' | 'bulk' | `sheet/${string}` | `offer/${string}`

/** Reams: 12 on its own, 10 from 10 and 8 from 20. */
export const REAMS = {
  alone: money('12'),
  joined: 18,
  tiers: [{ minUnits: 10, price: money('10') }, { minUnits: 20, price: money('8') }],
}
