import type { Page } from '@playwright/test'

/** A phone with a fingerprint reader, played by the browser. */
export async function phone(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  })
  const touches = { count: 0 }
  cdp.on('WebAuthn.credentialAsserted', () => { touches.count++ })
  const recognises = (isUserVerified: boolean) => cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified })
  return { touches, recognises }
}
