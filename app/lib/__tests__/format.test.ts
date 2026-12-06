import { describe, expect, it } from 'vitest'
import { fromRawUnits, toRawUnits } from '../format'

describe('toRawUnits', () => {
  it('converts decimals exactly, without float rounding', () => {
    expect(toRawUnits('0.1', 9)).toBe(100_000_000n)
    expect(toRawUnits('1.000000001', 9)).toBe(1_000_000_001n)
    expect(toRawUnits('0,5', 6)).toBe(500_000n)
    expect(toRawUnits('123', 0)).toBe(123n)
  })
  it('rejects bad input and too many decimals', () => {
    expect(toRawUnits('', 9)).toBeNull()
    expect(toRawUnits('.', 9)).toBeNull()
    expect(toRawUnits('1.2.3', 9)).toBeNull()
    expect(toRawUnits('-1', 9)).toBeNull()
    expect(toRawUnits('0.1234567', 6)).toBeNull()
    expect(toRawUnits('1e5', 6)).toBeNull()
  })
  it('round-trips with fromRawUnits', () => {
    for (const s of ['0.5', '12.000001', '1000000']) expect(fromRawUnits(toRawUnits(s, 6)!, 6)).toBe(s)
  })
})
