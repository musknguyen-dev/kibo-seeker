import { describe, expect, it } from 'vitest'
import { dayPart, marketBrief, walletCheckup, weeklyDigest } from '../kibo-insights'

const coin = (id: string, ch: number, spark?: number[]) => ({ id, symbol: id.slice(0, 3), name: id, image: '', current_price: 1, price_change_percentage_24h: ch, sparkline_in_7d: spark ? { price: spark } : undefined })

describe('marketBrief', () => {
  it('reads the mood and the movers', () => {
    const b = marketBrief([coin('solana', 6), coin('bonk', 8, [1, 2]), coin('jup', 5), coin('usd', 0.1)])!
    expect(b.mood).toBe('rally')
    expect(b.best?.id).toBe('bonk')
    expect(b.worst?.id).toBe('usd')
    expect(b.sol?.id).toBe('solana')
    expect(b.weekLeader?.coin.id).toBe('bonk')
    expect(marketBrief([coin('a', 0.2), coin('b', -0.3)])!.mood).toBe('calm')
    expect(marketBrief([coin('a', -2), coin('b', -3), coin('c', -1.5)])!.mood).toBe('down')
    expect(marketBrief([])).toBeNull()
  })
})

describe('walletCheckup', () => {
  const h = (symbol: string, usd: number, verified = true, mint = symbol) => ({ symbol, usd, verified, mint, change24h: 0 })
  it('flags concentration, missing stables and unknown tokens', () => {
    const c = walletCheckup([h('SOL', 95, true, 'SOL'), h('XYZ', 5, false)], 0, 1)
    expect(c.tips).toEqual(expect.arrayContaining(['concentrated', 'noStable', 'unverified']))
    expect(c.score).toBeLessThan(60)
  })
  it('scores a balanced wallet well, and handles an empty one', () => {
    const c = walletCheckup([h('SOL', 40, true, 'SOL'), h('USDC', 30), h('JUP', 30)], 1, 2)
    expect(c.tips).toEqual(['diversified'])
    expect(c.grade === 'great' || c.grade === 'good').toBe(true)
    expect(walletCheckup([], 0).grade).toBe('empty')
    expect(walletCheckup([h('SOL', 50, true, 'SOL'), h('USDC', 50)], 0, 0.001).tips).toContain('feesLow')
  })
})

describe('weeklyDigest', () => {
  it('counts only the last 7 days', () => {
    const now = Date.UTC(2026, 11, 6, 12)
    const a = (kind: any, sol: number, daysAgo: number) => ({ signature: `${kind}${daysAgo}`, time: now - daysAgo * 86_400_000, kind, sol, fee: 0.000005, tokens: [] })
    const d = weeklyDigest([a('send', -0.2, 1), a('receive', 0.5, 2), a('swap', 0, 2), a('send', -1, 10)], now)
    expect(d.count).toBe(3)
    expect(d.sends).toBe(1)
    expect(d.solIn).toBeCloseTo(0.5)
    expect(d.solOut).toBeCloseTo(0.2)
    expect(d.activeDays).toBe(2)
    expect(d.biggest?.kind).toBe('receive')
    expect(weeklyDigest([], now).quiet).toBe(true)
  })
})

it('dayPart', () => {
  expect(dayPart(new Date(2026, 0, 1, 8))).toBe('morning')
  expect(dayPart(new Date(2026, 0, 1, 23))).toBe('night')
})
