import { create } from 'zustand'

/** Whether the app lock screen is up (set by LockGate). 3D views pause while it is. */
export const useAppLock = create<{ locked: boolean }>(() => ({ locked: false }))
