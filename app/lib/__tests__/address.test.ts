import { describe, expect, it } from 'vitest'
import { checkRecipient, looksAlike, parseQrAddress } from '../solana/address'

const A = 'GsbwXfJraMomNxBcjK9jJ3YuPBQTd7pTvbwEfJvvZoP1'
const B = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'
const SELF = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'

describe('checkRecipient', () => {
  it('rejects empty, invalid and own address', () => {
    expect(checkRecipient('', { self: SELF, book: [], history: [] })).toEqual({ ok: false, reason: 'empty' })
    expect(checkRecipient('not-an-address', { self: SELF, book: [], history: [] })).toEqual({ ok: false, reason: 'invalid' })
    expect(checkRecipient(SELF, { self: SELF, book: [], history: [] })).toEqual({ ok: false, reason: 'self' })
  })
  it('warns on first-time recipients but not known ones', () => {
    const fresh = checkRecipient(A, { self: SELF, book: [], history: [] })
    expect(fresh.ok && fresh.warnings.some((w) => w.kind === 'first_time')).toBe(true)
    const known = checkRecipient(A, { self: SELF, book: [{ address: A, label: 'Mom' }], history: [] })
    expect(known.ok && known.warnings.some((w) => w.kind === 'first_time')).toBe(false)
  })
  it('flags look-alike addresses (address poisoning)', () => {
    const fake = A.slice(0, 4) + B.slice(4, -4) + A.slice(-4)
    expect(looksAlike(A, fake)).toBe(true)
  })
})

describe('parseQrAddress', () => {
  it('accepts plain addresses and solana: URIs', () => {
    expect(parseQrAddress(A)).toBe(A)
    expect(parseQrAddress(`solana:${A}?amount=1`)).toBe(A)
    expect(parseQrAddress('https://evil.example')).toBeNull()
  })
})
