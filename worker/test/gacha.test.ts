import { describe, expect, it } from 'vitest';
import { PACKS, rollPull, TIERS } from '../src/lib/gacha';
import { verifySolPayment, type ParsedTx } from '../src/lib/solana';

const seq = (xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };
// tiny seeded PRNG for the distribution check
const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

describe('gacha packs', () => {
  it('odds add up to 100% and get better with the pricier packs', () => {
    for (const p of PACKS) expect(TIERS.reduce((s, t) => s + p.odds[t], 0)).toBeCloseTo(1, 9);
    const [pouch, chest, vault] = PACKS;
    expect(pouch.odds.legendary).toBeLessThan(chest.odds.legendary);
    expect(chest.odds.legendary).toBeLessThan(vault.odds.legendary);
    expect(pouch.odds.common).toBeGreaterThan(vault.odds.common);
  });
  it('rolls the rarest tier for the lowest numbers', () => {
    const pouch = PACKS[0];
    expect(rollPull(pouch, 0, seq([0.001, 0.1, 0.1])).tier).toBe('legendary');
    expect(rollPull(pouch, 0, seq([0.02, 0.1, 0.1])).tier).toBe('epic');
    expect(rollPull(pouch, 0, seq([0.99, 0.5, 0.5])).tier).toBe('common');
  });
  it('pity guarantees the tier on the Nth pull', () => {
    const pouch = PACKS[0];
    const r = rollPull(pouch, pouch.pity.every - 1, seq([0.99, 0.1, 0.1]));
    expect(r.tier).toBe('epic');
    expect(r.pity).toBe(true);
    expect(rollPull(pouch, pouch.pity.every - 2, seq([0.99, 0.1, 0.1])).tier).toBe('common');
  });
  it('real distribution is close to the published odds', () => {
    const rng = mulberry(42);
    for (const p of PACKS) {
      const n = 200_000;
      const count: Record<string, number> = { common: 0, rare: 0, epic: 0, legendary: 0 };
      for (let i = 0; i < n; i++) count[rollPull(p, 0, rng).tier]++;
      for (const t of TIERS) expect(Math.abs(count[t] / n - p.odds[t])).toBeLessThan(0.006);
    }
  });
});

describe('verifySolPayment', () => {
  const W = 'Wa11et1111111111111111111111111111111111111';
  const T = 'Treasury11111111111111111111111111111111111';
  const tx = (lamports: number, dest = T, payer = W): ParsedTx => ({
    blockTime: Math.floor(Date.now() / 1000) - 30,
    meta: { err: null },
    transaction: { message: { accountKeys: [{ pubkey: payer, signer: true }], instructions: [{ program: 'system', parsed: { type: 'transfer', info: { source: payer, destination: dest, lamports } } }] } },
  });
  it('accepts the full price to the treasury, rejects the rest', () => {
    expect(verifySolPayment(tx(50_000_000), { wallet: W, treasury: T, minLamports: 50_000_000n }).ok).toBe(true);
    expect(verifySolPayment(tx(40_000_000), { wallet: W, treasury: T, minLamports: 50_000_000n }).ok).toBe(false);
    expect(verifySolPayment(tx(50_000_000, W), { wallet: W, treasury: T, minLamports: 50_000_000n }).ok).toBe(false);
    expect(verifySolPayment(tx(50_000_000, T, T), { wallet: W, treasury: T, minLamports: 50_000_000n }).ok).toBe(false);
  });
});
