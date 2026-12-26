# Third-party code

Everything in this repository is ours except what is listed here. Exact versions are in each `Cargo.lock` and in `web/package-lock.json`.

| Piece | Version | License | Used for |
|---|---|---|---|
| [soroban-sdk](https://github.com/stellar/rs-soroban-sdk) | 30.1.0 | Apache-2.0 | The contracts |
| [@stellar/stellar-sdk](https://github.com/stellar/js-stellar-sdk) | 17.5.0 | Apache-2.0 | Talking to Stellar from the web page |
| [@google/genai](https://www.npmjs.com/package/@google/genai) | 3.12.0 | Apache-2.0 | The ideas and pictures of Inspire, from the server |
| [smart-account-kit](https://www.npmjs.com/package/smart-account-kit) | 0.11.1 | Apache-2.0 | The account opened with a fingerprint or face |
| [@simplewebauthn/browser](https://github.com/MasterKale/SimpleWebAuthn) | 13.3.0 | MIT | Asking the device for the fingerprint or face |
| [@x402/core, @x402/stellar](https://github.com/x402-foundation/x402) | 2.35.0 | Apache-2.0 | Payments from AI agents |
| [@vercel/functions](https://github.com/vercel/vercel) | 4.0.7 | Apache-2.0 | Lets the server finish a purchase after it answers |
| [uqr](https://github.com/unjs/uqr) | 0.1.3 | MIT | The QR code to share a sheet |
| [React](https://react.dev) | 19.3.1 | MIT | The screens |

**One version we set by hand.** `@stellar/stellar-sdk` 17.5.0 asks for axios 1.20.0. That version has two published security advisories, [one fixed in 1.21.0](https://github.com/advisories/GHSA-6746-99mh-37fc) and [one fixed in 1.22.0](https://github.com/advisories/GHSA-26pv-57r2-4g6r). The `overrides` entry in `web/package.json` sets axios 1.23.0, which has both fixes.

**Two contracts we did not write.** The fingerprint account and the contract that checks its signatures are OpenZeppelin's smart account code, as already deployed on Stellar testnet. We use them untouched, by hash. `scripts/deploy.sh` downloads them for the local network and stops if the hash is not the expected one.

| Contract | Wasm hash |
|---|---|
| Account | `c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1` |
| Signature verifier | `e63a030d0f1a1481e36059a4837c433083b33e704c1f9625b7314795b6d72b76` |

That account hash is version 0.8.0, as [the list of builds of Smart Account Kit](https://github.com/stellar/smart-account-kit/blob/main/docs/deployments-stellar-accounts-0.8-2026-10-25.md) shows. It already has the fix for [a published security advisory](https://github.com/OpenZeppelin/stellar-contracts/security/advisories/GHSA-jpg9-m7w4-c7wc) about accounts that accept another account or contract as a signer. Our page opens each account with one fingerprint key and adds no other signer.

**Fonts.** Jost for the name and Space Grotesk for titles. Both are under the SIL Open Font License 1.1 and their license files are next to them in `web/public/fonts`. The rest of the text uses Arial, which comes with the device.

Tools used only to build and test: Vite, TypeScript, Vitest, Playwright, @x402/fetch, jsQR and the Stellar CLI.
