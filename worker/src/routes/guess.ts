import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../env';
import { latestPoolClose } from '../lib/coingecko';
import { err } from '../lib/errors';
import { CAPS, XP } from '../lib/game';
import { awardXp, requireUserAndPet } from '../lib/store';
import { HOUR, utcDay } from '../lib/time';
import { parseJson, zNetwork, zOnchainAddress } from '../lib/validate';

export const guessRoutes = new Hono<AppEnv>();

guessRoutes.post('/', async (c) => {
  const wallet = c.get('wallet')!;
  const body = await parseJson(
    c,
    z.object({
      network: zNetwork.default('solana'),
      pool: zOnchainAddress,
      symbol: z
        .string()
        .trim()
        .min(1)
        .max(20)
        .regex(/^[\p{L}\p{N}$._-]+$/u),
      direction: z.enum(['up', 'down']),
    }),
  );
  const now = Date.now();
  const day = utcDay(now);
  await requireUserAndPet(c.env, wallet);
  const n = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM guesses WHERE wallet = ? AND day = ?')
    .bind(wallet, day)
    .first<{ n: number }>();
  if ((n?.n ?? 0) >= CAPS.guessesPerDay) throw err(409, 'DAILY_CAP_REACHED', `Max ${CAPS.guessesPerDay} guesses per day`);
  const price = await latestPoolClose(c.env, body.network, body.pool);
  if (price === null) throw err(502, 'NO_PRICE', 'Could not read the latest candle for this pool from CoinGecko');
  const r = await c.env.DB.prepare(
    `INSERT INTO guesses (wallet, network, pool, symbol, direction, start_price, day, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  )
    .bind(wallet, body.network, body.pool, body.symbol, body.direction, price, day, now)
    .first<{ id: number }>();
  return c.json({
    id: r!.id,
    ...body,
    startPrice: price,
    status: 'pending',
    resolvesAt: new Date(now + HOUR).toISOString(),
    rewardXp: XP.guessWin,
  });
});

guessRoutes.get('/', async (c) => {
  const wallet = c.get('wallet')!;
  const rows = await c.env.DB.prepare('SELECT * FROM guesses WHERE wallet = ? ORDER BY created_at DESC LIMIT 50')
    .bind(wallet)
    .all();
  return c.json({ guesses: rows.results });
});

/** Pure: did the guess win? Ties are void. */
export function judgeGuess(direction: 'up' | 'down', start: number, end: number): 'won' | 'lost' | 'void' {
  if (end === start) return 'void';
  return end > start === (direction === 'up') ? 'won' : 'lost';
}

interface GuessRow {
  id: number;
  wallet: string;
  network: string;
  pool: string;
  direction: 'up' | 'down';
  start_price: number;
  created_at: number;
}

/** Cron: resolve pending guesses older than 1h using the latest OHLCV close. */
export async function resolveGuesses(env: Env, now = Date.now(), batch = 50) {
  const rows = await env.DB.prepare(
    "SELECT * FROM guesses WHERE status = 'pending' AND created_at <= ? ORDER BY created_at LIMIT ?",
  )
    .bind(now - HOUR, batch)
    .all<GuessRow>();
  const priceCache = new Map<string, number | null>();
  let resolved = 0;
  for (const g of rows.results) {
    const key = `${g.network}:${g.pool}`;
    if (!priceCache.has(key)) priceCache.set(key, await latestPoolClose(env, g.network, g.pool));
    const end = priceCache.get(key);
    if (end == null) {
      // Give up after 24h without data.
      if (now - g.created_at > 24 * HOUR) {
        await env.DB.prepare("UPDATE guesses SET status = 'void', resolved_at = ? WHERE id = ?").bind(now, g.id).run();
      }
      continue;
    }
    const status = judgeGuess(g.direction, g.start_price, end);
    const r = await env.DB.prepare(
      "UPDATE guesses SET status = ?, end_price = ?, resolved_at = ? WHERE id = ? AND status = 'pending'",
    )
      .bind(status, end, now, g.id)
      .run();
    if (r.meta.changes && status === 'won') await awardXp(env, g.wallet, 'guess', String(g.id), XP.guessWin, now);
    resolved++;
  }
  return resolved;
}
