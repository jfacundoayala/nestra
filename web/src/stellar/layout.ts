import { Keypair, nativeToScVal, xdr } from '@stellar/stellar-sdk'
import { GAP, SHEET, type Placed, type Problem, type Size } from '../layout/pack'
import { net, read, u32, type Call } from './client'

/** Error numbers of the contract. */
const PROBLEMS: Record<string, Problem> = { 120: 'mismatch', 121: 'outside', 122: 'overlap' }

/** `check_layout` for these pieces where they are. A turned piece already comes with its sides swapped. */
export function layoutCall(placed: Placed[], sheet: Size = SHEET): Call {
  const pieces = placed.map(({ w, h }) => nativeToScVal({ h, w }, { type: { h: ['symbol', 'u32'], w: ['symbol', 'u32'] } }))
  const plan = placed.map(({ x, y }) => nativeToScVal({ rotated: false, x, y }, { type: { rotated: ['symbol', 'bool'], x: ['symbol', 'u32'], y: ['symbol', 'u32'] } }))
  return { contract: net.nestra, method: 'check_layout', args: [u32(sheet.w), u32(sheet.h), u32(GAP), xdr.ScVal.scvVec(pieces), xdr.ScVal.scvVec(plan)] }
}

/** The contract itself checks the cutting plan. It only answers: nothing is sent and nothing is paid. */
export async function checkLayout(placed: Placed[]): Promise<Problem | undefined> {
  try {
    await read(Keypair.random().publicKey(), layoutCall(placed))
  } catch (error) {
    const problem = PROBLEMS[/Error\(Contract, #(\d+)\)/.exec(String((error as Error).cause))?.[1] ?? '']
    if (!problem) throw error
    return problem
  }
}
