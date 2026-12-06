import { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { api } from '@/lib/api'
import { EXPLORE_IDS, fetchMarkets } from '@/lib/market'
import { usePrefs } from '@/lib/prefs'
import { useOutfit } from '@/lib/outfit'
import type { Outfit } from '@/components/kibo/outfit-3d'
import { useSession } from '@/lib/session'
import { fetchActivity } from '@/lib/solana/history'
import { fetchHoldings, Holding } from '@/lib/solana/tokens'

export type PricedHolding = Holding & { usd: number; price: number; change24h: number | null; logo?: string; spark?: number[] }

export function useHoldings() {
  const { account, client, chain } = useSeekerWallet()
  return useQuery({
    enabled: !!account,
    queryKey: ['holdings', chain, account?.address],
    queryFn: () => fetchHoldings(client.rpc, account!.address as Address, chain),
    refetchInterval: 30_000,
  })
}

export function useMarkets(ids: string[] = EXPLORE_IDS) {
  return useQuery({ queryKey: ['markets', ids.join(',')], queryFn: () => fetchMarkets(ids), staleTime: 60_000, refetchInterval: 60_000 })
}

/** Holdings joined with CoinGecko prices/logos, total value and value-weighted 24h change. */
export function usePortfolio() {
  const holdings = useHoldings()
  const ids = useMemo(() => [...new Set((holdings.data ?? []).map((h) => h.coingeckoId).filter(Boolean) as string[])], [holdings.data])
  const markets = useMarkets(ids.length ? ids : ['solana'])
  const hideSmall = usePrefs((s) => s.hideSmall)
  return useMemo(() => {
    const byId = new Map((markets.data ?? []).map((c) => [c.id, c]))
    const all: PricedHolding[] = (holdings.data ?? []).map((h) => {
      const c = h.coingeckoId ? byId.get(h.coingeckoId) : undefined
      const price = c?.current_price ?? 0
      return { ...h, price, usd: h.ui * price, change24h: c?.price_change_percentage_24h ?? null, logo: c?.image, spark: c?.sparkline_in_7d?.price }
    })
    all.sort((a, b) => b.usd - a.usd || b.ui - a.ui)
    const visible = all.filter((h) => h.mint === 'SOL' || (h.verified && h.symbol === 'KIBO') || (h.verified && (!hideSmall || h.usd >= 1)))
    const hidden = all.length - visible.length
    const total = all.reduce((s, h) => s + h.usd, 0)
    const change = total > 0 ? all.reduce((s, h) => s + h.usd * (h.change24h ?? 0), 0) / total : 0
    return { all, visible, hidden, total, change, loading: holdings.isLoading, error: holdings.error, refetch: () => Promise.all([holdings.refetch(), markets.refetch()]), isRefetching: holdings.isRefetching }
  }, [holdings, markets, hideSmall])
}

export function useActivity() {
  const { account, client, chain } = useSeekerWallet()
  return useQuery({
    enabled: !!account,
    queryKey: ['activity', chain, account?.address],
    queryFn: () => fetchActivity(client.rpc, account!.address as Address),
    refetchInterval: 20_000,
  })
}

export type Me = {
  user: { wallet: string; sgtMint?: string | null }
  pet: null | {
    asset: string | null; name?: string; level: number; xp: number; xpTotal?: number; xpForNext: number; canLevelUp?: boolean; form: string; mood?: string; hatched: boolean
    food?: { pct: number; state: 'full' | 'ok' | 'hungry'; xpBonusPct: number; hoursToEmpty: number }
  }
  bites: number
  outfit?: Outfit
  streak: number
  rebateTier: number
  rules?: {
    food?: Partial<{ hours: number; visit: number; visitEveryHours: number; action: number; fullAt: number; hungryBelow: number; fullBonusPct: number; hungryPenaltyPct: number; visitFed: boolean }>
    xp?: Partial<{ checkin: number; scan: number; skip: number; transfer: number; swap: number; guessWin: number; caps: Partial<{ scanPerDay: number; transferPerDay: number; swapPerDay: number; guessesPerDay: number }> }>
    rebates?: { level: number; pct: number }[]
  }
}
export function useMe() {
  const token = useSession((s) => s.token)
  return useQuery({ enabled: !!token, queryKey: ['me', token], queryFn: () => api<Me>('/me').then((r) => (r.outfit && useOutfit.getState().setEquipped(r.outfit), r)), staleTime: 20_000, retry: 1 })
}
