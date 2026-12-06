import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { cgGet, type CgResult } from '../lib/coingecko';
import { errorBody } from '../lib/errors';
import { parseParams, parseQuery, zNetwork, zOnchainAddress } from '../lib/validate';

// Allow-listed CoinGecko proxy. Paths are built server-side from validated params only.
export const cgRoutes = new Hono<AppEnv>();

function send(c: Context<AppEnv>, r: CgResult) {
  c.header('x-cache', r.cached ? 'HIT' : 'MISS');
  c.header('x-data-source', 'CoinGecko');
  if (r.status >= 200 && r.status < 300) return c.json(r.body as any, 200);
  let msg = (r.body as any)?.status?.error_message ?? (r.body as any)?.error ?? (r.body as any)?.message;
  if (r.status === 401 && !c.env.CG_API_KEY) msg = `${msg ?? 'Unauthorized'} (this endpoint needs CG_API_KEY with CG_PLAN=demo or pro)`;
  return c.json(
    errorBody('UPSTREAM_ERROR', `CoinGecko responded ${r.status}${msg ? `: ${String(msg).slice(0, 200)}` : ''}`),
    (r.status >= 400 && r.status <= 599 ? r.status : 502) as any,
  );
}

const coinIds = z
  .string()
  .regex(/^[a-z0-9-]+(,[a-z0-9-]+){0,99}$/, 'ids must be comma-separated CoinGecko ids (max 100)');
const addrList = z
  .string()
  .refine((s) => s.split(',').length <= 30, 'max 30 addresses')
  .refine((s) => s.split(',').every((a) => zOnchainAddress.safeParse(a).success), 'invalid address in list');
const netQuery = z.object({ network: zNetwork.default('solana') });
const netAddr = z.object({ network: zNetwork, address: zOnchainAddress });

cgRoutes.get('/markets', async (c) => {
  const q = parseQuery(
    c,
    z.object({
      ids: coinIds.optional(),
      vs_currency: z.enum(['usd', 'eur', 'vnd', 'jpy', 'gbp']).default('usd'),
      category: z.string().regex(/^[a-z0-9-]{1,60}$/).optional(),
      per_page: z.coerce.number().int().min(1).max(250).default(100),
      page: z.coerce.number().int().min(1).max(20).default(1),
      sparkline: z.enum(['true', 'false']).default('false'),
    }),
  );
  return send(
    c,
    await cgGet(c.env, '/coins/markets', {
      vs_currency: q.vs_currency,
      ids: q.ids,
      category: q.category,
      per_page: String(q.per_page),
      page: String(q.page),
      sparkline: q.sparkline,
      price_change_percentage: '24h',
    }),
  );
});

cgRoutes.get('/token-prices', async (c) => {
  const q = parseQuery(c, z.object({ network: zNetwork.default('solana'), addresses: addrList }));
  return send(
    c,
    await cgGet(c.env, `/onchain/simple/networks/${q.network}/token_price/${q.addresses}`, {
      include_24hr_price_change: 'true',
    }),
  );
});

cgRoutes.get('/token-info/:network/:address', async (c) => {
  const p = parseParams(c, netAddr);
  return send(c, await cgGet(c.env, `/onchain/networks/${p.network}/tokens/${p.address}/info`));
});

cgRoutes.get('/token/:network/:address', async (c) => {
  const p = parseParams(c, netAddr);
  return send(c, await cgGet(c.env, `/onchain/networks/${p.network}/tokens/${p.address}`, { include: 'top_pools' }));
});

cgRoutes.get('/ohlcv/:network/:pool', async (c) => {
  const p = parseParams(c, z.object({ network: zNetwork, pool: zOnchainAddress }));
  const q = parseQuery(
    c,
    z.object({
      timeframe: z.enum(['minute', 'hour', 'day']).default('hour'),
      aggregate: z.enum(['1', '4', '5', '12', '15']).default('1'),
      limit: z.coerce.number().int().min(1).max(1000).default(100),
      currency: z.enum(['usd', 'token']).default('usd'),
      before_timestamp: z.coerce.number().int().positive().optional(),
    }),
  );
  return send(
    c,
    await cgGet(c.env, `/onchain/networks/${p.network}/pools/${p.pool}/ohlcv/${q.timeframe}`, {
      aggregate: q.aggregate,
      limit: String(q.limit),
      currency: q.currency,
      before_timestamp: q.before_timestamp ? String(q.before_timestamp) : undefined,
    }),
  );
});

cgRoutes.get('/trending', async (c) => {
  const q = parseQuery(c, netQuery.extend({ page: z.coerce.number().int().min(1).max(10).default(1) }));
  return send(
    c,
    await cgGet(c.env, `/onchain/networks/${q.network}/trending_pools`, { include: 'base_token', page: String(q.page) }),
  );
});

cgRoutes.get('/new-pools', async (c) => {
  const q = parseQuery(c, netQuery.extend({ page: z.coerce.number().int().min(1).max(10).default(1) }));
  return send(
    c,
    await cgGet(c.env, `/onchain/networks/${q.network}/new_pools`, { include: 'base_token', page: String(q.page) }),
  );
});

cgRoutes.get('/top-holders/:network/:address', async (c) => {
  const p = parseParams(c, netAddr);
  return send(c, await cgGet(c.env, `/onchain/networks/${p.network}/tokens/${p.address}/top_holders`));
});
