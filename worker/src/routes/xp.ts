import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { err } from '../lib/errors';
import { CAPS, CHECKIN_BITES, checkinXp, nextStreak, streakMultiplier, XP } from '../lib/game';
import { fetchParsedTransaction, verifyTransferTx } from '../lib/solana';
import { addBites, awardXp, countXpToday, getPet, petView, requireUserAndPet } from '../lib/store';
import { previousUtcDay, utcDay } from '../lib/time';
import { parseJson, zAddress, zSignature } from '../lib/validate';

export const xpRoutes = new Hono<AppEnv>();

async function result(c: any, wallet: string, source: string, xp: number, extra: Record<string, unknown> = {}) {
  const pet = await getPet(c.env, wallet);
  return c.json({ credited: true, source, xp, ...extra, pet: pet ? petView(pet) : null });
}

xpRoutes.post('/checkin', async (c) => {
  const wallet = c.get('wallet')!;
  const now = Date.now();
  const today = utcDay(now);
  const { user } = await requireUserAndPet(c.env, wallet);
  if (user.last_checkin_day === today) throw err(409, 'ALREADY_CHECKED_IN', 'Already checked in today (UTC)');
  const streak = nextStreak(user.streak, user.last_checkin_day, today, previousUtcDay(today));
  const xp = checkinXp(streak);
  const credited = await awardXp(c.env, wallet, 'checkin', `${wallet}:${today}`, xp, now);
  if (!credited) throw err(409, 'ALREADY_CHECKED_IN', 'Already checked in today (UTC)');
  await c.env.DB.prepare('UPDATE users SET streak = ?1, last_checkin_day = ?2, updated_at = ?3 WHERE wallet = ?4')
    .bind(streak, today, now, wallet)
    .run();
  await addBites(c.env, wallet, CHECKIN_BITES, 'checkin', `${wallet}:${today}`, now);
  return result(c, wallet, 'checkin', credited, { streak, multiplier: streakMultiplier(streak), bites: CHECKIN_BITES });
});

xpRoutes.post('/scan', async (c) => {
  const wallet = c.get('wallet')!;
  const { mint } = await parseJson(c, z.object({ mint: zAddress }));
  const now = Date.now();
  if ((await countXpToday(c.env, wallet, 'scan', now)) >= CAPS.scanPerDay) {
    throw err(409, 'DAILY_CAP_REACHED', `Scan XP is limited to ${CAPS.scanPerDay} tokens per day`);
  }
  await requireUserAndPet(c.env, wallet);
  const ok = await awardXp(c.env, wallet, 'scan', `${wallet}:${utcDay(now)}:${mint}`, XP.scan, now);
  if (!ok) throw err(409, 'ALREADY_CREDITED', 'This token was already scanned today');
  return result(c, wallet, 'scan', ok);
});

xpRoutes.post('/skip', async (c) => {
  const wallet = c.get('wallet')!;
  const { mint } = await parseJson(c, z.object({ mint: zAddress }));
  const verdict = await c.env.KV.get(`risk:${wallet}:${mint}`);
  if (verdict !== 'caution' && verdict !== 'high') {
    throw err(409, 'NOT_RISKY', 'Skip XP needs a caution/high risk check of this token in the last hour (GET /risk/:address)');
  }
  await requireUserAndPet(c.env, wallet);
  const ok = await awardXp(c.env, wallet, 'skip', `${wallet}:${mint}`, XP.skip);
  if (!ok) throw err(409, 'ALREADY_CREDITED', 'Skip XP for this token was already credited');
  return result(c, wallet, 'skip', ok, { verdict });
});

xpRoutes.post('/transfer', async (c) => {
  const wallet = c.get('wallet')!;
  const { signature } = await parseJson(c, z.object({ signature: zSignature }));
  const now = Date.now();
  const dup = await c.env.DB.prepare("SELECT 1 FROM xp_events WHERE source = 'transfer' AND ref = ?").bind(signature).first();
  if (dup) throw err(409, 'ALREADY_CREDITED', 'This transaction was already credited');
  if ((await countXpToday(c.env, wallet, 'transfer', now)) >= CAPS.transferPerDay) {
    throw err(409, 'DAILY_CAP_REACHED', `Transfer XP is limited to ${CAPS.transferPerDay} per day`);
  }
  const rpcUrl = c.env.CLUSTER === 'mainnet' ? c.env.RPC_MAINNET : c.env.RPC_DEVNET;
  let tx;
  try {
    tx = await fetchParsedTransaction(rpcUrl, signature);
  } catch (e) {
    throw err(502, 'RPC_ERROR', `Could not fetch transaction: ${(e as Error).message}`);
  }
  const check = verifyTransferTx(tx, wallet, now);
  if (!check.ok) throw err(400, 'TX_NOT_ELIGIBLE', check.reason);
  await requireUserAndPet(c.env, wallet);
  const ok = await awardXp(c.env, wallet, 'transfer', signature, XP.transfer, now);
  if (!ok) throw err(409, 'ALREADY_CREDITED', 'This transaction was already credited');
  return result(c, wallet, 'transfer', ok, { kind: check.kind, cluster: c.env.CLUSTER });
});
