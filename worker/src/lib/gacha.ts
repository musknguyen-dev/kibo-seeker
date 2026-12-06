// Kibo gacha: three packs, four rarity tiers, a pity counter, all rolled on the server.
// The odds below are shown to the user exactly as written (stores require loot-box odds to be disclosed).
//
//               Cookie Pouch     Crystal Chest     Royal Vault
//   pay         300 Bites        25 KIBO           0.05 SOL (devnet)
//   common      72%              52%               30%
//   rare        23%              35%               42%
//   epic        4.5%             11%               22%
//   legendary   0.5%             2%                6%
//   pity        epic+ by 40      epic+ by 15       legendary by 25
//   per day     15               10                5
//
// Inside a tier the prize type is a second roll (e.g. a rare is usually an outfit, sometimes KIBO).
// Owning the outfit already turns it into Bites, so a duplicate is never wasted.

export type Tier = 'common' | 'rare' | 'epic' | 'legendary'
export const TIERS: Tier[] = ['common', 'rare', 'epic', 'legendary']
export type PackId = 'pouch' | 'chest' | 'vault'
export type Currency = 'bites' | 'kibo' | 'sol'

type Range = [number, number]
export interface Pack {
  id: PackId
  name: string
  currency: Currency
  price: number // Bites, KIBO, or SOL
  odds: Record<Tier, number> // must sum to 1
  pity: { tier: Tier; every: number } // the Nth pull without that tier (or better) is guaranteed it
  perDay: number
  minLevel: number
  prizes: {
    common: { bites: Range; kibo: Range; kiboChance: number }
    rare: { kibo: Range; outfitChance: number }
    epic: { bites: number; outfitChance: number }
    legendary: { kibo: number; outfitChance: number }
  }
}

export const PACKS: Pack[] = [
  {
    id: 'pouch', name: 'Cookie Pouch', currency: 'bites', price: 300, perDay: 15, minLevel: 1,
    odds: { common: 0.72, rare: 0.23, epic: 0.045, legendary: 0.005 },
    pity: { tier: 'epic', every: 40 },
    prizes: {
      common: { bites: [60, 220], kibo: [1, 3], kiboChance: 0.15 },
      rare: { kibo: [4, 10], outfitChance: 0.6 },
      epic: { bites: 900, outfitChance: 0.7 },
      legendary: { kibo: 60, outfitChance: 0.8 },
    },
  },
  {
    id: 'chest', name: 'Crystal Chest', currency: 'kibo', price: 25, perDay: 10, minLevel: 1,
    odds: { common: 0.52, rare: 0.35, epic: 0.11, legendary: 0.02 },
    pity: { tier: 'epic', every: 15 },
    prizes: {
      common: { bites: [200, 500], kibo: [5, 12], kiboChance: 0.3 },
      rare: { kibo: [15, 30], outfitChance: 0.6 },
      epic: { bites: 2000, outfitChance: 0.7 },
      legendary: { kibo: 200, outfitChance: 0.8 },
    },
  },
  {
    id: 'vault', name: 'Royal Vault', currency: 'sol', price: 0.05, perDay: 5, minLevel: 2,
    odds: { common: 0.3, rare: 0.42, epic: 0.22, legendary: 0.06 },
    pity: { tier: 'legendary', every: 25 },
    prizes: {
      common: { bites: [500, 1200], kibo: [15, 40], kiboChance: 0.4 },
      rare: { kibo: [40, 90], outfitChance: 0.6 },
      epic: { bites: 4000, outfitChance: 0.75 },
      legendary: { kibo: 600, outfitChance: 0.85 },
    },
  },
]

/** Gacha-only outfits (also listed in the shop catalogue with currency 'gacha'). */
export const GACHA_ITEMS: Record<Exclude<Tier, 'common'>, string[]> = {
  rare: ['bunny-ears', 'star-shades'],
  epic: ['gold-medal', 'rocket-jetpack'],
  legendary: ['galaxy-crown', 'dragon-wings'],
}
/** A duplicate outfit is refunded in Bites. */
export const DUPLICATE_BITES: Record<Exclude<Tier, 'common'>, number> = { rare: 250, epic: 700, legendary: 2000 }

export type Prize =
  | { type: 'bites'; amount: number }
  | { type: 'kibo'; amount: number }
  | { type: 'outfit'; itemId: string }

const rank = (t: Tier) => TIERS.indexOf(t)
const between = (r: number, [lo, hi]: Range) => Math.floor(lo + r * (hi - lo + 1))

/**
 * One pull. `sincePity` = pulls since the last pull at the pity tier or better (this pull not counted).
 * `rng` returns [0, 1); pass a seeded one in tests.
 */
export function rollPull(pack: Pack, sincePity: number, rng: () => number): { tier: Tier; prize: Prize; pity: boolean } {
  let tier: Tier = 'common'
  let r = rng()
  for (const t of [...TIERS].reverse()) {
    // check rarest first so float error only ever touches "common"
    if (r < pack.odds[t]) {
      tier = t
      break
    }
    r -= pack.odds[t]
  }
  let pity = false
  if (rank(tier) < rank(pack.pity.tier) && sincePity + 1 >= pack.pity.every) {
    tier = pack.pity.tier
    pity = true
  }
  const p = pack.prizes
  const r2 = rng()
  const r3 = rng()
  let prize: Prize
  if (tier === 'common') prize = r2 < p.common.kiboChance ? { type: 'kibo', amount: between(r3, p.common.kibo) } : { type: 'bites', amount: between(r3, p.common.bites) }
  else if (tier === 'rare') prize = r2 < p.rare.outfitChance ? { type: 'outfit', itemId: pick(GACHA_ITEMS.rare, r3) } : { type: 'kibo', amount: between(r3, p.rare.kibo) }
  else if (tier === 'epic') prize = r2 < p.epic.outfitChance ? { type: 'outfit', itemId: pick(GACHA_ITEMS.epic, r3) } : { type: 'bites', amount: p.epic.bites }
  else prize = r2 < p.legendary.outfitChance ? { type: 'outfit', itemId: pick(GACHA_ITEMS.legendary, r3) } : { type: 'kibo', amount: p.legendary.kibo }
  return { tier, prize, pity }
}
const pick = <T,>(xs: T[], r: number) => xs[Math.min(xs.length - 1, Math.floor(r * xs.length))]

/** Whether a tier resets the pack's pity counter. */
export const resetsPity = (pack: Pack, tier: Tier) => rank(tier) >= rank(pack.pity.tier)
