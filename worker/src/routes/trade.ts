import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../env';
import { err } from '../lib/errors';
import { USER_AGENT } from '../lib/http';
import { REFERRAL_FEE_BPS } from '../lib/rebate';
import { parseQuery, zAddress } from '../lib/validate';
import { JUP_BASE } from './swap';

// Read-only market endpoints for the Swap & Bridge screen. They work on any cluster because they only
// read mainnet prices/routes; executing a swap or bridge still requires mainnet (see /swap and the app).
export const tradeRoutes = new Hono<AppEnv>();

const LIFI = 'https://li.quest/v1';
const JUP_TOKENS = 'https://api.jup.ag/tokens/v2';
export const BRIDGE_CHAINS = ['sol', 'eth', 'arb', 'bas', 'opt', 'pol', 'bsc'] as const;

function headers(env: Env, jup = false): Record<string, string> {
  const h: Record<string, string> = { accept: 'application/json', 'user-agent': USER_AGENT };
  if (jup && env.JUP_API_KEY) h['x-api-key'] = env.JUP_API_KEY;
  return h;
}

async function cachedJson(env: Env, key: string, ttl: number, url: string, init: RequestInit): Promise<{ status: number; body: unknown }> {
  const hit = await env.KV.get(key, 'json');
  if (hit) return { status: 200, body: hit };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15_000);
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: ctrl.signal });
  } catch {
    throw err(502, 'UPSTREAM_UNREACHABLE', 'The quote provider did not answer. Try again.');
  } finally {
    clearTimeout(timer);
  }
  const body = await res.json().catch(() => null);
  if (res.ok && body) await env.KV.put(key, JSON.stringify(body), { expirationTtl: Math.max(60, ttl) });
  return { status: res.status, body };
}

/** Swap quote (no taker → Jupiter returns a quote without a transaction). Includes Kibo's referral fee in the math. */
tradeRoutes.get('/quote', async (c) => {
  const q = parseQuery(
    c,
    z.object({
      inputMint: zAddress,
      outputMint: zAddress,
      amount: z.string().regex(/^[1-9]\d{0,19}$/),
      slippageBps: z.coerce.number().int().min(1).max(500).default(50),
    }),
  );
  if (q.inputMint === q.outputMint) throw err(400, 'SAME_TOKEN', 'Pick two different tokens.');
  const params = new URLSearchParams({ inputMint: q.inputMint, outputMint: q.outputMint, amount: q.amount, slippageBps: String(q.slippageBps) });
  if (c.env.JUP_REFERRAL_ACCOUNT) {
    params.set('referralAccount', c.env.JUP_REFERRAL_ACCOUNT);
    params.set('referralFee', String(REFERRAL_FEE_BPS));
  }
  const r = await cachedJson(c.env, `jq:${params}`, 60, `${JUP_BASE}/order?${params}`, { headers: headers(c.env, true) });
  if (r.status !== 200) throw err(r.status === 400 ? 400 : 502, 'NO_ROUTE', (r.body as any)?.error ?? 'No route found for this pair and amount.');
  const b = r.body as any;
  return c.json({
    inAmount: b.inAmount,
    outAmount: b.outAmount,
    otherAmountThreshold: b.otherAmountThreshold,
    priceImpactPct: Number(b.priceImpactPct ?? 0),
    slippageBps: q.slippageBps,
    route: (b.routePlan ?? []).map((p: any) => ({ label: p.swapInfo?.label, percent: p.percent })),
    kiboFeeBps: c.env.JUP_REFERRAL_ACCOUNT ? REFERRAL_FEE_BPS : 0,
    source: 'Jupiter',
  });
});

/** Token search for the picker (Jupiter token list: verified flag, icon, decimals, price). */
tradeRoutes.get('/tokens', async (c) => {
  const { q } = parseQuery(c, z.object({ q: z.string().trim().min(1).max(64) }));
  const r = await cachedJson(c.env, `jt:${q.toLowerCase()}`, 300, `${JUP_TOKENS}/search?query=${encodeURIComponent(q)}`, { headers: headers(c.env, true) });
  if (r.status !== 200 || !Array.isArray(r.body)) throw err(502, 'TOKENS_UNAVAILABLE', 'Token search is unavailable right now.');
  return c.json(
    (r.body as any[]).slice(0, 20).map((t) => ({
      mint: t.id,
      symbol: t.symbol,
      name: t.name,
      icon: t.icon ?? null,
      decimals: t.decimals,
      verified: !!t.isVerified,
      usdPrice: t.usdPrice ?? null,
    })),
  );
});

/** Bridge: supported destination chains (EVM + Solana) from LI.FI. */
tradeRoutes.get('/bridge/chains', async (c) => {
  const r = await cachedJson(c.env, 'lifi:chains', 3600, `${LIFI}/chains?chainTypes=EVM,SVM`, { headers: headers(c.env) });
  const chains = ((r.body as any)?.chains ?? []).filter((x: any) => (BRIDGE_CHAINS as readonly string[]).includes(x.key));
  return c.json(chains.map((x: any) => ({ key: x.key, id: x.id, name: x.name, logo: x.logoURI, type: x.chainType, nativeSymbol: x.nativeToken?.symbol })));
});

/** Bridge: common tokens on a chain (native + stablecoins). */
tradeRoutes.get('/bridge/tokens', async (c) => {
  const { chain } = parseQuery(c, z.object({ chain: z.enum(BRIDGE_CHAINS) }));
  const r = await cachedJson(c.env, `lifi:tokens:${chain}`, 3600, `${LIFI}/tokens?chains=${chain}`, { headers: headers(c.env) });
  const all = Object.values(((r.body as any)?.tokens ?? {}) as Record<string, any[]>).flat();
  const wanted = ['ETH', 'WETH', 'USDC', 'USDT', 'SOL', 'BNB', 'POL', 'MATIC'];
  const list = all.filter((t) => wanted.includes(String(t.symbol).toUpperCase())).slice(0, 8);
  return c.json(list.map((t) => ({ address: t.address, symbol: t.symbol, name: t.name, decimals: t.decimals, logo: t.logoURI, priceUSD: t.priceUSD })));
});

const zEvm = z.string().regex(/^0x[0-9a-fA-F]{40}$/, 'Enter a valid 0x address');

/** Bridge quote from Solana to another chain. Returns the Solana transaction to sign (app verifies it first). */
tradeRoutes.get('/bridge/quote', async (c) => {
  const wallet = c.get('wallet')!;
  const q = parseQuery(
    c,
    z.object({
      fromToken: zAddress,
      toChain: z.enum(BRIDGE_CHAINS),
      toToken: z.string().min(1).max(64),
      amount: z.string().regex(/^[1-9]\d{0,19}$/),
      toAddress: z.string().min(32).max(64),
      slippage: z.coerce.number().min(0.001).max(0.05).default(0.005),
    }),
  );
  if (q.toChain === 'sol') throw err(400, 'SAME_CHAIN', 'Use Swap for Solana to Solana.');
  const okRecipient = zEvm.safeParse(q.toAddress);
  if (!okRecipient.success) throw err(400, 'BAD_RECIPIENT', 'Enter the destination wallet address (0x…).');
  const params = new URLSearchParams({
    fromChain: 'SOL',
    toChain: q.toChain.toUpperCase(),
    fromToken: q.fromToken,
    toToken: q.toToken,
    fromAmount: q.amount,
    fromAddress: wallet,
    toAddress: q.toAddress,
    slippage: String(q.slippage),
    integrator: 'kibo',
  });
  // 1) Estimate with /advanced/routes: needs no balance, so users can compare before funding.
  const chainIds: Record<string, number> = { eth: 1, arb: 42161, bas: 8453, opt: 10, pol: 137, bsc: 56 };
  const routesBody = {
    fromChainId: 1151111081099710,
    toChainId: chainIds[q.toChain],
    fromTokenAddress: q.fromToken,
    toTokenAddress: q.toToken,
    fromAmount: q.amount,
    fromAddress: wallet,
    toAddress: q.toAddress,
    options: { slippage: q.slippage, integrator: 'kibo', order: 'RECOMMENDED' },
  };
  const est = await cachedJson(c.env, `lr:${JSON.stringify(routesBody)}`, 60, `${LIFI}/advanced/routes`, {
    method: 'POST',
    headers: { ...headers(c.env), 'content-type': 'application/json' },
    body: JSON.stringify(routesBody),
  });
  const route = (est.body as any)?.routes?.[0];
  if (!route) throw err(400, 'NO_BRIDGE_ROUTE', 'No bridge route for this pair and amount.');
  const step = route.steps?.[0] ?? {};
  // 2) Build the actual Solana transaction with /quote. It fails when the wallet can't fund it; then we still
  //    return the estimate (transaction: null) and the app explains that the balance is too low.
  const tx = await cachedJson(c.env, `lq:${params}`, 60, `${LIFI}/quote?${params}`, { headers: headers(c.env) }).catch(() => ({ status: 500, body: null }));
  const built = tx.status === 200 ? (tx.body as any) : null;
  return c.json({
    id: route.id,
    tool: built?.toolDetails?.name ?? step.toolDetails?.name ?? step.tool,
    toolLogo: built?.toolDetails?.logoURI ?? step.toolDetails?.logoURI ?? null,
    fromAmount: route.fromAmount,
    toAmount: built?.estimate?.toAmount ?? route.toAmount,
    toAmountMin: built?.estimate?.toAmountMin ?? route.toAmountMin,
    toToken: { symbol: route.toToken?.symbol, decimals: route.toToken?.decimals, logo: route.toToken?.logoURI },
    durationSec: step.estimate?.executionDuration ?? null,
    fees: [...(step.estimate?.feeCosts ?? []), ...(step.estimate?.gasCosts ?? [])].map((f: any) => ({ name: f.name ?? f.type, usd: Number(f.amountUSD ?? 0) })),
    transaction: built?.transactionRequest?.data ?? null, // base64 Solana transaction (unsigned); null = not fundable yet
    fundable: !!built?.transactionRequest?.data,
    source: 'LI.FI',
  });
});

/** Bridge status (after the Solana side is confirmed). */
tradeRoutes.get('/bridge/status', async (c) => {
  const { txHash } = parseQuery(c, z.object({ txHash: z.string().min(32).max(120) }));
  const res = await fetch(`${LIFI}/status?txHash=${encodeURIComponent(txHash)}&fromChain=SOL`, { headers: headers(c.env) }).catch(() => null);
  const b: any = res ? await res.json().catch(() => null) : null;
  return c.json({ status: b?.status ?? 'NOT_FOUND', substatus: b?.substatus ?? null, receivingTx: b?.receiving?.txHash ?? null });
});
