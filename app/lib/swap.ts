import { Address, getCompiledTransactionMessageDecoder, getTransactionDecoder } from '@solana/kit'
import { fromUint8Array, toUint8Array } from 'js-base64'
import { api } from '@/lib/api'
import i18n from '@/i18n'
import { simulate } from '@/lib/solana/tx'

type Rpc = any

export type JupOrder = {
  requestId: string
  transaction: string | null // base64 unsigned tx, null when Jupiter can't build one (e.g. not enough balance)
  inAmount: string
  outAmount: string
  priceImpactPct?: string
  slippageBps?: number
  errorMessage?: string
}

export async function getOrder(p: { inputMint: string; outputMint: string; amount: bigint; taker: string; slippageBps: number }) {
  return api<JupOrder>('/swap/order', { body: { inputMint: p.inputMint, outputMint: p.outputMint, amount: p.amount.toString(), taker: p.taker, slippageBps: p.slippageBps } })
}

export type SwapCheck = { ok: true; wire: Uint8Array } | { ok: false; reason: string }

/**
 * Never let the wallet sign a swap transaction we haven't checked:
 * 1. it decodes, 2. the user is the fee payer (no one else can make the user pay for a different tx),
 * 3. a test run on the RPC succeeds, 4. price impact is within the hard cap.
 */
export async function verifyOrder(rpc: Rpc, order: JupOrder, owner: Address, maxImpactPct = 10): Promise<SwapCheck> {
  if (!order.transaction) return { ok: false, reason: order.errorMessage ?? i18n.t('swap.check.noBuild') }
  const wire = toUint8Array(order.transaction)
  let feePayer: string
  try {
    const tx = getTransactionDecoder().decode(wire)
    const msg = getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
    feePayer = msg.staticAccounts[0]
  } catch {
    return { ok: false, reason: i18n.t('swap.check.unreadable') }
  }
  if (feePayer !== owner) return { ok: false, reason: i18n.t('swap.check.notPayer') }
  const impact = Math.abs(Number(order.priceImpactPct ?? 0)) * 100
  if (impact > maxImpactPct) return { ok: false, reason: i18n.t('swap.check.impact', { pct: impact.toFixed(1), max: maxImpactPct }) }
  const sim = await simulate(rpc, order.transaction, [owner])
  if (!sim.ok) return { ok: false, reason: sim.error ?? i18n.t('swap.check.simFail') }
  return { ok: true, wire }
}

export async function executeSigned(order: JupOrder, signed: Uint8Array) {
  return api<{ status: string; signature?: string; error?: string }>('/swap/execute', {
    body: { requestId: order.requestId, signedTransaction: fromUint8Array(signed) },
    timeoutMs: 60000,
  })
}

/** Same safety checks for any third-party transaction (e.g. a LI.FI bridge): decodes, user pays the fee, test run passes. */
export async function verifyTransaction(rpc: Rpc, base64: string, owner: Address): Promise<SwapCheck> {
  const wire = toUint8Array(base64)
  try {
    const tx = getTransactionDecoder().decode(wire)
    const msg = getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
    if (msg.staticAccounts[0] !== owner) return { ok: false, reason: i18n.t('swap.check.txNotPayer') }
  } catch {
    return { ok: false, reason: i18n.t('swap.check.txUnreadable') }
  }
  const sim = await simulate(rpc, base64, [owner])
  if (!sim.ok) return { ok: false, reason: sim.error ?? i18n.t('swap.check.txSimFail') }
  return { ok: true, wire }
}
