import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';

/** Requests per minute per (wallet or IP, route group). */
export const RATE_LIMITS: Record<string, number> = {
  auth: 20,
  kibo: 10,
  xp: 30,
  guess: 20,
  swap: 30,
  cg: 120,
  risk: 30,
  meta: 120,
  default: 60,
};

export function routeGroup(path: string): string {
  const seg = path.split('/')[1] ?? '';
  return seg in RATE_LIMITS ? seg : 'default';
}

/**
 * Fixed-window counter in KV. KV is eventually consistent, so this is a soft limit that stops
 * accidental floods and casual farming; hard guarantees live in D1 unique constraints and daily caps.
 */
export const rateLimit: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.req.method === 'OPTIONS' || c.req.path === '/health') return next();
  const group = routeGroup(c.req.path);
  const limit = RATE_LIMITS[group];
  const who = c.get('wallet') ?? `ip:${c.req.header('cf-connecting-ip') ?? 'local'}`;
  const minute = Math.floor(Date.now() / 60_000);
  const key = `rl:${group}:${who}:${minute}`;
  const n = Number((await c.env.KV.get(key)) ?? 0);
  if (n >= limit) {
    c.header('retry-after', String(60 - Math.floor((Date.now() / 1000) % 60)));
    throw err(429, 'RATE_LIMITED', `Too many requests (limit ${limit}/min for ${group})`);
  }
  await c.env.KV.put(key, String(n + 1), { expirationTtl: 120 });
  await next();
};
