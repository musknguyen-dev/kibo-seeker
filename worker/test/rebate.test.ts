import { describe, expect, it } from 'vitest';
import { computeRebate, grossReferralFee, netReferralFee } from '../src/lib/rebate';
import { rebateTier } from '../src/lib/game';

describe('rebate math', () => {
  it('0.5% gross fee, Jupiter keeps 20% -> Kibo nets 0.4%', () => {
    const amount = 1_000_000_000n; // 1 SOL in lamports
    const gross = grossReferralFee(amount);
    expect(gross).toBe(5_000_000n);
    expect(netReferralFee(gross)).toBe(4_000_000n);
  });

  it('rebate is computed on the fee actually received', () => {
    const received = 4_000_000n;
    expect(computeRebate(received, rebateTier(1))).toBe(0n);
    expect(computeRebate(received, rebateTier(5))).toBe(1_000_000n);
    expect(computeRebate(received, rebateTier(10))).toBe(2_000_000n);
    expect(computeRebate(received, rebateTier(15))).toBe(3_000_000n);
    expect(computeRebate(received, rebateTier(20))).toBe(4_000_000n);
  });

  it('never exceeds what Kibo received (100% tier is break-even)', () => {
    for (const fee of [0n, 1n, 3n, 999n, 123_456_789n]) {
      expect(computeRebate(fee, 100)).toBeLessThanOrEqual(fee);
    }
  });

  it('rounds down and honours a cap', () => {
    expect(computeRebate(3n, 25)).toBe(0n);
    expect(computeRebate(7n, 50)).toBe(3n);
    expect(computeRebate(4_000_000n, 100, 1_500_000n)).toBe(1_500_000n);
  });

  it('rejects bad input', () => {
    expect(() => computeRebate(10n, 101)).toThrow();
    expect(() => computeRebate(10n, 12.5)).toThrow();
    expect(() => grossReferralFee(-1n)).toThrow();
    expect(computeRebate(-5n, 50)).toBe(0n);
  });
});
