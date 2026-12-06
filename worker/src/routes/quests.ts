import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../env';
import { err } from '../lib/errors';
import { addBites, awardXp, getPet, petView, requireUserAndPet } from '../lib/store';
import { isoWeek, utcDay } from '../lib/time';
import { parseParams } from '../lib/validate';

export const questRoutes = new Hono<AppEnv>();

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  period: 'day' | 'week';
  target: number;
  xp: number;
  bites: number;
  stub?: boolean;
}

export const QUESTS: QuestDef[] = [
  { id: 'visit', title: 'Visit Kibo', description: 'Open the app and say hi', period: 'day', target: 1, xp: 10, bites: 20 },
  { id: 'guess', title: 'Guess a candle', description: 'Will the next hour go up or down?', period: 'day', target: 1, xp: 15, bites: 30 },
  { id: 'trade', title: 'Make a transfer or swap', description: 'Any verified transfer or swap', period: 'day', target: 1, xp: 20, bites: 40 },
  { id: 'scan', title: 'Scan a token', description: 'Check a token before you buy', period: 'day', target: 1, xp: 10, bites: 20 },
  {
    id: 'hold-week',
    title: 'Hold steady this week',
    description: 'Check in 7 days in a row without panic selling',
    period: 'week',
    target: 7,
    xp: 100,
    bites: 150,
    stub: true, // TODO: use daily balance snapshots; currently based on the check-in streak
  },
];

async function progressFor(env: Env, wallet: string, q: QuestDef, now: number): Promise<number> {
  const day = utcDay(now);
  const one = async (sql: string, ...args: unknown[]) =>
    ((await env.DB.prepare(sql).bind(...args).first<{ n: number }>())?.n ?? 0) as number;
  switch (q.id) {
    case 'visit':
      return one('SELECT COUNT(*) AS n FROM users WHERE wallet = ? AND last_seen_day = ?', wallet, day);
    case 'guess':
      return one('SELECT COUNT(*) AS n FROM guesses WHERE wallet = ? AND day = ?', wallet, day);
    case 'trade':
      return one(
        "SELECT COUNT(*) AS n FROM xp_events WHERE wallet = ? AND day = ? AND source IN ('transfer','swap')",
        wallet,
        day,
      );
    case 'scan':
      return one("SELECT COUNT(*) AS n FROM xp_events WHERE wallet = ? AND day = ? AND source = 'scan'", wallet, day);
    case 'hold-week':
      return one('SELECT streak AS n FROM users WHERE wallet = ?', wallet);
    default:
      return 0;
  }
}

const periodOf = (q: QuestDef, now: number) => (q.period === 'day' ? utcDay(now) : isoWeek(now));

questRoutes.get('/', async (c) => {
  const wallet = c.get('wallet')!;
  const now = Date.now();
  await requireUserAndPet(c.env, wallet);
  const claims = await c.env.DB.prepare('SELECT quest_id, period FROM quests_claims WHERE wallet = ? AND period IN (?, ?)')
    .bind(wallet, utcDay(now), isoWeek(now))
    .all<{ quest_id: string; period: string }>();
  const claimed = new Set(claims.results.map((r) => `${r.quest_id}:${r.period}`));
  const quests = await Promise.all(
    QUESTS.map(async (q) => {
      const period = periodOf(q, now);
      const progress = Math.min(q.target, await progressFor(c.env, wallet, q, now));
      return {
        ...q,
        periodId: period,
        progress,
        complete: progress >= q.target,
        claimed: claimed.has(`${q.id}:${period}`),
      };
    }),
  );
  return c.json({ day: utcDay(now), week: isoWeek(now), quests });
});

questRoutes.post('/:id/claim', async (c) => {
  const wallet = c.get('wallet')!;
  const { id } = parseParams(c, z.object({ id: z.string().regex(/^[a-z-]{1,32}$/) }));
  const q = QUESTS.find((x) => x.id === id);
  if (!q) throw err(404, 'QUEST_NOT_FOUND', 'Unknown quest');
  const now = Date.now();
  await requireUserAndPet(c.env, wallet);
  const progress = await progressFor(c.env, wallet, q, now);
  if (progress < q.target) throw err(409, 'QUEST_INCOMPLETE', `Progress ${progress}/${q.target}`);
  const period = periodOf(q, now);
  const ins = await c.env.DB.prepare(
    'INSERT OR IGNORE INTO quests_claims (wallet, quest_id, period, xp, bites, claimed_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
    .bind(wallet, q.id, period, q.xp, q.bites, now)
    .run();
  if (!ins.meta.changes) throw err(409, 'ALREADY_CLAIMED', 'Quest reward already claimed');
  const ref = `${wallet}:${q.id}:${period}`;
  const credited = await awardXp(c.env, wallet, 'quest', ref, q.xp, now);
  await addBites(c.env, wallet, q.bites, 'quest', ref, now);
  const pet = await getPet(c.env, wallet);
  return c.json({ claimed: true, questId: q.id, xp: credited || q.xp, bites: q.bites, pet: pet ? petView(pet) : null });
});
