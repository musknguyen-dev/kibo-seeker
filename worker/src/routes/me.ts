import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { CAPS, CHECKIN_BASE_XP, computeMood, feedFedAt, FOOD, foodPct, rebateTier, XP } from '../lib/game';
import { bitesBalance, petView, requireUserAndPet } from '../lib/store';
import { utcDay } from '../lib/time';
import { equippedOutfit } from './shop';

export const meRoutes = new Hono<AppEnv>();

meRoutes.get('/', async (c) => {
  const wallet = c.get('wallet')!;
  const now = Date.now();
  const { user, pet } = await requireUserAndPet(c.env, wallet);
  const prevSeen = user.last_seen_at;
  // Visiting feeds Kibo a little (at most once every few hours) and completes the "Visit Kibo" quest.
  const visitFeeds = prevSeen == null || now - prevSeen >= FOOD.visitEveryHours * 3_600_000;
  const fedAt = visitFeeds ? feedFedAt(pet.fed_at, now, FOOD.visit) : pet.fed_at;
  const mood = computeMood({ now, lastSeenAt: prevSeen ?? now, streak: user.streak, food: foodPct(fedAt, now) });
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET last_seen_at = ?1, last_seen_day = ?2, updated_at = ?1 WHERE wallet = ?3').bind(
      now,
      utcDay(now),
      wallet,
    ),
    c.env.DB.prepare('UPDATE pets SET fed_at = ?1, mood = ?2 WHERE wallet = ?3').bind(fedAt, mood, wallet),
  ]);
  const [bites, outfit] = await Promise.all([bitesBalance(c.env, wallet), equippedOutfit(c.env, wallet)]);
  return c.json({
    user: { wallet, sgtMint: user.sgt_mint, createdAt: user.created_at },
    pet: {
      ...petView({ ...pet, mood, fed_at: fedAt }),
      moodInputs: {
        lastSeenAt: prevSeen,
        hoursSinceVisit: prevSeen ? Math.round(((now - prevSeen) / 3_600_000) * 10) / 10 : null,
        streak: user.streak,
        pnl24hPct: null, // computed in the app from live balances; server-side PnL is a TODO
      },
    },
    bites,
    outfit,
    streak: user.streak,
    lastCheckinDay: user.last_checkin_day,
    rebateTier: rebateTier(pet.level),
    cluster: c.env.CLUSTER,
    // The real rules, so the app's "how to grow" sheets never drift from the server.
    rules: {
      food: { ...FOOD, visitFed: visitFeeds },
      xp: { checkin: CHECKIN_BASE_XP, ...XP, caps: CAPS },
      rebates: [
        { level: 5, pct: 25 },
        { level: 10, pct: 50 },
        { level: 15, pct: 75 },
        { level: 20, pct: 100 },
      ],
    },
  });
});
