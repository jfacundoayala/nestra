import { defineConfig, devices } from '@playwright/test'

const port = process.env.PORT ?? '4180'
const baseURL = process.env.SITE ?? `http://localhost:${port}`

// The smallest phone we support. Locally it uses the Edge already installed.
// BROWSER=webkit runs the same journeys in Safari's engine, as an iPhone would.
const safari = process.env.BROWSER === 'webkit'
const { userAgent, hasTouch, isMobile, deviceScaleFactor } = devices['iPhone 13']
export default defineConfig({
  testDir: 'e2e',
  // Each step is a real transaction and takes a while, more so on the public network.
  timeout: process.env.VITE_NETWORK === 'testnet' ? 240_000 : 90_000,
  expect: { timeout: process.env.VITE_NETWORK === 'testnet' ? 60_000 : 30_000 },
  use: {
    baseURL,
    locale: 'es-AR',
    // The site opens in English for everybody. Most journeys are written in Spanish, as someone who already chose it.
    storageState: { cookies: [], origins: [{ origin: new URL(baseURL).origin, localStorage: [{ name: 'nestra-language', value: 'es' }] }] },
    viewport: { width: 360, height: 740 },
    channel: process.env.CI || safari ? undefined : 'msedge',
    ...(safari && { browserName: 'webkit' as const, userAgent, hasTouch, isMobile, deviceScaleFactor }),
  },
  // SITE=https://… tests a site that is already running, such as the published one.
  webServer: process.env.SITE ? undefined : {
    command: `npm run dev -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
})
