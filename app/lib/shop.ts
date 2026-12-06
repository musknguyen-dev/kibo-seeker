import { useQuery } from '@tanstack/react-query'
import type { Outfit, OutfitSlot } from '@/components/kibo/outfit-3d'
import { api } from '@/lib/api'
import { useOutfit } from '@/lib/outfit'
import { useSession } from '@/lib/session'

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export type ShopItem = {
  id: string
  name: string
  slot: OutfitSlot
  category: string
  price: number
  currency: 'bites' | 'kibo' | 'gacha' // gacha items are only won from packs
  rarity: Rarity
  minLevel: number
  owned: boolean
}
export type Shop = {
  items: ShopItem[]
  categories?: { id: string; name: string }[]
  slots?: OutfitSlot[]
  equipped: Outfit
  bites: number
  level: number
  kiboPay: { treasury: string; mint: string; decimals: number; cluster: 'devnet' } | null
}

export const RARITY_COLOR: Record<Rarity, string> = { common: '#8e9bb5', rare: '#3f8cff', epic: '#a35cff', legendary: '#f0a81e' }
export const SLOT_ORDER: OutfitSlot[] = ['head', 'face', 'neck', 'back']

export function useShop() {
  const token = useSession((s) => s.token)
  return useQuery({
    enabled: !!token,
    queryKey: ['shop', token],
    queryFn: () =>
      api<Shop>('/shop').then((r) => {
        useOutfit.getState().setEquipped(r.equipped ?? {})
        return r
      }),
    staleTime: 10_000,
  })
}

export const buyItem = (itemId: string, signature?: string) =>
  api<{ bought: boolean; balance: number }>('/shop/buy', { body: signature ? { itemId, signature } : { itemId }, timeoutMs: 45_000 })

export async function equipItem(slot: OutfitSlot, itemId: string | null) {
  const r = await api<{ equipped: Outfit }>('/shop/equip', { body: { slot, itemId } })
  useOutfit.getState().setEquipped(r.equipped)
  return r.equipped
}
