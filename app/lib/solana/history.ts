import { Address, Signature } from '@solana/kit'

type Rpc = any

export type Activity = {
  signature: string
  time: number // ms
  kind: 'send' | 'receive' | 'swap' | 'reward' | 'other' | 'failed'
  sol: number // net SOL change for the owner (fee excluded for clarity, shown separately)
  fee: number
  tokens: { mint: string; delta: number }[] // net token changes for the owner
  counterparty?: string
}

/**
 * Reads recent activity from plain RPC (no indexer needed) and classifies it from balance changes,
 * which is robust for any program: we only report what actually changed in the owner's accounts.
 */
export async function fetchActivity(rpc: Rpc, owner: Address, limit = 20): Promise<Activity[]> {
  const sigs: any[] = await rpc.getSignaturesForAddress(owner, { limit, commitment: 'confirmed' }).send()
  const txs = await Promise.all(
    sigs.map((s) =>
      rpc
        .getTransaction(s.signature as Signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' })
        .send()
        .catch(() => null),
    ),
  )
  return sigs.map((s, i) => classify(owner, s, txs[i]))
}

function classify(owner: string, sig: any, tx: any): Activity {
  const base: Activity = { signature: sig.signature, time: Number(sig.blockTime ?? 0) * 1000, kind: 'other', sol: 0, fee: 0, tokens: [] }
  if (sig.err) return { ...base, kind: 'failed' }
  if (!tx?.meta) return base
  const keys: string[] = tx.transaction.message.accountKeys.map((k: any) => (typeof k === 'string' ? k : k.pubkey))
  const idx = keys.indexOf(owner)
  const feePayer = keys[0] === owner
  const fee = feePayer ? Number(tx.meta.fee) / 1e9 : 0
  const sol = idx >= 0 ? (Number(tx.meta.postBalances[idx]) - Number(tx.meta.preBalances[idx])) / 1e9 + fee : 0
  const deltas = new Map<string, number>()
  for (const b of tx.meta.preTokenBalances ?? []) if (b.owner === owner) deltas.set(b.mint, (deltas.get(b.mint) ?? 0) - Number(b.uiTokenAmount.uiAmountString ?? 0))
  for (const b of tx.meta.postTokenBalances ?? []) if (b.owner === owner) deltas.set(b.mint, (deltas.get(b.mint) ?? 0) + Number(b.uiTokenAmount.uiAmountString ?? 0))
  const tokens = [...deltas].filter(([, d]) => Math.abs(d) > 1e-12).map(([mint, delta]) => ({ mint, delta }))
  const changes = [...tokens.map((t) => t.delta), Math.abs(sol) > 1e-9 ? sol : 0].filter((d) => d !== 0)
  const hasIn = changes.some((d) => d > 0)
  const hasOut = changes.some((d) => d < 0)
  let kind: Activity['kind'] = 'other'
  if (hasIn && hasOut) kind = 'swap'
  else if (hasIn) kind = feePayer ? 'reward' : 'receive'
  else if (hasOut) kind = 'send'
  // counterparty: first other signer/writable account that gained SOL or tokens
  const counterparty = keys.find((k, j) => k !== owner && j > 0 && Number(tx.meta.postBalances[j]) > Number(tx.meta.preBalances[j]))
  return { ...base, kind, sol, fee, tokens, counterparty }
}
