import { expect, test } from 'vitest'
import { allOffers, HAND_OVER, isSoft, isStone, pageOf, topOf, unitOf, type Offer } from './offers'

test('the surface picture exists only for a material of the list', () => {
  expect(topOf('mdf')).toBe('url(/materials/mdf-top.webp)')
  expect(topOf('gold')).toBeUndefined()
})

test('marble and granite are stone, wood is not', () => {
  expect(isStone('marble')).toBe(true)
  expect(isStone('granite')).toBe(true)
  expect(isStone('mdf')).toBe(false)
})

test('fabric is shared by the length and leather by its useful part, and each open order says which', () => {
  expect(['mdf', 'marble', 'denim', 'fauxleather', 'tarp', 'leather'].map(unitOf)).toEqual(['sheet', 'slab', 'length', 'length', 'length', 'hide'])
  expect(['denim', 'leather', 'mdf', 'granite'].map(isSoft)).toEqual([true, true, false, false])
  const tag = (id: string) => allOffers([]).find((offer) => offer.id === id)!.tag
  expect(['mdf-three', 'granite-three', 'denim-four', 'leather-two', 'tiles-three'].map(tag)).toEqual(['openSheet', 'openSlab', 'openLength', 'openHide', 'openBox'])
})

test('each kind of offer opens its own page', () => {
  const of = (kind: string, id: string) => pageOf({ kind, id } as Offer)
  expect(of('spot', 'last-spot')).toBe('last-spot')
  expect(of('group', 'tile-mural')).toBe('bulk/tile-mural')
  expect(of('row', 'r1')).toBe('sheet/r1')
  expect(of('offcut', 'acrylic')).toBe('offer/acrylic')
})

test('a handover pays nothing to the person who passes the piece on', () => {
  expect(HAND_OVER.owner).toBe(0n)
})

test('the example pieces keep the sizes their pictures and texts describe', () => {
  const sizes = Object.fromEntries(allOffers([]).filter(({ kind }) => kind === 'spot' || kind === 'offcut').map(({ id, size }) => [id, [size.w, size.h]]))
  expect(sizes).toMatchObject({
    'last-spot': [460, 304],
    eucalyptus: [300, 200],
    'eucalyptus-sale': [400, 250],
    acrylic: [320, 210],
    aluminium: [400, 300],
    pvc: [500, 350],
  })
})
