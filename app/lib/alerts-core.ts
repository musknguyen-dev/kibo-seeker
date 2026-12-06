// Pure price-alert logic (no native modules), shared by the alert store and tests.

export type PriceAlert = {
  id: string
  coinId: string // CoinGecko id
  symbol: string
  logo?: string
  kind: 'above' | 'below'
  price: number
  createdAt: number
  firedAt?: number
  firedPrice?: number
}
/** Alerts that are armed and whose condition is met by these prices (pure; tested). */
export function crossed(alerts: PriceAlert[], prices: Record<string, number>): { alert: PriceAlert; price: number }[] {
  const out: { alert: PriceAlert; price: number }[] = []
  for (const a of alerts) {
    if (a.firedAt) continue
    const p = prices[a.coinId]
    if (p == null || !Number.isFinite(p)) continue
    if ((a.kind === 'above' && p >= a.price) || (a.kind === 'below' && p <= a.price)) out.push({ alert: a, price: p })
  }
  return out
}

