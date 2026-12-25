/**
 * A laser turns these into toxic gas, so the page says so wherever it speaks of cutting them (rule I9).
 * It is in a file of its own because the home needs it, and it does not need the ideas.
 */
export const noLaser = (material: string) => material === 'pvc'
