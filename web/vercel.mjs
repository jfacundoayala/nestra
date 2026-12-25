/**
 * Builds the site and its server functions for Vercel, in the folder Vercel
 * reads (Build Output API). Publishes nothing: `npm run build:vercel`.
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const out = new URL('../.vercel/output/', import.meta.url)
const path = (relative) => decodeURIComponent(new URL(relative, out).pathname).replace(/^\/([A-Z]:)/, '$1')
/** Each function, what it answers, and the most seconds it may take. */
const FUNCTIONS = { agents: ['/api/agents(?:/order)?', 300], inspire: ['/api/inspire', 60], picture: ['/api/picture', 60] }

/** The page talks to this site and to the network of its deployment. A script that got in could not fetch from, or post to, anyone else. It could still open another page. */
const { rpc, friendbot, history } = JSON.parse(await readFile(new URL(`../deployments/${process.env.VITE_NETWORK ?? 'testnet'}.json`, import.meta.url), 'utf8'))
const POLICY = [
  "default-src 'self'",
  `connect-src 'self' ${[rpc, friendbot, history].filter(Boolean).join(' ')}`,
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  // Nobody may show NESTRA inside another page to trick a person into tapping.
  "frame-ancestors 'none'",
].join('; ')

await rm(out, { recursive: true, force: true })
await build({ build: { outDir: path('static'), emptyOutDir: true } })

for (const [name, [, maxDuration]] of Object.entries(FUNCTIONS)) {
  const folder = `functions/api/${name}.func/`
  const entry = `virtual:${name}`
  await build({
    publicDir: false,
    plugins: [{
      name: 'function',
      resolveId: (id) => (id === entry ? id : undefined),
      load: (id) => (id === entry ? `import { handle } from '/server/${name}.ts'\nimport { toNode } from '/server/node.ts'\nexport default toNode((request) => handle(request))` : undefined),
    }],
    ssr: { noExternal: true },
    build: { ssr: true, target: 'node24', outDir: path(folder), emptyOutDir: true, rolldownOptions: { input: { index: entry }, output: { entryFileNames: 'index.mjs', codeSplitting: false } } },
  })
  await writeFile(path(`${folder}.vc-config.json`), JSON.stringify({ runtime: 'nodejs24.x', handler: 'index.mjs', launcherType: 'Nodejs', maxDuration }, null, 2))
}

await mkdir(path('.'), { recursive: true })
await writeFile(path('config.json'), JSON.stringify({
  version: 3,
  routes: [
    { src: '/(.*)', headers: { 'content-security-policy': POLICY, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' }, continue: true },
    { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    ...Object.entries(FUNCTIONS).map(([name, [src]]) => ({ src, dest: `/api/${name}` })),
    { handle: 'filesystem' },
    // An address of the API that does not exist answers like the API does.
    { src: '/api/(.*)', dest: '/not-found.json', status: 404 },
  ],
}, null, 2))
await writeFile(path('static/not-found.json'), JSON.stringify({ error: 'not found' }))
