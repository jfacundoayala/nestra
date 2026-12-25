import type { ReactNode } from 'react'
import { txLink } from '../purchase/proof'
import { network } from '../stellar/network'

/** The public page of a transaction. Nothing when there is none, as in the simulation. */
export function TxLink({ hash, children }: { hash?: string; children: ReactNode }) {
  const link = txLink(network?.explorer, hash)
  return link && <a href={link} target="_blank" rel="noreferrer">{children} ↗</a>
}
