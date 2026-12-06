import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Outfit } from '@/components/kibo/outfit-3d'

/** What Kibo is wearing. The server is the source of truth (/me, /shop); cached here so Kibo is dressed instantly. */
export const useOutfit = create<{ equipped: Outfit; setEquipped: (o: Outfit) => void }>()(
  persist((set) => ({ equipped: {}, setEquipped: (o) => set({ equipped: o ?? {} }) }), {
    name: 'kibo-outfit',
    storage: createJSONStorage(() => AsyncStorage),
  }),
)
