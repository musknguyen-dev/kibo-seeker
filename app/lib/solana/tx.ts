import {
  Address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createNoopSigner,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getTransactionEncoder,
  Instruction,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from '@solana/kit'
import { getSetComputeUnitLimitInstruction, getSetComputeUnitPriceInstruction } from '@solana-program/compute-budget'
import { getTransferSolInstruction } from '@solana-program/system'
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
} from '@solana-program/token'
import type { Holding } from './tokens'

type Rpc = any

export type BuiltTx = { wire: Uint8Array; base64: string; feeLamports: bigint }

/**
 * Builds an unsigned v0 transaction with the user as fee payer. Signing happens only in the wallet.
 * A compute-budget pair is prepended: a unit limit sized from simulation, and an optional priority price.
 */
export async function buildTransaction(rpc: Rpc, feePayer: Address, instructions: Instruction[], opts: { unitLimit?: number; microLamports?: bigint } = {}): Promise<BuiltTx> {
  // 'finalized': every RPC node (including the one the wallet sends through) already knows this blockhash;
  // a 'confirmed' one can be unknown to a lagging node and fail preflight with BlockhashNotFound.
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'finalized' }).send()
  const budget: Instruction[] = []
  if (opts.unitLimit) budget.push(getSetComputeUnitLimitInstruction({ units: opts.unitLimit }))
  if (opts.microLamports && opts.microLamports > 0n) budget.push(getSetComputeUnitPriceInstruction({ microLamports: opts.microLamports }))
  const tx = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions([...budget, ...instructions], m),
    compileTransaction,
  )
  const wire = new Uint8Array(getTransactionEncoder().encode(tx))
  const base64 = getBase64EncodedWireTransaction(tx)
  const fee = await rpc.getFeeForMessage(base64ToMessage(base64), { commitment: 'confirmed' }).send().catch(() => ({ value: null }))
  return { wire, base64, feeLamports: BigInt(fee.value ?? 5000) }
}

// getFeeForMessage wants the base64 *message*: drop the signature section of the wire transaction.
function base64ToMessage(b64: string): string {
  const bytes = Uint8Array.from(globalThis.atob(b64), (c) => c.charCodeAt(0))
  const sigCount = bytes[0] // compact-u16; < 128 signatures in practice
  const msg = bytes.slice(1 + sigCount * 64)
  let s = ''
  for (const b of msg) s += String.fromCharCode(b)
  return globalThis.btoa(s) as any
}

export type Simulation = {
  ok: boolean
  error?: string
  logs: string[]
  unitsConsumed?: number
  post: Record<string, { lamports: bigint; tokenAmount?: bigint } | null>
}

/** Runs the exact transaction on the RPC without signatures and reports the resulting balances of `watch` accounts. */
export async function simulate(rpc: Rpc, base64: string, watch: Address[] = []): Promise<Simulation> {
  const res = await rpc
    .simulateTransaction(base64, {
      encoding: 'base64',
      sigVerify: false,
      replaceRecentBlockhash: true,
      commitment: 'confirmed',
      accounts: watch.length ? { addresses: watch, encoding: 'jsonParsed' } : undefined,
    })
    .send()
  const v = res.value
  const post: Simulation['post'] = {}
  watch.forEach((a, i) => {
    const acc = v.accounts?.[i]
    if (!acc) return void (post[a] = null)
    const parsed = (acc.data as any)?.parsed?.info?.tokenAmount?.amount
    post[a] = { lamports: BigInt(acc.lamports), tokenAmount: parsed !== undefined ? BigInt(parsed) : undefined }
  })
  return {
    ok: !v.err,
    error: v.err ? humanizeSimError(v.err, v.logs ?? []) : undefined,
    logs: v.logs ?? [],
    unitsConsumed: v.unitsConsumed !== undefined ? Number(v.unitsConsumed) : undefined,
    post,
  }
}

function humanizeSimError(err: unknown, logs: string[]): string {
  const text = JSON.stringify(err, (_, x) => (typeof x === 'bigint' ? x.toString() : x))
  const joined = logs.join('\n')
  if (/insufficient lamports|InsufficientFundsForRent/i.test(joined + text)) return 'Not enough SOL to cover the amount, network fee and account rent.'
  if (/insufficient funds/i.test(joined)) return 'Not enough tokens for this amount.'
  if (/AccountNotFound/i.test(text)) return 'Your wallet has no SOL on this network yet.'
  return 'The network rejected this transaction in a test run, so it was not sent.'
}

// ---------- send ----------
export async function sendInstructions(p: { owner: Address; to: Address; token: Holding; amount: bigint }): Promise<{ instructions: Instruction[]; createsAta: boolean; destAta?: Address; sourceAta?: Address }> {
  const authority = createNoopSigner(p.owner)
  if (p.token.mint === 'SOL') {
    return { instructions: [getTransferSolInstruction({ source: authority, destination: p.to, amount: p.amount })], createsAta: false }
  }
  const tokenProgram = p.token.program!
  const mint = p.token.mint as Address
  const [sourceAta] = await findAssociatedTokenPda({ owner: p.owner, mint, tokenProgram })
  const [destAta] = await findAssociatedTokenPda({ owner: p.to, mint, tokenProgram })
  return {
    sourceAta,
    destAta,
    createsAta: true, // idempotent: a no-op if the recipient already has the account
    instructions: [
      getCreateAssociatedTokenIdempotentInstruction({ payer: authority, ata: destAta, owner: p.to, mint, tokenProgram }),
      // transferChecked pins mint + decimals, so a wrong-decimals amount can't slip through (works for Token and Token-2022).
      getTransferCheckedInstruction({ source: sourceAta, mint, destination: destAta, authority, amount: p.amount, decimals: p.token.decimals }, { programAddress: tokenProgram }),
    ],
  }
}

/** Rent for a new token account (165 bytes). Only charged if the recipient doesn't have one yet. */
export async function ataRentLamports(rpc: Rpc): Promise<bigint> {
  const v = await rpc.getMinimumBalanceForRentExemption(165n).send()
  return BigInt(v)
}

export async function accountExists(rpc: Rpc, a: Address): Promise<boolean> {
  const { value } = await rpc.getAccountInfo(a, { encoding: 'base64', commitment: 'confirmed' }).send()
  return !!value
}

/** Waits for confirmation by polling signature status (works on every RPC, no websockets needed). */
export async function confirm(rpc: Rpc, signature: string, timeoutMs = 60000): Promise<'confirmed' | 'finalized' | 'failed' | 'timeout'> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    // A network blip must not turn a sent payment into an error: keep polling until the deadline.
    const s = await rpc
      .getSignatureStatuses([signature])
      .send()
      .then((r: { value: ({ err?: unknown; confirmationStatus?: string } | null)[] }) => r.value[0])
      .catch(() => null)
    if (s?.err) return 'failed'
    if (s?.confirmationStatus === 'finalized') return 'finalized'
    if (s?.confirmationStatus === 'confirmed') return 'confirmed'
    await new Promise((r) => setTimeout(r, 1500))
  }
  return 'timeout'
}
