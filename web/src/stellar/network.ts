/** Where the contracts are published. Written by scripts/deploy.sh. */
export interface Network {
  network: string
  rpc: string
  passphrase: string
  friendbot: string
  explorer: string
  /** Stellar's public history, to find an account from another device. */
  history: string
  nestra: string
  demo: string
  /** Where orders paid with x402 come in. */
  gate: string
  /** Where a person sets a limit for their agent. */
  permit: string
  /** The USDC contract, and the account that issues that USDC. */
  usdc: string
  usdcIssuer: string
  /** Code of the accounts people make with their fingerprint, and the contract that checks it. */
  accountWasm: string
  fingerprintVerifier: string
}

const saved = import.meta.glob<Network>('../../../deployments/*.json', { eager: true, import: 'default' })
const name = import.meta.env.VITE_NETWORK ?? 'testnet'

/** `?simulation` in the address: the same demo without the network, for when it is down. */
export const simulated = typeof location !== 'undefined' && new URLSearchParams(location.search).has('simulation')

const published = saved[`../../../deployments/${name}.json`]
/** Without a deployment the demo still opens, as a simulation that says so. */
export const network: Network | undefined = simulated ? undefined : published
/** Somebody asked for the simulation, and the version on Stellar is one link away. */
export const realToo = simulated && !!published
