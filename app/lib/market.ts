import { api, ApiError } from '@/lib/api'
import i18n from '@/i18n'

// Market data from CoinGecko, always through the Kibo Worker (key stays server-side).
// If the Worker is unreachable during development, read-only market data falls back to the public
// keyless CoinGecko API, which needs no secret in the app.
export type Coin = {
  id: string
  symbol: string
  name: string
  image: string
  current_price: number
  price_change_percentage_24h: number | null
  market_cap?: number
  sparkline_in_7d?: { price: number[] }
}

export const EXPLORE_IDS = ['solana', 'usd-coin', 'jupiter-exchange-solana', 'bonk', 'dogwifcoin', 'jito-governance-token', 'pyth-network', 'raydium', 'render-token']

export async function fetchMarkets(ids: string[]): Promise<Coin[]> {
  const q = `ids=${encodeURIComponent(ids.join(','))}&sparkline=true&vs_currency=usd`
  try {
    return await api<Coin[]>(`/cg/markets?${q}`)
  } catch (e) {
    // Not signed in yet (401) or server unreachable (0): /coins/markets also works keyless, so read it directly.
    if (e instanceof ApiError && e.status !== 0 && e.status !== 401) throw e
    const r = await fetch(`https://api.coingecko.com/api/v3/coins/markets?${q}`)
    if (!r.ok) throw new Error(i18n.t('token.unavailable'))
    return (await r.json()) as Coin[]
  }
}

export type Pool = { id: string; attributes: any; relationships?: any }
export async function fetchTrendingPools(): Promise<Pool[]> {
  try {
    const r = await api<{ data: Pool[] }>('/cg/trending?network=solana')
    return r.data ?? []
  } catch (e) {
    if (e instanceof ApiError && e.status !== 0) throw e
    const r = await fetch('https://api.coingecko.com/api/v3/onchain/networks/solana/trending_pools')
    return r.ok ? ((await r.json()).data ?? []) : []
  }
}
export async function fetchNewPools(): Promise<Pool[]> {
  try {
    const r = await api<{ data: Pool[] }>('/cg/new-pools?network=solana')
    return r.data ?? []
  } catch (e) {
    if (e instanceof ApiError && e.status !== 0) throw e
    const r = await fetch('https://api.coingecko.com/api/v3/onchain/networks/solana/new_pools')
    return r.ok ? ((await r.json()).data ?? []) : []
  }
}
