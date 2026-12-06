import { describe, expect, it } from 'vitest';
import { verifyTransferTx, type ParsedTx } from '../src/lib/solana';

const W = 'DRpbCBMxVnDK7maPM5tGv6MvB3v1sRMC86PZ8okm21hy';
const OTHER = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const now = Date.parse('2026-12-05T12:00:00Z');

function tx(ixs: any[], opts: Partial<{ err: unknown; payer: string; signer: boolean; blockTime: number; inner: any[] }> = {}): ParsedTx {
  return {
    blockTime: opts.blockTime ?? Math.floor(now / 1000) - 60,
    meta: { err: opts.err ?? null, innerInstructions: opts.inner ? [{ index: 0, instructions: opts.inner }] : [] },
    transaction: {
      signatures: ['sig'],
      message: {
        accountKeys: [{ pubkey: opts.payer ?? W, signer: opts.signer ?? true, writable: true }],
        instructions: ixs,
      },
    },
  };
}
const sol = (source: string, destination: string, lamports: number | bigint) => ({
  program: 'system',
  programId: '11111111111111111111111111111111',
  parsed: { type: 'transfer', info: { source, destination, lamports } },
});

describe('verifyTransferTx', () => {
  it('accepts a SOL transfer from the wallet', () => {
    const r = verifyTransferTx(tx([sol(W, OTHER, 5_000_000)]), W, now);
    expect(r).toMatchObject({ ok: true, kind: 'sol', amount: '5000000' });
  });

  it('accepts bigint lamports (kit RPC shape)', () => {
    expect(verifyTransferTx(tx([sol(W, OTHER, 5_000_000n)]), W, now).ok).toBe(true);
  });

  it('accepts SPL transferChecked authorised by the wallet (incl. inner instructions)', () => {
    const ix = {
      program: 'spl-token',
      parsed: {
        type: 'transferChecked',
        info: { authority: W, source: 'SrcAta', destination: 'DstAta', mint: 'M', tokenAmount: { amount: '1500', decimals: 6 } },
      },
    };
    expect(verifyTransferTx(tx([], { inner: [ix] }), W, now)).toMatchObject({ ok: true, kind: 'spl', amount: '1500' });
    const t22 = { ...ix, program: 'spl-token-2022' };
    expect(verifyTransferTx(tx([t22]), W, now).ok).toBe(true);
  });

  it('rejects when not found / failed', () => {
    expect(verifyTransferTx(null, W, now).ok).toBe(false);
    expect(verifyTransferTx(tx([sol(W, OTHER, 5_000_000)], { err: { InstructionError: [0, 'x'] } }), W, now).ok).toBe(false);
  });

  it('rejects a different fee payer or unsigned payer', () => {
    expect(verifyTransferTx(tx([sol(W, OTHER, 5_000_000)], { payer: OTHER }), W, now)).toMatchObject({ ok: false, reason: 'Fee payer is not your wallet' });
    expect(verifyTransferTx(tx([sol(W, OTHER, 5_000_000)], { signer: false }), W, now).ok).toBe(false);
  });

  it('rejects dust, self-transfers and transfers from someone else', () => {
    expect(verifyTransferTx(tx([sol(W, OTHER, 1000)]), W, now).ok).toBe(false);
    expect(verifyTransferTx(tx([sol(W, W, 5_000_000)]), W, now).ok).toBe(false);
    expect(verifyTransferTx(tx([sol(OTHER, W, 5_000_000)]), W, now).ok).toBe(false);
  });

  it('rejects old transactions', () => {
    const old = Math.floor(now / 1000) - 2 * 86400;
    expect(verifyTransferTx(tx([sol(W, OTHER, 5_000_000)], { blockTime: old }), W, now)).toMatchObject({ ok: false });
  });

  it('rejects txs with no transfer', () => {
    const memo = { program: 'spl-memo', parsed: 'hello' };
    expect(verifyTransferTx(tx([memo]), W, now).ok).toBe(false);
  });
});
