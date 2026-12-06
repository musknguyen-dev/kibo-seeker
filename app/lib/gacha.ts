import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'

export type Tier = 'common' | 'rare' | 'epic' | 'legendary'
export const TIERS: Tier[] = ['common', 'rare', 'epic', 'legendary']
export type PackId = 'pouch' | 'chest' | 'vault'
export type Prize = { type: 'bites'; amount: number } | { type: 'kibo'; amount: number } | { type: 'outfit'; itemId: string }

export type GachaPack = {
  id: PackId
  name: string
  currency: 'bites' | 'kibo' | 'sol'
  price: number
  odds: Record<Tier, number>
  pity: { tier: Tier; every: number }
  perDay: number
  minLevel: number
  available: boolean
  today: number
  sincePity: number
  prizes: {
    common: { bites: [number, number]; kibo: [number, number]; kiboChance: number }
    rare: { kibo: [number, number]; outfitChance: number }
    epic: { bites: number; outfitChance: number }
    legendary: { kibo: number; outfitChance: number }
  }
}
export type Gacha = {
  packs: GachaPack[]
  items: Record<Exclude<Tier, 'common'>, string[]>
  duplicateBites: Record<Exclude<Tier, 'common'>, number>
  level: number
  bites: number
  pay: { treasury: string | null; mint: string | null; decimals: number; cluster: 'devnet' }
  recent: { pack: PackId; tier: Tier; prize: Prize; pity: boolean; at: number }[]
}
export type OpenResult = {
  tier: Tier
  prize: Prize
  pity: boolean
  duplicate: { itemId: string; bites: number } | null
  fallback: { bites: number } | null
  payout: string | null
  pack: { id: PackId; today: number; sincePity: number }
  bites: number
}

// Tier colours (shared with the outfit rarities) and a matching light for the reveal.
export const TIER_COLOR: Record<Tier, string> = { common: '#8e9bb5', rare: '#3f8cff', epic: '#a35cff', legendary: '#f0a81e' }
export const TIER_GLOW: Record<Tier, string> = { common: '#cfd8ea', rare: '#8fc0ff', epic: '#d2a6ff', legendary: '#ffd36b' }
// Each pack's look: card gradient and accent.
export const PACK_STYLE: Record<PackId, { grad: [string, string]; gradDark: [string, string]; accent: string }> = {
  pouch: { grad: ['#fff1de', '#ffd9c2'], gradDark: ['#4a3426', '#2d1f1a'], accent: '#e08a3c' },
  chest: { grad: ['#dfe6ff', '#c3c9ff'], gradDark: ['#22296b', '#151a45'], accent: '#5a6cff' },
  vault: { grad: ['#fff4cc', '#ffd98a'], gradDark: ['#5a4310', '#2f2208'], accent: '#d99a00' },
}

export function useGacha() {
  const token = useSession((s) => s.token)
  return useQuery({ enabled: !!token, queryKey: ['gacha', token], queryFn: () => api<Gacha>('/gacha'), staleTime: 15_000, refetchOnMount: 'always' })
}

export const openPack = (packId: PackId, signature?: string) =>
  api<OpenResult>('/gacha/open', { body: signature ? { packId, signature } : { packId }, timeoutMs: 60_000 })
