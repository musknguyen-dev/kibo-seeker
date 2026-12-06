import type { Env } from '../env';
import { http, USER_AGENT } from './http';

export const CG_CACHE_TTL = 60; // seconds (KV minimum is 60)

export function cgConfig(env: Env): { base: string; headers: Record<string, string> } {
  const plan = env.CG_PLAN === 'pro' || env.CG_PLAN === 'demo' ? env.CG_PLAN : 'public';
  const headers: Record<string, string> = { accept: 'application/json', 'user-agent': USER_AGENT };
  if (plan === 'pro') {
    if (env.CG_API_KEY) headers['x-cg-pro-api-key'] = env.CG_API_KEY;
    return { base: 'https://pro-api.coingecko.com/api/v3', headers };
  }
  if (plan === 'demo' && env.CG_API_KEY) headers['x-cg-demo-api-key'] = env.CG_API_KEY;
  return { base: 'https://api.coingecko.com/api/v3', headers };
}

export interface CgResult {
  status: number;
  body: unknown;
  cached: boolean;
}

/**
 * GET a CoinGecko path built by the server (never a client-supplied path). Successful responses
 * are cached in KV for 60 s. Failures pass the upstream status through and are not cached.
 */
export async function cgGet(env: Env, path: string, query: Record<string, string | undefined> = {}): Promise<CgResult> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query).sort(([a], [b]) => a.localeCompare(b))) {
    if (v !== undefined && v !== '') qs.set(k, v);
  }
  const rel = qs.size ? `${path}?${qs}` : path;
  const cacheKey = `cg:${env.CG_PLAN}:${rel}`;
  const hit = await env.KV.get(cacheKey, 'json');
  if (hit !== null) return { status: 200, body: hit, cached: true };

  const { base, headers } = cgConfig(env);
  let res: Response;
  try {
    res = await http.fetch(`${base}${rel}`, { headers, signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    return { status: 502, body: { message: 'CoinGecko unreachable' }, cached: false };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (res.ok && body !== null) {
    await env.KV.put(cacheKey, JSON.stringify(body), { expirationTtl: CG_CACHE_TTL });
  }
  return { status: res.status, body, cached: false };
}

/** Latest close price of a pool from OHLCV (minute candles). Returns null if unavailable. */
export async function latestPoolClose(env: Env, network: string, pool: string): Promise<number | null> {
  const r = await cgGet(env, `/onchain/networks/${network}/pools/${pool}/ohlcv/minute`, {
    aggregate: '1',
    limit: '1',
    currency: 'usd',
  });
  if (r.status !== 200) return null;
  const list = (r.body as any)?.data?.attributes?.ohlcv_list;
  if (!Array.isArray(list) || !list.length) return null;
  // newest first: [timestamp, open, high, low, close, volume]
  const newest = [...list].sort((a, b) => Number(b[0]) - Number(a[0]))[0];
  const close = Number(newest?.[4]);
  return Number.isFinite(close) && close > 0 ? close : null;
}

/** USD prices for Solana mints via onchain simple token_price (≤ 30 per call here). */
export async function solanaTokenPrices(env: Env, mints: string[]): Promise<Record<string, number>> {
  if (!mints.length) return {};
  const r = await cgGet(env, `/onchain/simple/networks/solana/token_price/${mints.join(',')}`);
  const prices = (r.body as any)?.data?.attributes?.token_prices ?? {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(prices)) {
    const n = Number(v);
    if (Number.isFinite(n)) {
      // CoinGecko may lowercase keys; map back to the requested casing.
      const orig = mints.find((m) => m.toLowerCase() === k.toLowerCase()) ?? k;
      out[orig] = n;
    }
  }
  return out;
}
