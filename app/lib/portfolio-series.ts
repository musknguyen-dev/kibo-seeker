// Portfolio value over time, built from what the app already loads: each token's 7-day hourly price
// (CoinGecko sparkline) times today's balance. No extra request. It shows how your current bag moved,
// which is what most wallets chart; past deposits / sends are not replayed.

export type Range = '24h' | '7d'
export type SeriesPoint = { t: number; v: number }

type HoldingLike = { ui: number; usd: number; spark?: number[] }

const HOUR = 3_600_000

export function portfolioSeries(holdings: HoldingLike[], range: Range, now = Date.now(), maxPoints = 90): SeriesPoint[] {
  const total = holdings.reduce((s, h) => s + h.usd, 0)
  const n = Math.max(0, ...holdings.map((h) => h.spark?.length ?? 0))
  if (!n || total <= 0) return []
  const raw: number[] = []
  for (let j = 0; j < n; j++) {
    let v = 0
    for (const h of holdings) {
      const s = h.spark
      if (s && s.length) {
        const k = s.length - n + j // align every sparkline on its last point (= now)
        v += h.ui * (s[k < 0 ? 0 : k] ?? 0)
      } else v += h.usd // no price history (e.g. KIBO): count it flat
    }
    raw.push(v)
  }
  raw.push(total) // end exactly on the balance shown above the chart
  const span = range === '24h' ? 25 : raw.length
  const cut = raw.slice(-span)
  // hourly points; the sparkline ends ~now, so point i is (len-1-i) hours ago
  const pts = cut.map((v, i) => ({ t: now - (cut.length - 1 - i) * HOUR, v }))
  if (pts.length <= maxPoints) return pts
  // even downsample, always keeping the last point
  const step = (pts.length - 1) / (maxPoints - 1)
  return Array.from({ length: maxPoints }, (_, i) => pts[Math.round(i * step)])
}

/** Smooth SVG path through the points (monotone cubic, so it never overshoots above a peak or below a dip). */
export function smoothPath(xy: [number, number][]): string {
  const n = xy.length
  if (!n) return ''
  if (n === 1) return `M${xy[0][0]},${xy[0][1]}`
  const dx: number[] = []
  const m: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx.push(xy[i + 1][0] - xy[i][0])
    m.push((xy[i + 1][1] - xy[i][1]) / (dx[i] || 1))
  }
  const tg: number[] = [m[0]]
  for (let i = 1; i < n - 1; i++) tg.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2)
  tg.push(m[n - 2])
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      tg[i] = 0
      tg[i + 1] = 0
      continue
    }
    const a = tg[i] / m[i]
    const b = tg[i + 1] / m[i]
    const h = a * a + b * b
    if (h > 9) {
      const k = 3 / Math.sqrt(h)
      tg[i] = k * a * m[i]
      tg[i + 1] = k * b * m[i]
    }
  }
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = xy[i]
    const [x1, y1] = xy[i + 1]
    const c = dx[i] / 3
    d += `C${(x0 + c).toFixed(1)},${(y0 + tg[i] * c).toFixed(1)} ${(x1 - c).toFixed(1)},${(y1 - tg[i + 1] * c).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`
  }
  return d
}
