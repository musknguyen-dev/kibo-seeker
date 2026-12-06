import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { cgGet } from '../lib/coingecko';
import { err } from '../lib/errors';
import { extractRiskInput, scoreRisk } from '../lib/risk';
import { parseParams, zAddress } from '../lib/validate';
import { http } from '../lib/http';

export const riskRoutes = new Hono<AppEnv>();

export const RISK_MEMO_TTL = 3600; // /xp/skip needs a caution/high verdict from the last hour

/** Is this address a token mint or a wallet? Used by the app's QR scanner to pick the right screen. */
export async function accountKind(rpcUrl: string, address: string): Promise<'token' | 'wallet' | 'program' | 'empty' | 'error'> {
  try {
    const r = await http.fetch(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAccountInfo', params: [address, { encoding: 'jsonParsed' }] }),
    });
    if (!r.ok) return 'error';
    const v = ((await r.json()) as any)?.result?.value;
    if (v === null || v === undefined) return 'empty';
    if (v.data?.parsed?.type === 'mint') return 'token';
    if (v.executable) return 'program';
    return 'wallet';
  } catch {
    return 'error';
  }
}

riskRoutes.get('/kind/:address', async (c) => {
  const { address } = parseParams(c, z.object({ address: zAddress }));
  const cached = await c.env.KV.get(`kind:${address}`);
  if (cached) return c.json({ address, kind: cached });
  // Tokens are checked on mainnet (where real tokens live), then on the wallet's own cluster.
  const main = await accountKind(c.env.RPC_MAINNET, address);
  const kind = main === 'token' ? 'token' : (await accountKind(c.env.RPC_DEVNET, address)) === 'token' ? 'token' : main === 'program' ? 'program' : 'wallet';
  if (main !== 'error') await c.env.KV.put(`kind:${address}`, kind, { expirationTtl: 86_400 });
  return c.json({ address, kind });
});

riskRoutes.get('/:address', async (c) => {
  const { address } = parseParams(c, z.object({ address: zAddress }));
  const wallet = c.get('wallet')!;
  const [info, token] = await Promise.all([
    cgGet(c.env, `/onchain/networks/solana/tokens/${address}/info`),
    cgGet(c.env, `/onchain/networks/solana/tokens/${address}`, { include: 'top_pools' }),
  ]);
  if (info.status !== 200 && token.status !== 200) {
    if (info.status === 404 && token.status === 404) throw err(404, 'TOKEN_NOT_FOUND', 'CoinGecko has no data for this token');
    const keyHint = info.status === 401 || token.status === 401 ? ' (onchain endpoints need CG_API_KEY with CG_PLAN=demo or pro)' : '';
    throw err(502, 'UPSTREAM_ERROR', `CoinGecko responded ${info.status}/${token.status}${keyHint}`);
  }
  const input = extractRiskInput(
    info.status === 200 ? (info.body as any) : null,
    token.status === 200 ? (token.body as any) : null,
    Date.now(),
  );
  const result = scoreRisk(input);
  await c.env.KV.put(`risk:${wallet}:${address}`, result.level, { expirationTtl: RISK_MEMO_TTL });
  const ta = (token.body as any)?.data?.attributes;
  return c.json({
    address,
    network: 'solana',
    token: ta ? { name: ta.name, symbol: ta.symbol, image: ta.image_url ?? null, priceUsd: ta.price_usd ?? null } : null,
    ...result,
    source: 'CoinGecko',
    checkedAt: new Date().toISOString(),
  });
});
