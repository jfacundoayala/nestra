import { Keypair, type xdr } from '@stellar/stellar-sdk'
import { fund, net, read, send, u32, type Call } from '../src/stellar/client'
import type { Campaign } from '../src/stellar/contract'
import { refused } from '../src/stellar/refused'
import { limit } from './limit'

/**
 * The server's own account and what it asks and sends on the network. All that
 * the door for agents keeps in memory is here: the key, the queue, the open
 * purchase and the count of requests. A server that starts has them new.
 */
/** Pays the network fees and nothing else. A new one each time, with test XLM. */
export const secret = Keypair.random().secret()
export const payer = Keypair.fromSecret(secret)
/** The purchase with an open spot that agents see. When it fills up, there is another. */
export const kept: { open?: number } = {}
/** Reading the list and the orders costs questions to the network, so nobody may ask without end. */
export const mayAsk = limit(120, 1200, 60_000)

export const ask = <T>(contract: string, method: string, ...args: xdr.ScVal[]) => read<T>(payer.publicKey(), { contract, method, args })
export const campaignOf = (purchase: number) => ask<Campaign>(net.nestra, 'get', u32(purchase)).catch(refused(undefined))

/** Fails when the work takes longer than this. The work itself goes on: nobody can take back what was sent. */
export function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let clock: Parameters<typeof clearTimeout>[0]
  const late = new Promise<never>((_, fail) => { clock = setTimeout(() => fail(new Error(`no answer in ${ms / 1000} s`)), ms) })
  return Promise.race([work, late]).finally(() => clearTimeout(clock))
}

// One step at a time: everything is signed by the same account.
let line: Promise<unknown> = Promise.resolve()
export function inLine<T>(work: () => Promise<T>): Promise<T> {
  const mine = line.then(work)
  line = mine.catch(() => {})
  return mine
}

/** A server that has just started has no XLM yet. */
export const act = (call: Call) => inLine(async () => {
  await fund(payer.publicKey())
  return send(payer, call)
})
