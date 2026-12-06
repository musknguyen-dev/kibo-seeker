import { describe, expect, it } from 'vitest'
import { FAUCET_LAMPORTS, transferData } from '../src/routes/faucet'

describe('faucet transfer encoding', () => {
  it('encodes a System Program Transfer (index 2, u64 LE lamports)', () => {
    const d = transferData(FAUCET_LAMPORTS)
    expect(d.length).toBe(12)
    expect([...d.slice(0, 4)]).toEqual([2, 0, 0, 0])
    expect(new DataView(d.buffer).getBigUint64(4, true)).toBe(100_000_000n)
  })
})
