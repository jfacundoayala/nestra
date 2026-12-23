import { Keypair, nativeToScVal, xdr } from '@stellar/stellar-sdk'
import { GAP, SHEET, type Placed, type Problem } from '../layout/pack'
import { net, read, u32 } from './client'

/** Error numbers of the contract. */
const PROBLEMS: Record<string, Problem> = { 121: 'outside', 122: 'overlap' }

/** The contract itself checks the cutting plan. It only answers: nothing is sent and nothing is paid. */
export async function checkLayout(placed: Placed[]): Promise<Problem | undefined> {
  const pieces = placed.map(({ w, h }) => nativeToScVal({ h, w }, { type: { h: ['symbol', 'u32'], w: ['symbol', 'u32'] } }))
  const plan = placed.map(({ x, y }) => nativeToScVal({ rotated: false, x, y }, { type: { rotated: ['symbol', 'bool'], x: ['symbol', 'u32'], y: ['symbol', 'u32'] } }))
  try {
    await read(Keypair.random().publicKey(), { contract: net.nestra, method: 'check_layout', args: [u32(SHEET.w), u32(SHEET.h), u32(GAP), xdr.ScVal.scvVec(pieces), xdr.ScVal.scvVec(plan)] })
  } catch (error) {
    const problem = PROBLEMS[/Error\(Contract, #(\d+)\)/.exec(String((error as Error).cause))?.[1] ?? '']
    if (!problem) throw error
    return problem
  }
}
