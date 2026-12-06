import { Address } from '@solana/kit'
import { api } from '@/lib/api'
import type { PricedHolding } from '@/lib/hooks'
import { accountExists, ataRentLamports, buildTransaction, confirm, sendInstructions, simulate, Simulation } from '@/lib/solana/tx'

type Rpc = any
export type Priority = 'auto' | 'none' | 'fast'

export type PreparedTransfer = {
  wireB64: string
  wire: Uint8Array
  fee: bigint
  rent: bigint
  sim: Simulation
  to: Address
  raw: bigint
  token: PricedHolding
}

/**
 * Builds a SOL / SPL transfer and test-runs it before anything is signed.
 * The compute limit is sized from the test run (+20%), so fees stay low and accurate.
 */
export async function prepareTransfer(rpc: Rpc, p: { owner: Address; to: Address; token: PricedHolding; raw: bigint; priority: Priority }): Promise<PreparedTransfer> {
  const built = await sendInstructions({ owner: p.owner, to: p.to, token: p.token, amount: p.raw })
  let rent = 0n
  if (built.destAta && !(await accountExists(rpc, built.destAta))) rent = await ataRentLamports(rpc)
  const micro = p.priority === 'none' ? 0n : p.priority === 'fast' ? 50_000n : 5_000n
  const draft = await buildTransaction(rpc, p.owner, built.instructions, { microLamports: micro })
  const watch = [p.owner, ...(built.sourceAta ? [built.sourceAta] : [])]
  const sim = await simulate(rpc, draft.base64, watch)
  const final = sim.ok && sim.unitsConsumed
    ? await buildTransaction(rpc, p.owner, built.instructions, { microLamports: micro, unitLimit: Math.ceil(sim.unitsConsumed * 1.2) + 300 })
    : draft
  return { wireB64: final.base64, wire: final.wire, fee: final.feeLamports, rent, sim, to: p.to, raw: p.raw, token: p.token }
}

export type TransferResult = { sig: string; status: 'confirmed' | 'finalized' | 'failed' | 'timeout' | 'pending'; xp?: number }

/** Wallet signs and sends; then we wait for confirmation and ask the server for the transfer XP. */
export async function submitTransfer(rpc: Rpc, signAndSend: (wire: Uint8Array) => Promise<string>, t: PreparedTransfer): Promise<TransferResult> {
  const sig = await signAndSend(t.wire)
  const status = await confirm(rpc, sig)
  let xp: number | undefined
  if (status === 'confirmed' || status === 'finalized') {
    xp = await api<{ xp?: number; credited?: boolean }>('/xp/transfer', { body: { signature: sig } })
      .then((r) => (r.credited ? r.xp : undefined))
      .catch(() => undefined)
  }
  return { sig, status, xp }
}

export const isRejection = (msg: string) => /declin|reject|cancel/i.test(msg)
