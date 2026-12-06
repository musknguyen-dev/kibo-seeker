import { isAddress } from '@solana/kit'
import i18n from '@/i18n'

// Solana Pay "transfer request" links: solana:<recipient>?amount=<decimal>&spl-token=<mint>&label=..&message=..&memo=..
// Spec: https://docs.solanapay.com/spec. We only accept transfer requests (not transaction-request https links).

export type PayRequest = {
  recipient: string
  amount?: string // decimal string in token units, validated
  splToken?: string
  label?: string
  message?: string
  memo?: string
}

export type QrContent =
  | { kind: 'pay'; request: PayRequest } // solana: URI
  | { kind: 'address'; address: string } // bare base58 address: wallet or token mint (caller decides)
  | { kind: 'unsupported'; reason: string }

// Reasons are shown to the user, so they're translated when parseQr runs (never at import).
const bad = (k: string) => i18n.t(`payLink.${k}`)

const AMOUNT_RE = /^(?:0|[1-9]\d{0,15})(?:\.\d{1,12})?$/

export function parseQr(data: string): QrContent {
  const s = (data ?? '').trim()
  if (!s) return { kind: 'unsupported', reason: bad('empty') }
  if (isAddress(s)) return { kind: 'address', address: s }
  if (!/^solana:/i.test(s)) {
    if (/^0x[0-9a-fA-F]{40}$/.test(s)) return { kind: 'unsupported', reason: bad('eth') }
    if (/^https?:\/\//i.test(s)) return { kind: 'unsupported', reason: bad('web') }
    return { kind: 'unsupported', reason: bad('notSolana') }
  }
  const body = s.slice('solana:'.length)
  const [path, query = ''] = body.split('?', 2)
  let recipient: string
  try {
    recipient = decodeURIComponent(path)
  } catch {
    return { kind: 'unsupported', reason: bad('broken') }
  }
  if (/^https?:/i.test(recipient)) return { kind: 'unsupported', reason: bad('txRequest') }
  if (!isAddress(recipient)) return { kind: 'unsupported', reason: bad('badRecipient') }
  const params = new URLSearchParams(query)
  const req: PayRequest = { recipient }
  const amount = params.get('amount')
  if (amount !== null) {
    if (!AMOUNT_RE.test(amount) || Number(amount) <= 0) return { kind: 'unsupported', reason: bad('badAmount') }
    req.amount = amount
  }
  const spl = params.get('spl-token')
  if (spl !== null) {
    if (!isAddress(spl)) return { kind: 'unsupported', reason: bad('badToken') }
    req.splToken = spl
  }
  for (const k of ['label', 'message', 'memo'] as const) {
    const v = params.get(k)
    if (v) req[k] = v.slice(0, 120)
  }
  return { kind: 'pay', request: req }
}

/** Builds a Solana Pay transfer request link (what Receive shows as a QR). */
export function buildPayUrl(r: PayRequest): string {
  const q = new URLSearchParams()
  if (r.amount) q.set('amount', r.amount)
  if (r.splToken) q.set('spl-token', r.splToken)
  if (r.label) q.set('label', r.label)
  if (r.message) q.set('message', r.message)
  const qs = q.toString()
  return `solana:${r.recipient}${qs ? `?${qs}` : ''}`
}
