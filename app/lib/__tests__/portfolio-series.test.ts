import { describe, expect, it } from 'vitest'
import { portfolioSeries, smoothPath } from '../portfolio-series'

const spark = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i))

describe('portfolioSeries', () => {
  it('values the current balance at each past hourly price and ends on the live total', () => {
    const h = [{ ui: 2, usd: 2 * 110, spark: spark(168, (i) => 100 + i * 0.05) }]
    const s = portfolioSeries(h, '7d', 1_000_000_000, 500)
    expect(s.length).toBe(169)
    expect(s[0].v).toBeCloseTo(200)
    expect(s[s.length - 1].v).toBe(220)
    expect(s[s.length - 1].t).toBe(1_000_000_000)
  })
  it('24h keeps the last 25 points; tokens without history count flat', () => {
    const h = [{ ui: 1, usd: 50, spark: spark(168, () => 50) }, { ui: 1000, usd: 5 }]
    const s = portfolioSeries(h, '24h')
    expect(s.length).toBe(25)
    expect(s.every((p) => Math.abs(p.v - 55) < 1e-9)).toBe(true)
  })
  it('downsamples long ranges and returns nothing for an empty wallet', () => {
    expect(portfolioSeries([{ ui: 1, usd: 1, spark: spark(168, () => 1) }], '7d').length).toBe(90)
    expect(portfolioSeries([{ ui: 0, usd: 0, spark: spark(168, () => 1) }], '7d')).toEqual([])
  })
})

describe('smoothPath', () => {
  it('starts at the first point and ends at the last', () => {
    const d = smoothPath([[0, 10], [5, 0], [10, 5]])
    expect(d.startsWith('M0.0,10.0')).toBe(true)
    expect(d.endsWith('10.0,5.0')).toBe(true)
  })
})
