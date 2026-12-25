import { beforeEach, expect, test, vi } from 'vitest'

vi.mock('./network', () => ({ network: { network: 'testnet' } }))
const { forgetPending, keepPending, keptPending, leavingPending } = await import('./pending')

const kept = new Map<string, string>()
beforeEach(() => {
  kept.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => { kept.set(key, value) },
    removeItem: (key: string) => { kept.delete(key) },
  })
  forgetPending()
})

const HASH = 'ab'.repeat(32)
const pending = { network: 'testnet', contract: 'CABC', method: 'take', purchaseId: 7, buyer: 'GBUYER', hash: HASH, expiresAt: 99, createdAt: 1 }

test('a pending transaction keeps only public metadata, and a reload finds it', () => {
  keepPending(pending)
  expect(keptPending()).toEqual(pending)
  expect(JSON.parse(kept.get('nestra-pending')!)).not.toHaveProperty('secret')
  expect(JSON.stringify([...kept.values()])).not.toMatch(/secret|seed|private/i)
})

test('leaving records the hash before the transaction is sent', () => {
  leavingPending({ contract: 'CABC', method: 'take', purchaseId: 7, buyer: 'GBUYER' })({ hash: HASH, until: 50 })
  expect(keptPending()).toMatchObject({ hash: HASH, expiresAt: 50, method: 'take', purchaseId: 7, buyer: 'GBUYER', network: 'testnet' })
})

test('something that is not a pending transaction is left out', () => {
  kept.set('nestra-pending', JSON.stringify({ ...pending, hash: 'javascript:1' }))
  expect(keptPending()).toBeUndefined()
  kept.set('nestra-pending', JSON.stringify({ ...pending, network: 'public' }))
  expect(keptPending()).toBeUndefined()
  keepPending(pending)
  forgetPending()
  expect(keptPending()).toBeUndefined()
})

test('when the browser cannot save, the page still remembers until it is closed', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => { throw new Error('blocked') },
    setItem: () => { throw new Error('blocked') },
    removeItem: () => { throw new Error('blocked') },
  })
  keepPending(pending)
  expect(keptPending()).toEqual(pending)
})
