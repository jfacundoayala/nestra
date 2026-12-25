import { expect, test } from 'vitest'
import testnet from '../../deployments/testnet.json'
import { headersFor } from './headers'

const said = headersFor(testnet)
const permissions = said['permissions-policy']!.split(', ')

test('the page reaches this site and the three addresses of its network, and nothing else', () => {
  expect(said['content-security-policy']).toContain("connect-src 'self' https://soroban-testnet.stellar.org https://friendbot.stellar.org https://horizon-testnet.stellar.org;")
  expect(said['content-security-policy']).not.toMatch(/unsafe|\*|http:/)
  expect(headersFor({})['content-security-policy']).toContain("connect-src 'self';")
})

test('nobody may show the page inside another one, in new browsers and in old ones', () => {
  expect(said['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(said['x-frame-options']).toBe('DENY')
})

test('what the page uses stays on for the page alone, and what it never uses is off', () => {
  // Without the first two there is no account with a fingerprint.
  for (const used of ['publickey-credentials-create', 'publickey-credentials-get', 'clipboard-write', 'web-share']) expect(permissions).toContain(`${used}=(self)`)
  for (const never of ['camera', 'microphone', 'geolocation', 'payment']) expect(permissions).toContain(`${never}=()`)
})
