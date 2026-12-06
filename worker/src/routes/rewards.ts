import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../env';
import { err } from '../lib/errors';
import { authorityUmi } from '../lib/kibo-nft';
import { getLamports } from '../lib/solana';
import { mintRewardTokens, sendSol } from '../lib/spl';
import { addBites, awardXp, bitesBalance, requireUserAndPet } from '../lib/store';
import { isoWeek, utcDay } from '../lib/time';
import { parseJson } from '../lib/validate';

// Rewards shop. Users spend Bites (earned from quests, check-ins, swaps; never sold for money) on:
//  - boosts: XP packs, a food refill, a daily lucky box (XP / Bites / $KIBO, no real-money tokens in the box)
//  - tokens: $KIBO and test SOL paid on DEVNET from the Kibo authority; mainnet tokens are listed for launch
//  - drops: free one-time rewards when Kibo reaches a level
// Order of operations keeps it safe: reserve a limit slot → debit Bites atomically → deliver → refund on failure.

export type RewardKind = 'xp' | 'food' | 'box' | 'sol' | 'kibo' | 'mainnet';
export type RewardSection = 'boost' | 'token' | 'drop';
export interface Reward {
  id: string;
  section: RewardSection;
  kind: RewardKind;
  title: string;
  subtitle: string;
  cost: number; // Bites
  minLevel: number;
  limit: number;
  per: 'day' | 'week' | 'once';
  amount: number; // XP, lamports, or $KIBO whole units (6 decimals on-chain), or display amount for mainnet
  symbol?: string;
  coingeckoId?: string;
}

const SOL = 1_000_000_000;
export const REWARDS: Reward[] = [
  // Boosts
  { id: 'xp-snack', section: 'boost', kind: 'xp', title: 'Snack pack', subtitle: '+50 XP right away', cost: 120, minLevel: 1, limit: 3, per: 'day', amount: 50 },
  { id: 'xp-feast', section: 'boost', kind: 'xp', title: 'Feast pack', subtitle: '+200 XP right away', cost: 400, minLevel: 2, limit: 2, per: 'day', amount: 200 },
  { id: 'xp-mega', section: 'boost', kind: 'xp', title: 'Mega pack', subtitle: '+600 XP right away', cost: 1000, minLevel: 4, limit: 1, per: 'day', amount: 600 },
  { id: 'food-full', section: 'boost', kind: 'food', title: 'Full belly', subtitle: 'Fill Kibo’s food bar', cost: 60, minLevel: 1, limit: 3, per: 'day', amount: 0 },
  { id: 'lucky-box', section: 'boost', kind: 'box', title: 'Lucky box', subtitle: 'XP, Bites or $KIBO inside', cost: 250, minLevel: 1, limit: 1, per: 'day', amount: 0 },
  // Tokens
  { id: 'kibo-100', section: 'token', kind: 'kibo', title: '100 KIBO', subtitle: 'Kibo reward token', cost: 300, minLevel: 1, limit: 3, per: 'day', amount: 100, symbol: 'KIBO' },
  { id: 'kibo-1k', section: 'token', kind: 'kibo', title: '1,000 KIBO', subtitle: 'Weekly big bag', cost: 2500, minLevel: 5, limit: 1, per: 'week', amount: 1000, symbol: 'KIBO' },
  { id: 'sol-01', section: 'token', kind: 'sol', title: '0.01 SOL', subtitle: 'Sent to your wallet', cost: 600, minLevel: 2, limit: 1, per: 'day', amount: 0.01 * SOL, symbol: 'SOL', coingeckoId: 'solana' },
  { id: 'bonk-50k', section: 'token', kind: 'mainnet', title: '50,000 BONK', subtitle: 'Opens at mainnet launch', cost: 1500, minLevel: 3, limit: 1, per: 'week', amount: 50_000, symbol: 'BONK', coingeckoId: 'bonk' },
  { id: 'jup-1', section: 'token', kind: 'mainnet', title: '1 JUP', subtitle: 'Opens at mainnet launch', cost: 2000, minLevel: 5, limit: 1, per: 'week', amount: 1, symbol: 'JUP', coingeckoId: 'jupiter-exchange-solana' },
  { id: 'usdc-1', section: 'token', kind: 'mainnet', title: '1 USDC', subtitle: 'Opens at mainnet launch', cost: 3000, minLevel: 5, limit: 1, per: 'week', amount: 1, symbol: 'USDC', coingeckoId: 'usd-coin' },
  // Level drops (free, once)
  { id: 'drop-lv2', section: 'drop', kind: 'kibo', title: '200 KIBO', subtitle: 'Reach level 2', cost: 0, minLevel: 2, limit: 1, per: 'once', amount: 200, symbol: 'KIBO' },
  { id: 'drop-lv3', section: 'drop', kind: 'sol', title: '0.02 SOL', subtitle: 'Reach level 3', cost: 0, minLevel: 3, limit: 1, per: 'once', amount: 0.02 * SOL, symbol: 'SOL', coingeckoId: 'solana' },
  { id: 'drop-lv5', section: 'drop', kind: 'kibo', title: '1,000 KIBO', subtitle: 'Reach level 5', cost: 0, minLevel: 5, limit: 1, per: 'once', amount: 1000, symbol: 'KIBO' },
  { id: 'drop-lv10', section: 'drop', kind: 'kibo', title: '5,000 KIBO', subtitle: 'Reach level 10', cost: 0, minLevel: 10, limit: 1, per: 'once', amount: 5000, symbol: 'KIBO' },
  { id: 'drop-lv15', section: 'drop', kind: 'mainnet', title: '100,000 BONK', subtitle: 'Reach level 15', cost: 0, minLevel: 15, limit: 1, per: 'once', amount: 100_000, symbol: 'BONK', coingeckoId: 'bonk' },
  { id: 'drop-lv20', section: 'drop', kind: 'mainnet', title: '5 JUP', subtitle: 'Reach level 20', cost: 0, minLevel: 20, limit: 1, per: 'once', amount: 5, symbol: 'JUP', coingeckoId: 'jupiter-exchange-solana' },
];

const SOL_DAILY_BUDGET = 3 * SOL; // all SOL rewards together, per UTC day
const MIN_AUTHORITY_FOR_SOL = 0.5 * SOL; // keep enough to keep minting pets

export function periodKey(per: Reward['per'], now = Date.now()) {
  return per === 'day' ? utcDay(now) : per === 'week' ? isoWeek(now) : 'once';
}

export type BoxResult = { type: 'xp' | 'bites' | 'kibo'; amount: number };
/** Lucky box roll. `r` in [0,1). Expected value stays below the 250-Bite price. */
export function rollBox(r: number, r2: number): BoxResult {
  if (r < 0.05) return { type: 'xp', amount: 500 }; // jackpot
  if (r < 0.45) return { type: 'xp', amount: 30 + Math.floor(r2 * 121) }; // 30–150
  if (r < 0.75) return { type: 'bites', amount: 100 + Math.floor(r2 * 301) }; // 100–400
  return { type: 'kibo', amount: 50 + Math.floor(r2 * 451) }; // 50–500
}
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

async function usedCounts(env: Env, wallet: string, now: number) {
  const day = utcDay(now);
  const week = isoWeek(now);
  const rows = await env.DB.prepare(
    `SELECT reward_id, period, COUNT(*) AS n FROM reward_redemptions
     WHERE wallet = ? AND status != 'refunded' AND period IN (?, ?, 'once') GROUP BY reward_id, period`,
  )
    .bind(wallet, day, week)
    .all<{ reward_id: string; period: string; n: number }>();
  const m = new Map<string, number>();
  for (const r of rows.results) m.set(`${r.reward_id}|${r.period}`, r.n);
  return (rw: Reward) => m.get(`${rw.id}|${periodKey(rw.per, now)}`) ?? 0;
}

export const rewardRoutes = new Hono<AppEnv>();

rewardRoutes.get('/', async (c) => {
  const wallet = c.get('wallet')!;
  const now = Date.now();
  const { pet } = await requireUserAndPet(c.env, wallet);
  const [balance, used, history] = await Promise.all([
    bitesBalance(c.env, wallet),
    usedCounts(c.env, wallet, now),
    c.env.DB.prepare(`SELECT id, reward_id, cost, status, result, signature, created_at FROM reward_redemptions WHERE wallet = ? AND status != 'pending' ORDER BY id DESC LIMIT 20`)
      .bind(wallet)
      .all<{ id: number; reward_id: string; cost: number; status: string; result: string | null; signature: string | null; created_at: number }>(),
  ]);
  const devnet = c.env.CLUSTER === 'devnet';
  const items = REWARDS.map((r) => {
    const n = used(r);
    const tokenReady = r.kind === 'kibo' ? !!c.env.KIBO_TOKEN_MINT && devnet : r.kind === 'sol' ? devnet : true;
    const state =
      r.kind === 'mainnet' ? 'launch' : !tokenReady ? 'unavailable' : pet.level < r.minLevel ? 'locked' : n >= r.limit ? (r.per === 'once' ? 'claimed' : 'limit') : 'available';
    return { ...r, used: n, left: Math.max(0, r.limit - n), state };
  });
  return c.json({
    balance,
    level: pet.level,
    cluster: c.env.CLUSTER,
    kiboMint: c.env.KIBO_TOKEN_MINT ?? null,
    items,
    history: history.results.map((h) => ({ ...h, result: h.result ? JSON.parse(h.result) : null, title: REWARDS.find((r) => r.id === h.reward_id)?.title ?? h.reward_id })),
  });
});

rewardRoutes.post('/redeem', async (c) => {
  const wallet = c.get('wallet')!;
  const { id } = await parseJson(c, z.object({ id: z.string().regex(/^[a-z0-9-]{1,40}$/) }));
  const reward = REWARDS.find((r) => r.id === id);
  if (!reward) throw err(404, 'REWARD_NOT_FOUND', 'Unknown reward');
  if (reward.kind === 'mainnet') throw err(409, 'MAINNET_ONLY', `${reward.symbol} rewards open when Kibo launches on mainnet.`);
  const env = c.env;
  const now = Date.now();
  const { pet } = await requireUserAndPet(env, wallet);
  if (pet.level < reward.minLevel) throw err(409, 'LEVEL_TOO_LOW', `Reach level ${reward.minLevel} to unlock this.`);

  // Make sure we can actually pay before taking any Bites.
  const onchain = reward.kind === 'sol' || reward.kind === 'kibo';
  if (onchain && env.CLUSTER !== 'devnet') throw err(409, 'DEVNET_ONLY', 'Token rewards are paid on devnet during the beta.');
  if (reward.kind === 'kibo' && !env.KIBO_TOKEN_MINT) throw err(503, 'KIBO_NOT_READY', 'The KIBO reward token is not set up yet.');
  const umi = onchain ? (await authorityUmi(env)).umi : null;
  const budgetKey = `sol-budget:${utcDay(now)}`;
  if (reward.kind === 'sol') {
    const spent = Number((await env.KV.get(budgetKey)) ?? '0');
    if (spent + reward.amount > SOL_DAILY_BUDGET) throw err(429, 'REWARD_BUDGET', 'Today’s SOL rewards are all given out. Try again tomorrow.');
    const bal = await getLamports(env.RPC_DEVNET, umi!.identity.publicKey.toString());
    if (bal < BigInt(MIN_AUTHORITY_FOR_SOL + reward.amount)) throw err(503, 'REWARD_BUDGET', 'SOL rewards are paused while the reward wallet is refilled.');
  }

  // 1) Reserve a slot (single statement → the limit can't be raced).
  const period = periodKey(reward.per, now);
  const slot = await env.DB.prepare(
    `INSERT INTO reward_redemptions (wallet, reward_id, period, cost, status, created_at)
     SELECT ?1, ?2, ?3, ?4, 'pending', ?5
     WHERE (SELECT COUNT(*) FROM reward_redemptions WHERE wallet = ?1 AND reward_id = ?2 AND period = ?3 AND status != 'refunded') < ?6`,
  )
    .bind(wallet, reward.id, period, reward.cost, now, reward.limit)
    .run();
  if (!slot.meta.changes) {
    throw err(409, 'LIMIT_REACHED', reward.per === 'once' ? 'Already claimed.' : `You’ve used this ${reward.limit === 1 ? '' : `${reward.limit} times `}${reward.per === 'day' ? 'today' : 'this week'}.`);
  }
  const rid = Number(slot.meta.last_row_id);
  const finish = (status: string, result: unknown, signature: string | null = null) =>
    env.DB.prepare('UPDATE reward_redemptions SET status = ?, result = ?, signature = ? WHERE id = ?').bind(status, JSON.stringify(result), signature, rid).run();

  // 2) Debit Bites atomically (only if the balance covers it).
  if (reward.cost > 0) {
    const debit = await env.DB.prepare(
      `INSERT INTO bites_ledger (wallet, delta, reason, ref, created_at)
       SELECT ?1, ?2, 'reward', ?3, ?4
       WHERE (SELECT COALESCE(SUM(delta), 0) FROM bites_ledger WHERE wallet = ?1) >= ?5`,
    )
      .bind(wallet, -reward.cost, `redeem:${rid}`, now, reward.cost)
      .run();
    if (!debit.meta.changes) {
      await env.DB.prepare('DELETE FROM reward_redemptions WHERE id = ?').bind(rid).run();
      throw err(409, 'NOT_ENOUGH_BITES', `You need ${reward.cost} Bites.`);
    }
  }

  // 3) Deliver. Anything that fails before a transaction is sent gets the Bites back.
  const refund = async (why: string) => {
    if (reward.cost > 0) await addBites(env, wallet, reward.cost, 'refund', `redeem:${rid}`, Date.now());
    await finish('refunded', { error: why });
  };
  let result: { type: string; amount: number; symbol?: string };
  let signature: string | null = null;
  try {
    if (reward.kind === 'xp') {
      await awardXp(env, wallet, 'reward', `redeem:${rid}`, reward.amount, now);
      result = { type: 'xp', amount: reward.amount };
    } else if (reward.kind === 'food') {
      await env.DB.prepare('UPDATE pets SET fed_at = ?, updated_at = ? WHERE wallet = ?').bind(now, now, wallet).run();
      result = { type: 'food', amount: 1 };
    } else if (reward.kind === 'box') {
      let roll = rollBox(rand(), rand());
      if (roll.type === 'kibo' && (!env.KIBO_TOKEN_MINT || env.CLUSTER !== 'devnet')) roll = { type: 'bites', amount: roll.amount };
      if (roll.type === 'xp') await awardXp(env, wallet, 'reward', `redeem:${rid}`, roll.amount, now);
      if (roll.type === 'bites') await addBites(env, wallet, roll.amount, 'box', `redeem:${rid}`, now);
      if (roll.type === 'kibo') {
        const { umi: u } = await authorityUmi(env);
        signature = await mintRewardTokens(u, wallet, env.KIBO_TOKEN_MINT!, BigInt(roll.amount) * 1_000_000n);
      }
      result = { type: roll.type, amount: roll.amount, symbol: roll.type === 'kibo' ? 'KIBO' : undefined };
    } else if (reward.kind === 'kibo') {
      signature = await mintRewardTokens(umi!, wallet, env.KIBO_TOKEN_MINT!, BigInt(reward.amount) * 1_000_000n);
      result = { type: 'token', amount: reward.amount, symbol: 'KIBO' };
    } else {
      const spent = Number((await env.KV.get(budgetKey)) ?? '0');
      await env.KV.put(budgetKey, String(spent + reward.amount), { expirationTtl: 172_800 });
      signature = await sendSol(umi!, wallet, BigInt(reward.amount));
      result = { type: 'token', amount: reward.amount / SOL, symbol: 'SOL' };
    }
  } catch (e) {
    await refund((e as Error).message ?? 'delivery failed');
    throw err(502, 'REWARD_FAILED', 'We couldn’t deliver this reward. Your Bites were returned.');
  }
  await finish('done', result, signature);
  return c.json({ ok: true, reward: { id: reward.id, title: reward.title }, result, signature, cluster: env.CLUSTER, balance: await bitesBalance(env, wallet) });
});
