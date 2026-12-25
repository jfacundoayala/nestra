# Publishing

## The contracts

You need Rust 1.99.1 with the `wasm32v1-none` target and the Stellar CLI 30.0.1.

```sh
sh scripts/deploy.sh testnet
```

It builds the contracts, tests the Wasm files of the demo, the gate and the permit, deploys them, buys test USDC for the demo and writes the addresses in [`deployments/testnet.json`](../deployments), where the page reads them. The keys stay in the Stellar CLI's own folder.

## The site

`npm run build:vercel`, inside `web`, leaves the page and its three server functions in `.vercel/output`. [`vercel.json`](../vercel.json) tells Vercel to use it, so importing the repository is enough, with no settings to change.

| Variable | Needed | For |
|---|---|---|
| `GEMINI_API_KEY` | No | Ideas made by AI in Inspire. Without it, the page shows the ideas we wrote |
| `GROQ_API_KEY` | No | The same ideas from Groq instead. With both keys, Gemini answers |
| `INSPIRE_PROVIDER` | No | `groq` chooses Groq when both keys are set |
| `INSPIRE_MODEL`, `INSPIRE_GROQ_MODEL`, `INSPIRE_PICTURE_MODEL` | No | Other models for the ideas of Gemini, the ideas of Groq and the pictures |
| `INSPIRE_PICTURES` | No | `on` allows AI pictures, which Google charges for |
| `VITE_NETWORK` | No | `testnet` by default. `none` is a simulation that needs no network |
| `SITE_URL` | No | The address used in link previews. Without it the build uses the one Vercel gives, and without that one `https://nestramarket.vercel.app` |

**Choose the web address before people create accounts.** A fingerprint account belongs to the web address where it was created, and does not work on another one.

## Checking a published site

Publish the site before the documents that link to it. Then open `/#/judge` and check that the title is **Watch it run by itself**.

```sh
cd web
npx playwright install chromium   # the first time
CI=1 SITE=https://your-site.vercel.app VITE_NETWORK=testnet npx playwright test chain agent
```

These are the same tests that run while developing: real purchases, with real test money. GitHub runs them against [nestramarket.vercel.app](https://nestramarket.vercel.app) every Monday, and by hand when we publish: [Published site](https://github.com/jfacundoayala/nestra/actions/workflows/published-site.yml).
