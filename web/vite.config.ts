import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { toNode } from './server/node.ts'

/** While developing, serves /api with the same code as the published site. */
const API: Record<string, string> = { '/api/agents': '/server/agents.ts', '/api/inspire': '/server/inspire.ts', '/api/picture': '/server/picture.ts' }
const api: Plugin = {
  name: 'api',
  configureServer(server) {
    // The keys of the AI may be in web/.env.local, which is never published.
    process.env.GEMINI_API_KEY ||= loadEnv(server.config.mode, server.config.envDir || '.', 'GEMINI_').GEMINI_API_KEY ?? ''
    process.env.GROQ_API_KEY ||= loadEnv(server.config.mode, server.config.envDir || '.', 'GROQ_').GROQ_API_KEY ?? ''
    // So are the choices of Inspire (INSPIRE_PROVIDER, INSPIRE_GROQ_MODEL). What the terminal says wins.
    for (const [name, value] of Object.entries(loadEnv(server.config.mode, server.config.envDir || '.', 'INSPIRE_'))) process.env[name] ||= value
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

/** WhatsApp and others only accept a full address for the picture of a link. A build that is made here and only uploaded to Vercel is not told the address. */
const site = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://nestramarket.vercel.app')
const preview: Plugin = {
  name: 'preview',
  transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%SITE%', site) },
}

/**
 * Stellar's library was one file of 822 kB, most of it its tables of types.
 * The tables go in a file of their own, so the two arrive at the same time.
 * `start` keeps what the home needs in the one file the page asks for first.
 */
const groups = [
  { name: 'xdr', test: /stellar-sdk[\\/]lib[\\/]esm[\\/]xdr[\\/](generated|values)[\\/]|@stellar[\\/]js-xdr[\\/]/ },
  { name: 'start', tags: ['$initial' as const] },
]

export default defineConfig({
  plugins: [react(), api, preview],
  build: { rolldownOptions: { output: { codeSplitting: { groups } } } },
  // It is imported late; ready beforehand, the first visit does not reload.
  optimizeDeps: { include: ['@stellar/stellar-sdk'] },
  // deployments/ is one folder up.
  server: { fs: { allow: ['..'] } },
})
