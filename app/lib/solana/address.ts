import { Address, isAddress, isOffCurveAddress } from '@solana/kit'

export type AddressCheck =
  | { ok: false; reason: 'empty' | 'invalid' | 'self' }
  | { ok: true; address: Address; warnings: AddressWarning[] }

export type AddressWarning =
  | { kind: 'first_time' }
  | { kind: 'off_curve' } // a program-derived address: usually not a personal wallet
  | { kind: 'look_alike'; label: string; known: string } // address-poisoning pattern

/**
 * Validates a recipient before a send. Never auto-corrects. Warnings are shown to the user
 * and require an explicit extra confirmation.
 */
export function checkRecipient(input: string, opts: { self: string; book: { address: string; label: string }[]; history: string[] }): AddressCheck {
  const value = input.trim()
  if (!value) return { ok: false, reason: 'empty' }
  if (!isAddress(value)) return { ok: false, reason: 'invalid' }
  if (value === opts.self) return { ok: false, reason: 'self' }
  const warnings: AddressWarning[] = []
  const known = opts.book.some((b) => b.address === value) || opts.history.includes(value)
  if (!known) warnings.push({ kind: 'first_time' })
  if (isOffCurveAddress(value as Address)) warnings.push({ kind: 'off_curve' })
  for (const b of opts.book) {
    if (b.address !== value && looksAlike(b.address, value)) warnings.push({ kind: 'look_alike', label: b.label, known: b.address })
  }
  return { ok: true, address: value as Address, warnings }
}

/** Same first 4 and last 4 characters but a different address: the classic poisoning trick. */
export function looksAlike(a: string, b: string) {
  return a !== b && a.slice(0, 4) === b.slice(0, 4) && a.slice(-4) === b.slice(-4)
}

/** Pull a Solana address out of a QR payload: plain address or solana: URI (Solana Pay). */
export function parseQrAddress(data: string): string | null {
  const s = data.trim()
  const m = /^solana:([1-9A-HJ-NP-Za-km-z]{32,44})/.exec(s)
  const cand = m ? m[1] : s
  return isAddress(cand) ? cand : null
}
