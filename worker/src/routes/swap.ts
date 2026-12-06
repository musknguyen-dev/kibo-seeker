import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../env';
import { err, errorBody } from '../lib/errors';
import { http, USER_AGENT } from '../lib/http';
import { REFERRAL_FEE_BPS } from '../lib/rebate';
import { parseJson, zAddress } from '../lib/validate';

// Jupiter Swap API V2 proxy (mainnet only). The app inspects and simulates the returned
// transaction before the user signs it in their wallet; the server never signs swaps.
export const swapRoutes = new Hono<AppEnv>();

export const JUP_BASE = 'https://api.jup.ag/swap/v2';

function jupHeaders(env: Env): Record<string, string> {
  const h: Record<string, string> = { accept: 'application/json', 'user-agent': USER_AGENT };
  if (env.JUP_API_KEY) h['x-api-key'] = env.JUP_API_KEY;
  return h;
}

swapRoutes.use('*', async (c, next) => {
  if (c.env.CLUSTER !== 'mainnet') {
    throw err(409, 'SWAP_MAINNET_ONLY', 'Swaps run on Solana mainnet only (Jupiter). This server is on devnet.');
  }
  await next();
});

swapRoutes.post('/order', async (c) => {
  const wallet = c.get('wallet')!;
  const body = await parseJson(
    c,
    z.object({
      inputMint: zAddress,
      outputMint: zAddress,
      amount: z.string().regex(/^[1-9]\d{0,19}$/, 'amount must be a positive integer string (raw units)'),
      slippageBps: z.number().int().min(1).max(500).optional(), // max 5%
    }),
  );
  if (body.inputMint === body.outputMint) throw err(400, 'SAME_MINT', 'Input and output mint must differ');
  const qs = new URLSearchParams({
    inputMint: body.inputMint,
    outputMint: body.outputMint,
    amount: body.amount,
    taker: wallet,
  });
  if (body.slippageBps) qs.set('slippageBps', String(body.slippageBps));
  if (c.env.JUP_REFERRAL_ACCOUNT) {
    qs.set('referralAccount', c.env.JUP_REFERRAL_ACCOUNT);
    qs.set('referralFee', String(REFERRAL_FEE_BPS));
  }
  let res: Response;
  try {
    res = await http.fetch(`${JUP_BASE}/order?${qs}`, { headers: jupHeaders(c.env), signal: AbortSignal.timeout(10_000) });
  } catch {
    throw err(502, 'UPSTREAM_ERROR', 'Jupiter unreachable');
  }
  const data: any = await res.json().catch(() => null);
  if (!res.ok || !data) {
    return c.json(errorBody('UPSTREAM_ERROR', `Jupiter responded ${res.status}`, data ?? undefined), res.status as any);
  }
  const now = Date.now();
  if (data.requestId) {
    await c.env.DB.prepare(
      `INSERT OR IGNORE INTO swaps (wallet, request_id, input_mint, output_mint, in_amount, out_amount, usd_value, fee_bps, fee_mint, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ordered', ?, ?)`,
    )
      .bind(
        wallet,
        String(data.requestId),
        body.inputMint,
        body.outputMint,
        String(data.inAmount ?? body.amount),
        data.outAmount != null ? String(data.outAmount) : null,
        Number.isFinite(Number(data.inUsdValue)) ? Number(data.inUsdValue) : null,
        Number.isFinite(Number(data.feeBps)) ? Number(data.feeBps) : null,
        data.feeMint ?? null,
        now,
        now,
      )
      .run();
  }
  return c.json(data);
});

swapRoutes.post('/execute', async (c) => {
  const wallet = c.get('wallet')!;
  const body = await parseJson(
    c,
    z.object({
      signedTransaction: z.string().min(100).max(10_000).regex(/^[A-Za-z0-9+/]+={0,2}$/, 'base64 transaction'),
      requestId: z.string().min(1).max(200),
    }),
  );
  const row = await c.env.DB.prepare('SELECT wallet FROM swaps WHERE request_id = ?').bind(body.requestId).first<{ wallet: string }>();
  if (!row || row.wallet !== wallet) throw err(404, 'ORDER_NOT_FOUND', 'Unknown order for this wallet');
  let res: Response;
  try {
    res = await http.fetch(`${JUP_BASE}/execute`, {
      method: 'POST',
      headers: { ...jupHeaders(c.env), 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw err(502, 'UPSTREAM_ERROR', 'Jupiter unreachable');
  }
  const data: any = await res.json().catch(() => null);
  const ok = res.ok && data && (data.status === 'Success' || data.signature);
  await c.env.DB.prepare('UPDATE swaps SET signature = COALESCE(?, signature), status = ?, updated_at = ? WHERE request_id = ?')
    .bind(data?.signature ?? null, ok ? 'executed' : 'failed', Date.now(), body.requestId)
    .run();
  // TODO(verification): a cron job verifies executed swaps on-chain (signer == wallet, referral fee landed,
  // ≥ $5, no 10-minute round trips), then credits +20 XP (max 10/day) and writes the weekly rebate ledger.
  if (!res.ok || !data) {
    return c.json(errorBody('UPSTREAM_ERROR', `Jupiter responded ${res.status}`, data ?? undefined), res.status as any);
  }
  return c.json(data);
});
