import type { Env } from '../env';
import { applyFoodBonus, DEFAULT_PET_NAME, feedFedAt, FOOD, foodPct, foodState, foodXpBonusPct, xpForLevel, type Form } from './game';
import { utcDay } from './time';

export interface UserRow {
  wallet: string;
  sgt_mint: string | null;
  streak: number;
  last_checkin_day: string | null;
  last_seen_at: number | null;
  last_seen_day: string | null;
  created_at: number;
  updated_at: number;
}

export interface PetRow {
  wallet: string;
  asset: string | null;
  name: string;
  level: number;
  xp: number;
  xp_total: number;
  form: Form;
  mood: string;
  fed_at: number | null;
  mint_signature: string | null;
  last_onchain_sig: string | null;
  created_at: number;
  updated_at: number;
}

export async function upsertUser(env: Env, wallet: string, sgtMint: string | null, now = Date.now()) {
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO users (wallet, sgt_mint, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)
       ON CONFLICT(wallet) DO UPDATE SET sgt_mint = COALESCE(?2, users.sgt_mint), updated_at = ?3`,
    ).bind(wallet, sgtMint, now),
    env.DB.prepare(
      `INSERT OR IGNORE INTO pets (wallet, name, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)`,
    ).bind(wallet, DEFAULT_PET_NAME, now),
  ]);
}

export async function getUser(env: Env, wallet: string): Promise<UserRow | null> {
  return env.DB.prepare('SELECT * FROM users WHERE wallet = ?').bind(wallet).first<UserRow>();
}

export async function getPet(env: Env, wallet: string): Promise<PetRow | null> {
  return env.DB.prepare('SELECT * FROM pets WHERE wallet = ?').bind(wallet).first<PetRow>();
}

/** Ensures user + pet rows exist (a valid JWT implies the user signed in at least once). */
export async function requireUserAndPet(env: Env, wallet: string): Promise<{ user: UserRow; pet: PetRow }> {
  let [user, pet] = await Promise.all([getUser(env, wallet), getPet(env, wallet)]);
  if (!user || !pet) {
    await upsertUser(env, wallet, null);
    [user, pet] = await Promise.all([getUser(env, wallet), getPet(env, wallet)]);
  }
  return { user: user!, pet: pet! };
}

/**
 * Credits XP exactly once per (source, ref) and returns the XP actually credited (0 = already credited).
 * The UNIQUE(source, ref) constraint is the guard; daily caps are checked by callers.
 * Food: earned XP gets +10% while Kibo is full and -25% while hungry, and every action feeds Kibo a little.
 * Reward XP packs (source 'reward') are bought with Bites, so they pay out exactly and don't feed.
 */
export async function awardXp(
  env: Env,
  wallet: string,
  source: string,
  ref: string,
  amount: number,
  now = Date.now(),
): Promise<number> {
  const exact = source === 'reward';
  const pet = exact ? null : await env.DB.prepare('SELECT fed_at FROM pets WHERE wallet = ?').bind(wallet).first<{ fed_at: number | null }>();
  const credited = exact ? amount : applyFoodBonus(amount, foodPct(pet?.fed_at ?? null, now));
  const ins = await env.DB.prepare(
    `INSERT OR IGNORE INTO xp_events (wallet, source, ref, amount, day, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(wallet, source, ref, credited, utcDay(now), now)
    .run();
  if (!ins.meta.changes) return 0;
  if (exact) {
    await env.DB.prepare(`UPDATE pets SET xp = xp + ?1, xp_total = xp_total + ?1, updated_at = ?2 WHERE wallet = ?3`).bind(credited, now, wallet).run();
  } else {
    const fed = feedFedAt(pet?.fed_at ?? null, now, FOOD.action);
    await env.DB.prepare(`UPDATE pets SET xp = xp + ?1, xp_total = xp_total + ?1, fed_at = ?2, updated_at = ?3 WHERE wallet = ?4`).bind(credited, fed, now, wallet).run();
  }
  return credited;
}

/** Food view for the app: level, state and what it does right now. */
export function foodView(fedAt: number | null, now = Date.now()) {
  const pct = foodPct(fedAt, now);
  return {
    pct,
    state: foodState(pct),
    xpBonusPct: foodXpBonusPct(pct),
    hoursToEmpty: Math.round((pct / 100) * FOOD.hours * 10) / 10,
  };
}

export async function countXpToday(env: Env, wallet: string, source: string, now = Date.now()): Promise<number> {
  const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM xp_events WHERE wallet = ? AND source = ? AND day = ?')
    .bind(wallet, source, utcDay(now))
    .first<{ n: number }>();
  return r?.n ?? 0;
}

export async function addBites(env: Env, wallet: string, delta: number, reason: string, ref: string, now = Date.now()) {
  const r = await env.DB.prepare(
    `INSERT OR IGNORE INTO bites_ledger (wallet, delta, reason, ref, created_at) VALUES (?, ?, ?, ?, ?)`,
  )
    .bind(wallet, delta, reason, ref, now)
    .run();
  return !!r.meta.changes;
}

export async function bitesBalance(env: Env, wallet: string): Promise<number> {
  const r = await env.DB.prepare('SELECT COALESCE(SUM(delta), 0) AS b FROM bites_ledger WHERE wallet = ?')
    .bind(wallet)
    .first<{ b: number }>();
  return r?.b ?? 0;
}

export function petView(pet: PetRow) {
  return {
    asset: pet.asset,
    name: pet.name,
    level: pet.level,
    xp: pet.xp,
    xpTotal: pet.xp_total,
    xpForNext: xpForLevel(pet.level),
    canLevelUp: pet.xp >= xpForLevel(pet.level),
    form: pet.form,
    mood: pet.mood,
    hatched: !!pet.asset,
    food: foodView(pet.fed_at),
    mintSignature: pet.mint_signature,
  };
}
