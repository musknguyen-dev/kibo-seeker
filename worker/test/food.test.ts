import { describe, expect, it } from 'vitest'
import { applyFoodBonus, computeMood, feedFedAt, FOOD, foodPct, foodState } from '../src/lib/game'

const H = 3_600_000
const now = Date.parse('2026-12-05T12:00:00Z')

describe('food', () => {
  it('drains from 100% to 0% over a day', () => {
    expect(foodPct(now, now)).toBe(100)
    expect(foodPct(now - 12 * H, now)).toBe(50)
    expect(foodPct(now - 30 * H, now)).toBe(0)
    expect(foodPct(null, now)).toBe(50)
  })
  it('feeding adds percent, never above 100% and from an empty floor', () => {
    expect(foodPct(feedFedAt(now - 12 * H, now, 20), now)).toBe(70)
    expect(foodPct(feedFedAt(now - 1 * H, now, 50), now)).toBe(100)
    expect(foodPct(feedFedAt(now - 100 * H, now, 10), now)).toBe(10)
  })
  it('full gives +10% XP, hungry −25%', () => {
    expect(foodState(80)).toBe('full')
    expect(foodState(50)).toBe('ok')
    expect(foodState(10)).toBe('hungry')
    expect(applyFoodBonus(20, 80)).toBe(22)
    expect(applyFoodBonus(20, 50)).toBe(20)
    expect(applyFoodBonus(20, 10)).toBe(15)
    expect(applyFoodBonus(1, 10)).toBe(1)
  })
  it('a hungry Kibo is sad', () => {
    expect(computeMood({ now, lastSeenAt: now, streak: 1, food: FOOD.hungryBelow - 1 })).toBe('sad')
    expect(computeMood({ now, lastSeenAt: now, streak: 1, food: 90 })).toBe('happy')
  })
})
