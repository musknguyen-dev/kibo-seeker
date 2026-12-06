import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

// Non-secret user preferences (the session token is in SecureStore, see session.ts).
export type Contact = { address: string; label: string }
export type ThemePref = 'system' | 'light' | 'dark'
export type LangPref = 'system' | 'en' | 'vi' | 'es' | 'zh' | 'ja' | 'ko'
type Prefs = {
  hideSmall: boolean
  slippageBps: number
  priority: 'auto' | 'none' | 'fast'
  appLock: boolean
  autoLockMin: number // 0 = immediately
  confirmEvery: boolean
  warnRisky: boolean
  sound: boolean
  netIndex: number // index in AppConfig.networks
  theme: ThemePref
  lang: LangPref
  kiboPlayed: boolean // has the user played with Kibo on Home yet (hides the hint chip)
  book: Contact[]
  sentTo: string[] // recipients used before (first-time-recipient warning)
  set: (p: Partial<Omit<Prefs, 'set' | 'addContact' | 'removeContact' | 'rememberRecipient'>>) => void
  addContact: (c: Contact) => void
  removeContact: (address: string) => void
  rememberRecipient: (address: string) => void
}

export const usePrefs = create<Prefs>()(
  persist(
    (set, get) => ({
      hideSmall: true,
      slippageBps: 50,
      priority: 'auto',
      appLock: false,
      autoLockMin: 5,
      confirmEvery: true,
      warnRisky: true,
      sound: true,
      netIndex: 0,
      theme: 'system',
      lang: 'system',
      kiboPlayed: false,
      book: [],
      sentTo: [],
      set: (p) => set(p),
      addContact: (c) => set({ book: [...get().book.filter((b) => b.address !== c.address), c] }),
      removeContact: (address) => set({ book: get().book.filter((b) => b.address !== address) }),
      rememberRecipient: (address) => set({ sentTo: [...new Set([address, ...get().sentTo])].slice(0, 200) }),
    }),
    { name: 'kibo.prefs.v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
)
