import { describe, expect, it } from 'vitest';
import { verifyTokenPayment, type ParsedTx } from '../src/lib/solana';

const W = 'Wa11et1111111111111111111111111111111111111';
const T = 'Treasury11111111111111111111111111111111111';
const M = 'KiboMint11111111111111111111111111111111111';
const now = 1_800_000_000_000;
const tx = (o: Partial<{ payer: string; err: unknown; pre: [number, string, string, string][]; post: [number, string, string, string][]; age: number }> = {}): ParsedTx => ({
  blockTime: Math.floor((now - (o.age ?? 60_000)) / 1000),
  meta: {
    err: o.err ?? null,
    preTokenBalances: (o.pre ?? [[1, M, W, '500000000'], [2, M, T, '0']]).map(([accountIndex, mint, owner, amount]) => ({ accountIndex, mint, owner, uiTokenAmount: { amount } })),
    postTokenBalances: (o.post ?? [[1, M, W, '440000000'], [2, M, T, '60000000']]).map(([accountIndex, mint, owner, amount]) => ({ accountIndex, mint, owner, uiTokenAmount: { amount } })),
  },
  transaction: { message: { accountKeys: [{ pubkey: o.payer ?? W, signer: true }] } },
});
const p = { wallet: W, treasury: T, mint: M, minRaw: 60_000_000n };

describe('verifyTokenPayment', () => {
  it('accepts a payment of the full price to the treasury', () => {
    expect(verifyTokenPayment(tx(), p, now)).toEqual({ ok: true, amount: '60000000' });
  });
  it('accepts when the treasury token account is created in the same tx', () => {
    expect(verifyTokenPayment(tx({ pre: [[1, M, W, '500000000']] }), p, now).ok).toBe(true);
  });
  it('rejects too little, wrong mint, wrong payer, failed, old', () => {
    expect(verifyTokenPayment(tx({ post: [[1, M, W, '450000000'], [2, M, T, '50000000']] }), p, now).ok).toBe(false);
    expect(verifyTokenPayment(tx({ post: [[1, 'Other', W, '440000000'], [2, 'Other', T, '60000000']] }), p, now).ok).toBe(false);
    expect(verifyTokenPayment(tx({ payer: T }), p, now).ok).toBe(false);
    expect(verifyTokenPayment(tx({ err: { x: 1 } }), p, now).ok).toBe(false);
    expect(verifyTokenPayment(tx({ age: 2 * 86_400_000 }), p, now).ok).toBe(false);
    expect(verifyTokenPayment(null, p, now).ok).toBe(false);
  });
});
