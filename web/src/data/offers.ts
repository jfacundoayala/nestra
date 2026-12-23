import type { Post } from '../store'
import type { TextKey } from '../i18n/texts'
import { afterFee, money, withFee, type Money } from '../purchase/money'

export const MATERIALS = [
  { id: 'mdf', mm: 3, name: ['MDF · 3 mm', 'MDF · 3 mm'] },
  { id: 'eucalyptus', mm: 15, name: ['Eucalipto · 15 mm', 'Eucalyptus · 15 mm'] },
  { id: 'greyboard', mm: 2, name: ['Cartón gris · 2 mm', 'Greyboard · 2 mm'] },
  { id: 'acrylic', mm: 3, name: ['Acrílico · 3 mm', 'Acrylic · 3 mm'] },
] as const

export type Look = 'sheet' | 'wood' | 'paper' | 'dark' | 'acrylic'
export type Kind = 'spot' | 'group' | 'offcut'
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
}

/** Handing something over has a fixed contribution: 2.00, of which 1.50 is for the owner. */
export const HAND_OVER: Split = { pays: money('2'), owner: money('1.5') }
export const sale = (base: Money): Split => ({ pays: withFee(base), owner: afterFee(base) })

/** Made-up examples, always shown with the "Example" or "Simulated" notice. */
const EXAMPLES: Offer[] = [
  { id: 'last-spot', kind: 'spot', look: 'sheet', material: 'mdf', size: { w: 460, h: 304 }, tag: 'lastSpot', place: 'northWorkshop' },
  { id: 'eucalyptus', kind: 'offcut', look: 'wood', material: 'eucalyptus', size: { w: 300, h: 200 }, tag: 'contribution', place: 'unused', split: HAND_OVER },
  { id: 'reams', kind: 'group', look: 'paper', material: 'reams', tag: 'openGroup', place: 'reamsDetail' },
  { id: 'eucalyptus-sale', kind: 'offcut', look: 'dark', material: 'eucalyptus', size: { w: 400, h: 250 }, tag: 'forSale', place: 'lightMarks', split: sale(money('10')) },
  { id: 'acrylic', kind: 'offcut', look: 'acrylic', material: 'acrylic', size: { w: 320, h: 210 }, tag: 'surplus', place: 'clear', split: sale(money('6')) },
]

const fromPost = (post: Post): Offer => ({
  id: post.id, kind: 'offcut', look: 'wood', material: post.material, size: { w: post.w, h: post.h },
  tag: post.sale ? 'forSale' : 'contribution', ownPlace: post.place,
  split: post.sale ? sale(money(post.price)) : HAND_OVER,
})

export const allOffers = (posts: Post[]): Offer[] => [...EXAMPLES, ...posts.map(fromPost)]

/** Reams: 12 on its own, 10 from 10 and 8 from 20. */
export const REAMS = {
  alone: money('12'),
  joined: 18,
  tiers: [{ minUnits: 10, price: money('10') }, { minUnits: 20, price: money('8') }],
}
