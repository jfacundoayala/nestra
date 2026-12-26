/**
 * A laser turns these into toxic gas, so the page says so wherever it speaks of cutting them (rule I9).
 * PVC is what the board is made of. Faux leather and vinyl tarpaulin are coated with it or with something as bad.
 * Leather is mostly tanned with chromium, and nobody can tell by looking at it.
 * It is in a file of its own because the home needs it, and it does not need the ideas.
 */
export type Toxic = 'pvc' | 'coated' | 'leather'
const TOXIC: Record<string, Toxic> = { pvc: 'pvc', fauxleather: 'coated', tarp: 'coated', leather: 'leather' }
/** Why a laser is refused, which has its own words for each kind. */
export const toxicOf = (material: string) => TOXIC[material]
export const noLaser = (material: string) => Object.keys(TOXIC).includes(material)
/** Leather only shrinks. The plastics give off toxic gas when they are heated too. */
export const noHeat = (material: string) => noLaser(material) && material !== 'leather'
