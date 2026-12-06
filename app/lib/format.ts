import i18n from '@/i18n'

export const usd = (v: number) =>
  '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const price = (p: number) =>
  p >= 1 ? usd(p) : p >= 0.01 ? '$' + p.toFixed(4) : p > 0 ? '$' + p.toPrecision(3) : '$0'

export const pct = (p: number, digits = 2) => `${p >= 0 ? '+' : ''}${p.toFixed(digits)}%`

export const amount = (n: number, symbol?: string) => {
  const s =
    n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n.toLocaleString('en-US', { maximumFractionDigits: n < 1 ? 6 : 4 })
  return symbol ? `${s} ${symbol}` : s
}

export const short = (a: string, n = 4) => (a.length > 2 * n + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a)

/** Parses a user-typed decimal string into raw integer units without floating point errors. */
export function toRawUnits(input: string, decimals: number): bigint | null {
  const s = input.trim().replace(',', '.')
  if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') return null
  const [whole, frac = ''] = s.split('.')
  if (frac.length > decimals) return null
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0')
}

export function fromRawUnits(raw: bigint, decimals: number): string {
  const neg = raw < 0n
  const v = neg ? -raw : raw
  const base = 10n ** BigInt(decimals)
  const whole = v / base
  const frac = (v % base).toString().padStart(decimals, '0').replace(/0+$/, '')
  return `${neg ? '-' : ''}${whole}${frac ? '.' + frac : ''}`
}

export const timeAgo = (ms: number) => {
  const s = Math.max(1, Math.round((Date.now() - ms) / 1000))
  if (s < 60) return i18n.t('time.s', { n: s })
  if (s < 3600) return i18n.t('time.m', { n: Math.round(s / 60) })
  if (s < 86400) return i18n.t('time.h', { n: Math.round(s / 3600) })
  return i18n.t('time.d', { n: Math.round(s / 86400) })
}
