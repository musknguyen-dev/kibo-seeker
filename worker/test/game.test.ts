import { describe, expect, it } from 'vitest';
import {
  checkinXp,
  computeMood,
  formAfterLevelUp,
  nextStreak,
  petAttributes,
  pickForm,
  rebateTier,
  streakMultiplier,
  totalXpToReach,
  xpForLevel,
} from '../src/lib/game';
import { isoWeek, previousUtcDay, utcDay } from '../src/lib/time';
import { judgeGuess } from '../src/routes/guess';

describe('level curve', () => {
  it('xpForLevel = round(100 * n^1.5)', () => {
    expect(xpForLevel(1)).toBe(100);
    expect(xpForLevel(2)).toBe(283);
    expect(xpForLevel(4)).toBe(800);
    expect(xpForLevel(10)).toBe(3162);
    expect(xpForLevel(20)).toBe(8944);
  });
  it('is strictly increasing', () => {
    for (let n = 1; n < 50; n++) expect(xpForLevel(n + 1)).toBeGreaterThan(xpForLevel(n));
  });
  it('rejects invalid levels', () => {
    expect(() => xpForLevel(0)).toThrow();
    expect(() => xpForLevel(NaN)).toThrow();
  });
  it('totalXpToReach sums the curve', () => {
    expect(totalXpToReach(1)).toBe(0);
    expect(totalXpToReach(3)).toBe(100 + 283);
  });
});

describe('rebate tiers', () => {
  it.each([
    [1, 0],
    [4, 0],
    [5, 25],
    [9, 25],
    [10, 50],
    [15, 75],
    [19, 75],
    [20, 100],
    [42, 100],
  ])('level %i -> %i%%', (lvl, pct) => expect(rebateTier(lvl)).toBe(pct));
});

describe('streaks', () => {
  it('multiplier goes x1.0 -> x2.0 and caps', () => {
    expect(streakMultiplier(1)).toBe(1);
    expect(streakMultiplier(2)).toBe(1.1);
    expect(streakMultiplier(6)).toBe(1.5);
    expect(streakMultiplier(11)).toBe(2);
    expect(streakMultiplier(100)).toBe(2);
    expect(checkinXp(1)).toBe(20);
    expect(checkinXp(11)).toBe(40);
  });
  it('nextStreak continues, keeps, or resets', () => {
    expect(nextStreak(3, '2026-12-04', '2026-12-05', '2026-12-04')).toBe(4);
    expect(nextStreak(3, '2026-12-05', '2026-12-05', '2026-12-04')).toBe(3);
    expect(nextStreak(3, '2026-12-01', '2026-12-05', '2026-12-04')).toBe(1);
    expect(nextStreak(0, null, '2026-12-05', '2026-12-04')).toBe(1);
  });
});

describe('forms', () => {
  it('picks by portfolio mix', () => {
    expect(pickForm({ stable: 0, bluechip: 10, meme: 90 })).toBe('Blaze');
    expect(pickForm({ stable: 80, bluechip: 10, meme: 10 })).toBe('Calm');
    expect(pickForm({ stable: 33, bluechip: 34, meme: 33 })).toBe('Prism');
    expect(pickForm({ stable: 10, bluechip: 80, meme: 10 })).toBe('Flow');
    expect(pickForm(null)).toBe('Flow');
    expect(pickForm({ stable: 0, bluechip: 0, meme: 0 })).toBe('Flow');
  });
  it('locks the form at level 10 only once', () => {
    expect(formAfterLevelUp('baby', 9, { stable: 0, bluechip: 0, meme: 1 })).toBe('baby');
    expect(formAfterLevelUp('baby', 10, { stable: 0, bluechip: 0, meme: 1 })).toBe('Blaze');
    expect(formAfterLevelUp('Calm', 11, { stable: 0, bluechip: 0, meme: 1 })).toBe('Calm');
  });
});

describe('mood', () => {
  const now = Date.parse('2026-12-05T12:00:00Z');
  it('maps inputs to the 8 expressions', () => {
    expect(computeMood({ now, lastSeenAt: now, streak: 1 })).toBe('happy');
    expect(computeMood({ now, lastSeenAt: now, streak: 8 })).toBe('love');
    expect(computeMood({ now, lastSeenAt: now - 30 * 3600e3, streak: 1 })).toBe('sleepy');
    expect(computeMood({ now, lastSeenAt: now - 80 * 3600e3, streak: 1 })).toBe('sad');
    expect(computeMood({ now, lastSeenAt: now, streak: 1, pnl24hPct: -20 })).toBe('alert');
    expect(computeMood({ now, lastSeenAt: now, streak: 1, pnl24hPct: 25 })).toBe('wow');
    expect(computeMood({ now, lastSeenAt: now, streak: 1, pnl24hPct: 6 })).toBe('joy');
    expect(computeMood({ now, lastSeenAt: now, streak: 1, leveledUpRecently: true })).toBe('celebrate');
  });
});

describe('attributes', () => {
  it('always emits the full list', () => {
    expect(petAttributes({ name: 'Mochi', level: 3, xp: 12, form: 'baby', mood: 'happy' })).toEqual([
      { key: 'level', value: '3' },
      { key: 'xp', value: '12' },
      { key: 'form', value: 'baby' },
      { key: 'mood', value: 'happy' },
    ]);
  });
});

describe('time + guesses', () => {
  it('utc helpers', () => {
    expect(utcDay(Date.parse('2026-12-05T23:59:59Z'))).toBe('2026-12-05');
    expect(previousUtcDay('2026-03-01')).toBe('2026-02-28');
    expect(isoWeek(Date.parse('2026-12-05T00:00:00Z'))).toBe('2026-W49');
    expect(isoWeek(Date.parse('2027-01-01T00:00:00Z'))).toBe('2026-W53');
  });
  it('judgeGuess', () => {
    expect(judgeGuess('up', 1, 2)).toBe('won');
    expect(judgeGuess('up', 2, 1)).toBe('lost');
    expect(judgeGuess('down', 2, 1)).toBe('won');
    expect(judgeGuess('down', 1, 1)).toBe('void');
  });
});
