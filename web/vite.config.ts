import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { toNode } from './server/node.ts'

/** While developing, serves /api with the same code as the published site. */
const API: Record<string, string> = { '/api/agents': '/server/agents.ts', '/api/inspire': '/server/inspire.ts', '/api/picture': '/server/picture.ts' }
const api: Plugin = {
  name: 'api',
  configureServer(server) {
    // The key of the AI may be in web/.env.local, which is never published.
    process.env.GEMINI_API_KEY ||= loadEnv(server.config.mode, server.config.envDir || '.', 'GEMINI_').GEMINI_API_KEY ?? ''
    server.middlewares.use(async (req, res, next) => {
      const file = Object.entries(API).find(([path]) => req.url?.startsWith(path))?.[1]
      if (!file) return next()
      try {
        const { handle } = await server.ssrLoadModule(file) as { handle: (request: Request) => Promise<Response> }
        await toNode(handle)(req, res)
      } catch (error) {
        next(error)
      }
    })
  },
}

/** WhatsApp and others only accept a full address for the picture of a link. */
const site = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
const preview: Plugin = {
  name: 'preview',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE%', site) },
}

export default defineConfig({
  plugins: [react(), api, preview],
  // It is imported late; ready beforehand, the first visit does not reload.
  optimizeDeps: { include: ['@stellar/stellar-sdk'] },
  // deployments/ is one folder up.
  server: { fs: { allow: ['..'] } },
})
