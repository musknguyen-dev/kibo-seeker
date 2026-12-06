import { DappIdentity } from '@solana-mobile/seeker-connect-react-native'
import { Platform } from 'react-native'
import { createSolanaDevnet, createSolanaMainnet, SolanaCluster } from '@wallet-ui/react-native-kit'

// The SIWS domain defaults to the host of identity.uri, so the Worker's SIWS_DOMAIN must match it ("kibo.app").
export class AppConfig {
  static identity: DappIdentity = { name: 'Kibo', uri: 'https://kibo.app', icon: 'favicon.png' }
  // Devnet first (game + wallet testing). Mainnet is listed so Settings > Network can show it; swaps need mainnet.
  static networks: SolanaCluster[] = [
    createSolanaDevnet({ url: 'https://api.devnet.solana.com' }),
    createSolanaMainnet({ url: 'https://api.mainnet-beta.solana.com' }),
  ]
  // Kibo API (Cloudflare Worker). 10.0.2.2 is the host machine from the Android emulator.
  static apiUrl: string = process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === 'web' ? 'http://127.0.0.1:8787' : 'http://10.0.2.2:8787')
  static explorer = (sig: string, chain: string) =>
    `https://solscan.io/tx/${sig}${chain.endsWith('devnet') ? '?cluster=devnet' : ''}`
  static explorerAccount = (addr: string, chain: string) =>
    `https://solscan.io/account/${addr}${chain.endsWith('devnet') ? '?cluster=devnet' : ''}`
}
