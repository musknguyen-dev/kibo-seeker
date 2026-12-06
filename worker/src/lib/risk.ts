// Token risk scoring from CoinGecko onchain data. Pure functions; unit tested.

export type RiskLevel = 'safe' | 'caution' | 'high';

export interface RiskFlag {
  key: string;
  ok: boolean;
  title: string;
  detail: string;
}

export interface RiskResult {
  level: RiskLevel;
  score: number; // sum of weights of failed checks (higher is riskier)
  flags: RiskFlag[];
}

/** Normalised inputs. `undefined` means "not known" and produces no flag. */
export interface RiskInput {
  now: number;
  gtScore?: number;
  /** null = authority renounced; string = authority address; undefined = unknown */
  mintAuthority?: string | null;
  freezeAuthority?: string | null;
  isHoneypot?: boolean;
  top10Pct?: number; // 0-100
  holderCount?: number;
  liquidityUsd?: number;
  poolCreatedAt?: number; // ms
  buys1h?: number;
  sells1h?: number;
}

const WEIGHTS = {
  honeypot: 100,
  mint: 3,
  freeze: 3,
  holders: 2,
  liquidity: 2,
  sells: 2,
  gtScore: 2,
  age: 1,
  fewHolders: 1,
} as const;

export const THRESHOLDS = {
  top10Pct: 50,
  minLiquidityUsd: 10_000,
  newPoolMs: 24 * 3_600_000,
  sellRatio: 0.6,
  minTradesForRatio: 20,
  lowGtScore: 30,
  goodGtScore: 60,
  minHolders: 100,
} as const;

function pct(n: number): string {
  return `${Math.round(n)}%`;
}

function usd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

function ago(ms: number): string {
  const h = ms / 3_600_000;
  if (h < 1) return `${Math.max(1, Math.round(ms / 60_000))} minutes ago`;
  if (h < 48) return `${Math.round(h)} hours ago`;
  return `${Math.round(h / 24)} days ago`;
}

export function scoreRisk(i: RiskInput): RiskResult {
  const flags: RiskFlag[] = [];
  let score = 0;
  const add = (key: keyof typeof WEIGHTS, ok: boolean, title: string, detail: string) => {
    flags.push({ key, ok, title, detail });
    if (!ok) score += WEIGHTS[key];
  };

  if (i.isHoneypot !== undefined) {
    add(
      'honeypot',
      !i.isHoneypot,
      i.isHoneypot ? "You may not be able to sell" : 'You can sell it',
      i.isHoneypot ? 'Flagged as a honeypot' : 'Not flagged as a honeypot',
    );
  }
  if (i.mintAuthority !== undefined) {
    const open = i.mintAuthority !== null;
    add(
      'mint',
      !open,
      open ? 'Creator can still mint more' : 'Supply is fixed',
      open ? 'Mint authority is open' : 'Mint authority is off',
    );
  }
  if (i.freezeAuthority !== undefined) {
    const open = i.freezeAuthority !== null;
    add(
      'freeze',
      !open,
      open ? 'Creator can freeze your tokens' : "Can't be frozen",
      open ? 'Freeze authority is open' : 'Freeze authority is off',
    );
  }
  if (i.top10Pct !== undefined && Number.isFinite(i.top10Pct)) {
    const bad = i.top10Pct > THRESHOLDS.top10Pct;
    add(
      'holders',
      !bad,
      bad ? `Top 10 wallets hold ${pct(i.top10Pct)}` : 'Holders are spread out',
      bad ? 'Easy to dump on buyers' : `Top 10 wallets hold ${pct(i.top10Pct)}`,
    );
  }
  if (i.holderCount !== undefined && i.holderCount < THRESHOLDS.minHolders) {
    add('fewHolders', false, `Only ${i.holderCount} holders`, 'Very few people own this token');
  }
  if (i.liquidityUsd !== undefined && Number.isFinite(i.liquidityUsd)) {
    const bad = i.liquidityUsd < THRESHOLDS.minLiquidityUsd;
    add(
      'liquidity',
      !bad,
      bad ? 'Very little liquidity' : 'Healthy liquidity',
      `${usd(i.liquidityUsd)} in the main pool${bad ? ', big trades move the price a lot' : ''}`,
    );
  }
  if (i.poolCreatedAt !== undefined && Number.isFinite(i.poolCreatedAt)) {
    const age = i.now - i.poolCreatedAt;
    const bad = age < THRESHOLDS.newPoolMs;
    add(
      'age',
      !bad,
      bad ? 'Brand new pool' : 'Trading for a while',
      bad ? `Created ${ago(age)}` : `Main pool created ${ago(age)}`,
    );
  }
  if (i.buys1h !== undefined && i.sells1h !== undefined) {
    const total = i.buys1h + i.sells1h;
    if (total >= THRESHOLDS.minTradesForRatio) {
      const ratio = i.sells1h / total;
      const bad = ratio >= THRESHOLDS.sellRatio;
      add(
        'sells',
        !bad,
        bad ? `${pct(ratio * 100)} of last hour's trades are sells` : 'Buyers and sellers are balanced',
        bad ? 'Heavy selling pressure' : `${i.buys1h} buys, ${i.sells1h} sells in the last hour`,
      );
    }
  }
  if (i.gtScore !== undefined && Number.isFinite(i.gtScore)) {
    if (i.gtScore < THRESHOLDS.lowGtScore) {
      add('gtScore', false, 'Low trust score', `GeckoTerminal score ${Math.round(i.gtScore)}/100`);
    } else if (i.gtScore >= THRESHOLDS.goodGtScore) {
      add('gtScore', true, 'Good trust score', `GeckoTerminal score ${Math.round(i.gtScore)}/100`);
    }
  }

  let level: RiskLevel;
  if (flags.length === 0) {
    flags.push({ key: 'nodata', ok: false, title: 'Not enough data', detail: 'Kibo could not check this token yet' });
    level = 'caution';
  } else if (i.isHoneypot || score >= 5) {
    level = 'high';
  } else if (score >= 2) {
    level = 'caution';
  } else {
    level = 'safe';
  }
  // Failed checks first, like the design.
  flags.sort((a, b) => Number(a.ok) - Number(b.ok));
  return { level, score, flags };
}

// ---------------------------------------------------------------------------
// Extraction from CoinGecko onchain responses (JSON:API shape)

const num = (v: unknown): number | undefined => {
  if (v === null || v === undefined || v === '') return undefined;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/** CoinGecko returns "no"/null for renounced authorities, an address (or "yes") otherwise. */
export function normAuthority(v: unknown): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (typeof v === 'boolean') return v ? 'yes' : null;
  const s = String(v).trim();
  if (s === '' || /^(no|none|null|false|renounced|disabled)$/i.test(s)) return null;
  return s;
}

type Json = Record<string, any>;

/**
 * @param info   body of /onchain/networks/{net}/tokens/{addr}/info
 * @param token  body of /onchain/networks/{net}/tokens/{addr}?include=top_pools
 */
export function extractRiskInput(info: Json | null, token: Json | null, now: number): RiskInput {
  const out: RiskInput = { now };
  const ia = info?.data?.attributes;
  if (ia) {
    out.gtScore = num(ia.gt_score);
    if ('mint_authority' in ia) out.mintAuthority = normAuthority(ia.mint_authority);
    if ('freeze_authority' in ia) out.freezeAuthority = normAuthority(ia.freeze_authority);
    if (typeof ia.is_honeypot === 'boolean') out.isHoneypot = ia.is_honeypot;
    else if (ia.is_honeypot === 'yes' || ia.is_honeypot === 'no') out.isHoneypot = ia.is_honeypot === 'yes';
    const holders = ia.holders;
    if (holders) {
      out.holderCount = num(holders.count);
      out.top10Pct = num(holders.distribution_percentage?.top_10);
    }
  }
  // Pick the top pool by reserve.
  const pools: Json[] = Array.isArray(token?.included) ? token!.included.filter((x: Json) => x?.type === 'pool') : [];
  let best: Json | undefined;
  for (const p of pools) {
    const r = num(p.attributes?.reserve_in_usd) ?? -1;
    if (!best || r > (num(best.attributes?.reserve_in_usd) ?? -1)) best = p;
  }
  if (best) {
    const pa = best.attributes ?? {};
    out.liquidityUsd = num(pa.reserve_in_usd);
    const created = pa.pool_created_at ? Date.parse(pa.pool_created_at) : NaN;
    if (Number.isFinite(created)) out.poolCreatedAt = created;
    const h1 = pa.transactions?.h1;
    if (h1) {
      out.buys1h = num(h1.buys);
      out.sells1h = num(h1.sells);
      if (out.buys1h === undefined || out.sells1h === undefined) {
        delete out.buys1h;
        delete out.sells1h;
      }
    }
  } else {
    const ta = token?.data?.attributes;
    if (ta && num(ta.total_reserve_in_usd) !== undefined) out.liquidityUsd = num(ta.total_reserve_in_usd);
  }
  return out;
}
