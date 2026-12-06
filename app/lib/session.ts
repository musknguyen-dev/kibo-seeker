import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { create } from 'zustand'

// The Kibo API session (JWT from Sign In With Solana). Stored in the Android Keystore via SecureStore.
const KEY = 'kibo.session.v1'
// Android: Keystore-backed SecureStore. Web preview: localStorage (the preview is devnet-only).
const store = Platform.OS === 'web'
  ? { getItemAsync: async (k: string) => localStorage.getItem(k), setItemAsync: async (k: string, v: string) => localStorage.setItem(k, v), deleteItemAsync: async (k: string) => localStorage.removeItem(k) }
  : SecureStore

export type SessionUser = { address: string; sgtMint?: string | null }
type SessionState = {
  ready: boolean
  token: string | null
  user: SessionUser | null
  load: () => Promise<void>
  set: (token: string, user: SessionUser) => Promise<void>
  clear: () => Promise<void>
}

export const useSession = create<SessionState>((setState) => ({
  ready: false,
  token: null,
  user: null,
  async load() {
    try {
      const raw = await store.getItemAsync(KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { token: string; user: SessionUser & { wallet?: string }; exp?: number }
        if (!parsed.exp || parsed.exp * 1000 > Date.now() + 60_000) {
          // sessions saved by older builds stored the server's `wallet` field instead of `address`
          const address = parsed.user?.address ?? parsed.user?.wallet ?? jwtSub(parsed.token)
          setState({ token: parsed.token, user: address ? { address, sgtMint: parsed.user?.sgtMint ?? null } : null, ready: true })
          return
        }
      }
    } catch {
      // corrupt entry: fall through and start signed out
    }
    setState({ ready: true, token: null, user: null })
  },
  async set(token, user) {
    await store.setItemAsync(KEY, JSON.stringify({ token, user, exp: jwtExp(token) }))
    setState({ token, user })
  },
  async clear() {
    await store.deleteItemAsync(KEY)
    setState({ token: null, user: null })
  },
}))

function jwtSub(token: string): string | undefined {
  try {
    const json = JSON.parse(globalThis.atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.sub === 'string' ? json.sub : undefined
  } catch {
    return undefined
  }
}

function jwtExp(token: string): number | undefined {
  try {
    const part = token.split('.')[1]
    const json = JSON.parse(globalThis.atob(part.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.exp === 'number' ? json.exp : undefined
  } catch {
    return undefined
  }
}
