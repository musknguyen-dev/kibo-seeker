import { describe, expect, it } from 'vitest'
import { crossed, type PriceAlert } from '../alerts-core'

const a = (kind: 'above' | 'below', price: number, extra: Partial<PriceAlert> = {}): PriceAlert => ({ id: kind + price, coinId: 'solana', symbol: 'SOL', kind, price, createdAt: 0, ...extra })

describe('price alerts', () => {
  it('fires when the price crosses the target, in the right direction only', () => {
    expect(crossed([a('above', 150)], { solana: 151 })).toHaveLength(1)
    expect(crossed([a('above', 150)], { solana: 149 })).toHaveLength(0)
    expect(crossed([a('below', 100)], { solana: 99.5 })).toHaveLength(1)
    expect(crossed([a('below', 100)], { solana: 101 })).toHaveLength(0)
  })
  it('skips alerts already fired and coins without a price', () => {
    expect(crossed([a('above', 150, { firedAt: 1 })], { solana: 200 })).toHaveLength(0)
    expect(crossed([a('above', 150)], {})).toHaveLength(0)
  })
})
