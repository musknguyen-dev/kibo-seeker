import { Address, getCompiledTransactionMessageDecoder, getTransactionDecoder } from '@solana/kit'

type Rpc = any

/** The recent blockhash a wire transaction was built with (unique enough to find it again on chain). */
export function wireBlockhash(wire: Uint8Array): string | null {
  try {
    const tx = getTransactionDecoder().decode(wire)
    const msg = getCompiledTransactionMessageDecoder().decode(tx.messageBytes) as { lifetimeToken?: string }
    return msg.lifetimeToken ?? null
  } catch {
    return null
  }
}

/** Pure matcher: the first signature whose transaction used `blockhash`. */
export function pickByBlockhash(rows: { signature: string; blockhash?: string | null; err?: unknown }[], blockhash: string): string | null {
  return rows.find((r) => r.blockhash === blockhash && !r.err)?.signature ?? null
}

/**
 * Some wallets (the MWA Fake Wallet, flaky networks) report a send as failed even though the transaction landed.
 * Look for it on chain: recent signatures of the fee payer whose transaction carries the same blockhash.
 * Returns the signature if found within `timeoutMs`, else null. Read-only, never re-sends anything.
 */
export async function findLandedSignature(rpc: Rpc, payer: Address, wire: Uint8Array, timeoutMs = 20_000): Promise<string | null> {
  const blockhash = wireBlockhash(wire)
  if (!blockhash) return null
  const seen = new Map<string, string | null>()
  const end = Date.now() + timeoutMs
  while (Date.now() < end) {
    try {
      const sigs: { signature: string; err: unknown }[] = await rpc.getSignaturesForAddress(payer, { limit: 8, commitment: 'confirmed' }).send()
      const rows = []
      for (const s of sigs) {
        if (!seen.has(s.signature)) {
          const tx = await rpc
            .getTransaction(s.signature, { encoding: 'json', maxSupportedTransactionVersion: 0, commitment: 'confirmed' })
            .send()
            .catch(() => null)
          seen.set(s.signature, tx?.transaction?.message?.recentBlockhash ?? null)
        }
        rows.push({ signature: s.signature, blockhash: seen.get(s.signature), err: s.err })
      }
      const hit = pickByBlockhash(rows, blockhash)
      if (hit) return hit
    } catch {
      // RPC hiccup: try again until the deadline
    }
    await new Promise((r) => setTimeout(r, 2_000))
  }
  return null
}
