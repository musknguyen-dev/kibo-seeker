// Kibo the assistant: plain, explainable analysis from data the app already has (CoinGecko prices, your
// balances, your recent transactions). No AI service and no key: every sentence comes from a rule below,
// so it's fast, free, private, and never invents numbers. Text is built from i18n keys in the screens.

import type { Coin } from '@/lib/market'
import type { Activity } from '@/lib/solana/history'

// ------------------------------------------------------------------------------------------ market brief

export type MarketMood = 'rally' | 'up' | 'mixed' | 'down' | 'selloff' | 'calm'
export type MarketBrief = {
  mood: MarketMood
  avg: number // average 24h change, %
  up: number
  down: number
  total: number
  best?: Coin
  worst?: Coin
  sol?: Coin
  /** biggest 7-day trend among the list (from the sparkline), so the brief isn't only about today */
  weekLeader?: { coin: Coin; pct: number }
  volatile: boolean // average absolute move > 5%
}

const ch = (c: Coin) => c.price_change_percentage_24h ?? 0
export function weekChange(c: Coin): number | null {
  const s = c.sparkline_in_7d?.price
  if (!s || s.length < 2 || !s[0]) return null
  return ((s[s.length - 1] - s[0]) / s[0]) * 100
}

export function marketBrief(coins: Coin[]): MarketBrief | null {
  const list = coins.filter((c) => c.price_change_percentage_24h != null)
  if (!list.length) return null
  const up = list.filter((c) => ch(c) > 0.3).length
  const down = list.filter((c) => ch(c) < -0.3).length
  const avg = list.reduce((s, c) => s + ch(c), 0) / list.length
  const absAvg = list.reduce((s, c) => s + Math.abs(ch(c)), 0) / list.length
  const sorted = [...list].sort((a, b) => ch(b) - ch(a))
  const mood: MarketMood =
    absAvg < 1 ? 'calm' : avg > 4 ? 'rally' : avg < -4 ? 'selloff' : up >= list.length * 0.65 ? 'up' : down >= list.length * 0.65 ? 'down' : 'mixed'
  let weekLeader: MarketBrief['weekLeader']
  for (const c of list) {
    const w = weekChange(c)
    if (w != null && (!weekLeader || Math.abs(w) > Math.abs(weekLeader.pct))) weekLeader = { coin: c, pct: w }
  }
  return { mood, avg, up, down, total: list.length, best: sorted[0], worst: sorted[sorted.length - 1], sol: list.find((c) => c.id === 'solana'), weekLeader, volatile: absAvg > 5 }
}

// ------------------------------------------------------------------------------------------ wallet check-up

export type CheckupHolding = { symbol: string; usd: number; verified: boolean; mint: string; change24h: number | null }
export type TipKey = 'concentrated' | 'noStable' | 'tooMuchStable' | 'unverified' | 'dust' | 'diversified' | 'empty' | 'dropToday' | 'feesLow'
export type Checkup = {
  score: number // 0–100, higher = healthier mix
  grade: 'great' | 'good' | 'fair' | 'risky' | 'empty'
  total: number
  tokens: number // tokens worth ≥ $1
  top?: { symbol: string; pct: number }
  stablePct: number
  unverified: number
  dust: number
  tips: TipKey[]
  solPct: number
}

const STABLES = new Set(['USDC', 'USDT', 'PYUSD', 'USDS', 'USDG'])

/** `solBalance` is SOL in the wallet (for the fee tip). */
export function walletCheckup(hs: CheckupHolding[], change24h: number, solBalance?: number): Checkup {
  const total = hs.reduce((s, h) => s + h.usd, 0)
  if (total <= 0) return { score: 0, grade: 'empty', total: 0, tokens: 0, stablePct: 0, unverified: 0, dust: 0, tips: ['empty'], solPct: 0 }
  const valued = hs.filter((h) => h.usd >= 1).sort((a, b) => b.usd - a.usd)
  const top = valued[0]
  const topPct = top ? (top.usd / total) * 100 : 0
  const stablePct = (hs.filter((h) => STABLES.has(h.symbol.toUpperCase())).reduce((s, h) => s + h.usd, 0) / total) * 100
  const unverified = hs.filter((h) => !h.verified && h.mint !== 'SOL').length
  const dust = hs.filter((h) => h.usd > 0 && h.usd < 1).length
  const solPct = (hs.filter((h) => h.mint === 'SOL').reduce((s, h) => s + h.usd, 0) / total) * 100
  // Herfindahl index: 1 = everything in one token; lower = more spread out
  const hhi = hs.reduce((s, h) => s + (h.usd / total) ** 2, 0)
  let score = 100 - Math.round(Math.max(0, hhi - 0.25) * 60) // concentration (all in one token: −45)
  if (stablePct < 5) score -= 8
  if (stablePct > 80) score -= 10
  score -= Math.min(15, unverified * 5)
  score -= Math.min(6, dust * 2)
  if (change24h < -8) score -= 5
  score = Math.max(5, Math.min(100, score))
  const tips: TipKey[] = []
  if (topPct >= 70) tips.push('concentrated')
  if (stablePct < 5) tips.push('noStable')
  if (stablePct > 80) tips.push('tooMuchStable')
  if (unverified) tips.push('unverified')
  if (dust >= 2) tips.push('dust')
  if (change24h < -5) tips.push('dropToday')
  if (solBalance != null && solBalance < 0.01) tips.push('feesLow') // under 0.01 SOL: too little left for fees
  if (!tips.length) tips.push('diversified')
  const grade = score >= 80 ? 'great' : score >= 60 ? 'good' : score >= 40 ? 'fair' : 'risky'
  return { score, grade, total, tokens: valued.length, top: top ? { symbol: top.symbol, pct: topPct } : undefined, stablePct, unverified, dust, tips, solPct }
}

// ------------------------------------------------------------------------------------------ weekly digest

export type Digest = {
  count: number
  sends: number
  receives: number
  swaps: number
  rewards: number
  failed: number
  solIn: number
  solOut: number
  fees: number
  activeDays: number
  biggest?: Activity
  busiestDay?: { day: number; count: number } // day of week 0–6
  quiet: boolean
}

export function weeklyDigest(list: Activity[], now = Date.now()): Digest {
  const since = now - 7 * 86_400_000
  const week = list.filter((a) => a.time >= since)
  const by = (k: Activity['kind']) => week.filter((a) => a.kind === k).length
  const days = new Map<string, number>()
  const dow = new Map<number, number>()
  for (const a of week) {
    const d = new Date(a.time)
    days.set(d.toDateString(), (days.get(d.toDateString()) ?? 0) + 1)
    dow.set(d.getDay(), (dow.get(d.getDay()) ?? 0) + 1)
  }
  let busiestDay: Digest['busiestDay']
  for (const [day, count] of dow) if (!busiestDay || count > busiestDay.count) busiestDay = { day, count }
  const biggest = [...week].filter((a) => a.kind !== 'failed').sort((a, b) => Math.abs(b.sol) - Math.abs(a.sol))[0]
  return {
    count: week.length,
    sends: by('send'),
    receives: by('receive'),
    swaps: by('swap'),
    rewards: by('reward'),
    failed: by('failed'),
    solIn: week.filter((a) => a.sol > 0).reduce((s, a) => s + a.sol, 0),
    solOut: Math.abs(week.filter((a) => a.sol < 0).reduce((s, a) => s + a.sol, 0)),
    fees: week.reduce((s, a) => s + (a.fee || 0), 0),
    activeDays: days.size,
    biggest: biggest && Math.abs(biggest.sol) > 0 ? biggest : undefined,
    busiestDay,
    quiet: week.length === 0,
  }
}

// ------------------------------------------------------------------------------------------ greeting

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night'
export function dayPart(d = new Date()): DayPart {
  const h = d.getHours()
  return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : h >= 18 && h < 22 ? 'evening' : 'night'
}
