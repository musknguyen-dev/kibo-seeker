import { Address, address } from '@solana/kit'
import { TOKEN_PROGRAM_ADDRESS } from '@solana-program/token'
import { TOKEN_2022_PROGRAM_ADDRESS } from '@solana-program/token-2022'

export const NATIVE_SOL = 'SOL' as const
export const WSOL_MINT = address('So11111111111111111111111111111111111111112')

// Known mints per cluster, mapped to the CoinGecko coin used for price + logo.
// Devnet tokens have no market of their own, so they are priced as their mainnet twin and the UI says so.
type Known = { symbol: string; name: string; coingeckoId: string; decimals: number }
const KNOWN: Record<'devnet' | 'mainnet', Record<string, Known>> = {
  devnet: {
    '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU': { symbol: 'USDC', name: 'USDC (devnet)', coingeckoId: 'usd-coin', decimals: 6 },
    // Kibo reward token (created by worker/scripts/create-kibo-token.mjs). No CoinGecko listing yet.
    '2huCtLPG5Uu7RfGQj1gpNyLYyPu3sXv9smjpVtCizamH': { symbol: 'KIBO', name: 'Kibo reward token', coingeckoId: '', decimals: 6 },
  },
  mainnet: {
    EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: 'USDC', name: 'USDC', coingeckoId: 'usd-coin', decimals: 6 },
    Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: 'USDT', name: 'Tether', coingeckoId: 'tether', decimals: 6 },
    JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { symbol: 'JUP', name: 'Jupiter', coingeckoId: 'jupiter-exchange-solana', decimals: 6 },
    DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { symbol: 'BONK', name: 'Bonk', coingeckoId: 'bonk', decimals: 5 },
    EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: { symbol: 'WIF', name: 'dogwifhat', coingeckoId: 'dogwifcoin', decimals: 6 },
    jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2KyB6x: { symbol: 'JTO', name: 'Jito', coingeckoId: 'jito-governance-token', decimals: 9 },
    SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3: { symbol: 'SKR', name: 'Seeker', coingeckoId: 'seeker', decimals: 6 },
  },
}

export function clusterKind(chain: string): 'devnet' | 'mainnet' {
  return chain.includes('mainnet') ? 'mainnet' : 'devnet'
}

export type Holding = {
  mint: string // 'SOL' for native
  symbol: string
  name: string
  decimals: number
  amount: bigint // raw units
  ui: number
  program: Address | null
  coingeckoId?: string
  verified: boolean
}

type Rpc = any // @wallet-ui client.rpc (kit Rpc) – typed loosely to avoid deep generic plumbing in UI code

export async function fetchHoldings(rpc: Rpc, owner: Address, chain: string): Promise<Holding[]> {
  const kind = clusterKind(chain)
  const [{ value: lamports }, legacy, t22] = await Promise.all([
    rpc.getBalance(owner, { commitment: 'confirmed' }).send(),
    rpc.getTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ADDRESS }, { encoding: 'jsonParsed', commitment: 'confirmed' }).send(),
    rpc.getTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ADDRESS }, { encoding: 'jsonParsed', commitment: 'confirmed' }).send(),
  ])
  const out: Holding[] = [
    {
      mint: NATIVE_SOL,
      symbol: 'SOL',
      name: kind === 'devnet' ? 'Solana (devnet)' : 'Solana',
      decimals: 9,
      amount: BigInt(lamports),
      ui: Number(lamports) / 1e9,
      program: null,
      coingeckoId: 'solana',
      verified: true,
    },
  ]
  // Several accounts can hold the same mint: merge them.
  const merged = new Map<string, Holding>()
  for (const [list, program] of [
    [legacy.value, TOKEN_PROGRAM_ADDRESS],
    [t22.value, TOKEN_2022_PROGRAM_ADDRESS],
  ] as const) {
    for (const acc of list as any[]) {
      const info = acc.account.data?.parsed?.info
      if (!info) continue
      const raw = BigInt(info.tokenAmount.amount)
      if (raw === 0n) continue
      const k = KNOWN[kind][info.mint]
      const prev = merged.get(info.mint)
      const decimals = Number(info.tokenAmount.decimals)
      const amount = (prev?.amount ?? 0n) + raw
      merged.set(info.mint, {
        mint: info.mint,
        symbol: k?.symbol ?? shortMint(info.mint),
        name: k?.name ?? 'Unknown token',
        decimals,
        amount,
        ui: Number(amount) / 10 ** decimals,
        program,
        coingeckoId: k?.coingeckoId,
        verified: !!k,
      })
    }
  }
  return out.concat([...merged.values()])
}

export const shortMint = (m: string) => `${m.slice(0, 4)}…${m.slice(-4)}`
/** Symbol for a known mint on this cluster, else a short mint. */
export const symbolOf = (mint: string, chain: string) => KNOWN[clusterKind(chain)][mint]?.symbol ?? shortMint(mint)
