import { describe, expect, it } from 'vitest';
import { extractRiskInput, normAuthority, scoreRisk } from '../src/lib/risk';

const now = Date.parse('2026-12-05T12:00:00Z');

describe('scoreRisk', () => {
  it('reproduces the design card: 3 red flags -> high', () => {
    const r = scoreRisk({
      now,
      mintAuthority: 'Auth1111111111111111111111111111111111111111',
      freezeAuthority: null,
      top10Pct: 72,
      buys1h: 32,
      sells1h: 68,
    });
    expect(r.level).toBe('high');
    const titles = r.flags.map((f) => f.title);
    expect(titles).toContain('Creator can still mint more');
    expect(titles).toContain('Top 10 wallets hold 72%');
    expect(titles).toContain("68% of last hour's trades are sells");
    expect(titles).toContain("Can't be frozen");
    expect(r.flags.find((f) => f.key === 'freeze')!.ok).toBe(true);
    // failed checks first
    expect(r.flags[r.flags.length - 1].ok).toBe(true);
  });

  it('clean token -> safe', () => {
    const r = scoreRisk({
      now,
      gtScore: 85,
      mintAuthority: null,
      freezeAuthority: null,
      isHoneypot: false,
      top10Pct: 20,
      holderCount: 50_000,
      liquidityUsd: 5_000_000,
      poolCreatedAt: now - 300 * 86400e3,
      buys1h: 120,
      sells1h: 100,
    });
    expect(r.level).toBe('safe');
    expect(r.score).toBe(0);
    expect(r.flags.every((f) => f.ok)).toBe(true);
  });

  it('honeypot is always high', () => {
    expect(scoreRisk({ now, isHoneypot: true, mintAuthority: null }).level).toBe('high');
  });

  it('a single medium issue -> caution', () => {
    const r = scoreRisk({ now, mintAuthority: null, freezeAuthority: null, liquidityUsd: 2_000 });
    expect(r.level).toBe('caution');
    expect(r.flags[0]).toMatchObject({ key: 'liquidity', ok: false, title: 'Very little liquidity' });
  });

  it('new pool alone is only a minor flag', () => {
    const r = scoreRisk({ now, mintAuthority: null, poolCreatedAt: now - 3 * 3600e3 });
    expect(r.level).toBe('safe');
    expect(r.flags.find((f) => f.key === 'age')).toMatchObject({ ok: false, detail: 'Created 3 hours ago' });
  });

  it('ignores the sell ratio with too few trades', () => {
    const r = scoreRisk({ now, mintAuthority: null, buys1h: 1, sells1h: 9 });
    expect(r.flags.find((f) => f.key === 'sells')).toBeUndefined();
  });

  it('no data -> caution with an explicit flag', () => {
    const r = scoreRisk({ now });
    expect(r.level).toBe('caution');
    expect(r.flags[0].key).toBe('nodata');
  });
});

describe('extractRiskInput', () => {
  it('reads CoinGecko onchain info + top pools', () => {
    const info = {
      data: {
        attributes: {
          gt_score: 42.5,
          mint_authority: 'no',
          freeze_authority: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
          is_honeypot: 'no',
          holders: { count: 1234, distribution_percentage: { top_10: '61.5', '11_30': '10', rest: '28.5' } },
        },
      },
    };
    const token = {
      data: { attributes: { total_reserve_in_usd: '999' } },
      included: [
        { type: 'pool', attributes: { reserve_in_usd: '1000', pool_created_at: '2026-12-05T10:00:00Z', transactions: { h1: { buys: 1, sells: 1 } } } },
        { type: 'pool', attributes: { reserve_in_usd: '50000', pool_created_at: '2026-12-01T12:00:00Z', transactions: { h1: { buys: 10, sells: 30 } } } },
        { type: 'token', attributes: {} },
      ],
    };
    const i = extractRiskInput(info, token, now);
    expect(i).toMatchObject({
      gtScore: 42.5,
      mintAuthority: null,
      freezeAuthority: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
      isHoneypot: false,
      holderCount: 1234,
      top10Pct: 61.5,
      liquidityUsd: 50000,
      buys1h: 10,
      sells1h: 30,
    });
    expect(i.poolCreatedAt).toBe(Date.parse('2026-12-01T12:00:00Z'));
    const r = scoreRisk(i);
    expect(r.level).toBe('high'); // freeze(3) + holders(2) + sells(2)
  });

  it('tolerates missing data', () => {
    expect(extractRiskInput(null, null, now)).toEqual({ now });
  });

  it('normAuthority', () => {
    expect(normAuthority('no')).toBeNull();
    expect(normAuthority(null)).toBeNull();
    expect(normAuthority('')).toBeNull();
    expect(normAuthority(undefined)).toBeUndefined();
    expect(normAuthority('Abc')).toBe('Abc');
  });
});
