// Pure game rules. Everything here is deterministic and unit tested.

export const MAX_LEVEL = 50;
export const FORM_LEVEL = 10;
export const DEFAULT_PET_NAME = 'Mochi';

/** XP needed to go from level `n` to level `n + 1`: round(100 * n^1.5). */
export function xpForLevel(n: number): number {
  if (!Number.isFinite(n) || n < 1) throw new RangeError('level must be >= 1');
  return Math.round(100 * Math.pow(Math.floor(n), 1.5));
}

/** Cumulative XP needed to reach `level` starting from level 1. */
export function totalXpToReach(level: number): number {
  let sum = 0;
  for (let n = 1; n < level; n++) sum += xpForLevel(n);
  return sum;
}

/** Fee rebate percentage by level (applied to the fee Kibo actually received). */
export function rebateTier(level: number): 0 | 25 | 50 | 75 | 100 {
  if (level >= 20) return 100;
  if (level >= 15) return 75;
  if (level >= 10) return 50;
  if (level >= 5) return 25;
  return 0;
}

/** Daily check-in streak multiplier: x1.0 on day 1, +0.1 per consecutive day, capped at x2.0. */
export function streakMultiplier(streak: number): number {
  const s = Math.max(1, Math.floor(streak));
  return Math.min(2, Math.round((1 + 0.1 * (s - 1)) * 10) / 10);
}

export const CHECKIN_BASE_XP = 20;
export const CHECKIN_BITES = 10;

export function checkinXp(streak: number): number {
  return Math.round(CHECKIN_BASE_XP * streakMultiplier(streak));
}

/** Next streak value given the last check-in day and today (UTC 'YYYY-MM-DD'). */
export function nextStreak(prevStreak: number, lastDay: string | null, today: string, yesterday: string): number {
  if (lastDay === today) return prevStreak;
  if (lastDay === yesterday) return prevStreak + 1;
  return 1;
}

// ---------------------------------------------------------------------------
// Evolution form (chosen once, at level 10)

export type Form = 'baby' | 'Blaze' | 'Calm' | 'Flow' | 'Prism';

/** Share of portfolio USD value by category. Values need not sum to 1 exactly. */
export interface PortfolioMix {
  stable: number; // USDC, USDT, ...
  bluechip: number; // SOL, JUP, JTO, ...
  meme: number; // everything else with a price
}

/**
 * Blaze: meme-heavy (>50%). Calm: stable-heavy (>50%). Prism: diversified (no bucket >45% and all three ≥15%).
 * Flow: default (SOL/bluechip-led, or unknown).
 */
export function pickForm(mix: PortfolioMix | null | undefined): Exclude<Form, 'baby'> {
  if (!mix) return 'Flow';
  const total = mix.stable + mix.bluechip + mix.meme;
  if (!(total > 0)) return 'Flow';
  const s = mix.stable / total;
  const b = mix.bluechip / total;
  const m = mix.meme / total;
  if (m > 0.5) return 'Blaze';
  if (s > 0.5) return 'Calm';
  if (Math.max(s, b, m) <= 0.45 && Math.min(s, b, m) >= 0.15) return 'Prism';
  return 'Flow';
}

/** Form after reaching `newLevel`: forms are locked in once at FORM_LEVEL. */
export function formAfterLevelUp(current: Form, newLevel: number, mix: PortfolioMix | null): Form {
  if (current === 'baby' && newLevel >= FORM_LEVEL) return pickForm(mix);
  return current;
}

// ---------------------------------------------------------------------------
// Mood (8 expressions from the design)

export type Mood = 'happy' | 'joy' | 'celebrate' | 'love' | 'wow' | 'alert' | 'sad' | 'sleepy';

export interface MoodInputs {
  now: number;
  lastSeenAt: number | null; // last app visit (feeds Kibo)
  streak: number;
  pnl24hPct?: number | null; // wallet 24h PnL %, when the app/server knows it
  leveledUpRecently?: boolean;
  food?: number; // 0-100
}

export function computeMood(i: MoodInputs): Mood {
  if (i.leveledUpRecently) return 'celebrate';
  const hours = i.lastSeenAt == null ? Infinity : (i.now - i.lastSeenAt) / 3_600_000;
  if (hours > 72) return 'sad';
  if (hours > 24) return 'sleepy';
  if (i.food != null && i.food < FOOD.hungryBelow) return 'sad'; // hungry Kibo
  const pnl = i.pnl24hPct;
  if (pnl != null && Number.isFinite(pnl)) {
    if (pnl <= -15) return 'alert';
    if (pnl <= -5) return 'sad';
    if (pnl >= 20) return 'wow';
    if (pnl >= 5) return 'joy';
  }
  if (i.streak >= 7) return 'love';
  return 'happy';
}

// ---------------------------------------------------------------------------
// NFT attributes

export interface PetState {
  name: string;
  level: number;
  xp: number;
  form: Form;
  mood: Mood | string;
}

/** The FULL attribute list (Core's Attributes plugin replaces the whole list on update). */
export function petAttributes(p: PetState): { key: string; value: string }[] {
  return [
    { key: 'level', value: String(p.level) },
    { key: 'xp', value: String(p.xp) },
    { key: 'form', value: p.form },
    { key: 'mood', value: String(p.mood) },
  ];
}

export function petNftName(name: string): string {
  return `Kibo · ${name}`;
}

// ---------------------------------------------------------------------------
// XP sources and caps

export const XP = {
  scan: 10,
  skip: 25,
  transfer: 20,
  swap: 20,
  guessWin: 30,
} as const;

export const CAPS = {
  scanPerDay: 5,
  transferPerDay: 10,
  swapPerDay: 10,
  guessesPerDay: 3,
} as const;

/** Minimum SOL transfer (lamports) that counts for XP: 0.001 SOL. */
export const MIN_TRANSFER_LAMPORTS = 1_000_000n;
/** Transfers older than this do not count. */
export const TRANSFER_MAX_AGE_MS = 24 * 3_600_000;


// ---------------------------------------------------------------------------
// Food. Stored as a single "virtual" fed_at timestamp: 100% at fed_at, falling to 0% over FOOD.hours.
// Feeding X% moves fed_at forward by X% of FOOD.hours (never past now), so no extra column is needed.

export const FOOD = {
  hours: 24, // a full belly lasts one day
  visit: 20, // opening the app (at most once per visitEveryHours)
  visitEveryHours: 4,
  action: 10, // any XP action (check-in, quest, scan, transfer, swap, guess win)
  fullAt: 70, // >= 70% -> full bonus
  hungryBelow: 25, // < 25% -> hungry
  fullBonusPct: 10, // +10% XP while full
  hungryPenaltyPct: -25, // -25% XP while hungry
} as const;

export function foodPct(fedAt: number | null, now: number): number {
  if (fedAt == null) return 50; // brand-new pets start half full
  const pct = 100 - ((now - fedAt) / (FOOD.hours * 3_600_000)) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

/** New fed_at after feeding `pct` percent. */
export function feedFedAt(fedAt: number | null, now: number, pct: number): number {
  const span = FOOD.hours * 3_600_000;
  const base = fedAt == null ? now - span / 2 : Math.max(fedAt, now - span); // empty-belly floor
  return Math.min(now, base + (pct / 100) * span);
}

export type FoodState = 'full' | 'ok' | 'hungry';
export function foodState(pct: number): FoodState {
  return pct >= FOOD.fullAt ? 'full' : pct < FOOD.hungryBelow ? 'hungry' : 'ok';
}
export function foodXpBonusPct(pct: number): number {
  const s = foodState(pct);
  return s === 'full' ? FOOD.fullBonusPct : s === 'hungry' ? FOOD.hungryPenaltyPct : 0;
}
/** XP after the food bonus/penalty (always at least 1). */
export function applyFoodBonus(amount: number, pct: number): number {
  return Math.max(1, Math.round(amount * (1 + foodXpBonusPct(pct) / 100)));
}
