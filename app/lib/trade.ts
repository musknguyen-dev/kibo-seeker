import { api } from '@/lib/api'

// Tokens shown first in the picker (mainnet mints; Jupiter wraps/unwraps SOL automatically).
export type TradeToken = { mint: string; symbol: string; name: string; decimals: number; icon?: string | null; verified?: boolean; coingeckoId?: string }
const CG = 'https://coin-images.coingecko.com/coins/images'
export const WSOL = 'So11111111111111111111111111111111111111112'
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const POPULAR: TradeToken[] = [
  { mint: WSOL, symbol: 'SOL', name: 'Solana', decimals: 9, icon: `${CG}/4128/large/solana.png`, verified: true, coingeckoId: 'solana' },
  { mint: USDC, symbol: 'USDC', name: 'USDC', decimals: 6, icon: `${CG}/6319/large/USDC.png`, verified: true, coingeckoId: 'usd-coin' },
  { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', symbol: 'USDT', name: 'Tether', decimals: 6, icon: `${CG}/325/large/Tether.png`, verified: true, coingeckoId: 'tether' },
  { mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', symbol: 'JUP', name: 'Jupiter', decimals: 6, icon: `${CG}/34188/large/jup.png`, verified: true, coingeckoId: 'jupiter-exchange-solana' },
  { mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', name: 'Bonk', decimals: 5, icon: `${CG}/28600/large/bonk.jpg`, verified: true, coingeckoId: 'bonk' },
  { mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', symbol: 'WIF', name: 'dogwifhat', decimals: 6, icon: `${CG}/33566/large/dogwifhat.jpg`, verified: true, coingeckoId: 'dogwifcoin' },
  { mint: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2KyB6x', symbol: 'JTO', name: 'Jito', decimals: 9, icon: `${CG}/33228/large/jto.png`, verified: true, coingeckoId: 'jito-governance-token' },
  { mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', symbol: 'PYTH', name: 'Pyth Network', decimals: 6, icon: `${CG}/31924/large/pyth.png`, verified: true, coingeckoId: 'pyth-network' },
  { mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', symbol: 'RAY', name: 'Raydium', decimals: 6, icon: `${CG}/13928/large/PSigc4ie_400x400.jpg`, verified: true, coingeckoId: 'raydium' },
]

export type SwapQuote = { inAmount: string; outAmount: string; otherAmountThreshold: string; priceImpactPct: number; slippageBps: number; route: { label: string; percent: number }[]; kiboFeeBps: number }
export const getQuote = (p: { inputMint: string; outputMint: string; amount: bigint; slippageBps: number }) =>
  api<SwapQuote>(`/trade/quote?inputMint=${p.inputMint}&outputMint=${p.outputMint}&amount=${p.amount}&slippageBps=${p.slippageBps}`)

export const searchTokens = (q: string) => api<TradeToken[]>(`/trade/tokens?q=${encodeURIComponent(q)}`).then((l) => l.map((t: any) => ({ ...t, icon: t.icon })))

export type Chain = { key: string; id: number; name: string; logo?: string; type: string; nativeSymbol?: string }
export type ChainToken = { address: string; symbol: string; name: string; decimals: number; logo?: string; priceUSD?: string }
export const getChains = () => api<Chain[]>('/trade/bridge/chains')
export const getChainTokens = (chain: string) => api<ChainToken[]>(`/trade/bridge/tokens?chain=${chain}`)

export type BridgeQuote = {
  id: string; tool: string; toolLogo?: string | null; fromAmount: string; toAmount: string; toAmountMin: string
  toToken: { symbol: string; decimals: number; logo?: string }; durationSec: number | null; fees: { name: string; usd: number }[]; transaction: string | null; fundable?: boolean
}
export const getBridgeQuote = (p: { fromToken: string; toChain: string; toToken: string; amount: bigint; toAddress: string; slippage: number }) =>
  api<BridgeQuote>(`/trade/bridge/quote?fromToken=${p.fromToken}&toChain=${p.toChain}&toToken=${p.toToken}&amount=${p.amount}&toAddress=${p.toAddress}&slippage=${p.slippage}`)
export const getBridgeStatus = (txHash: string) => api<{ status: string; substatus: string | null; receivingTx: string | null }>(`/trade/bridge/status?txHash=${txHash}`)

export const isEvmAddress = (a: string) => /^0x[0-9a-fA-F]{40}$/.test(a.trim())
