import { create } from 'zustand'
import type { GameIconName } from '@/components/ui/game-icon'

/**
 * Top-of-screen toasts for results (sent, received, swapped, failed…). One at a time, newest wins the queue order.
 *   toast.success('Sent', '0.1 SOL to 3yX3…V7Cu', { icon: 'send', action: { label: 'View', onPress } })
 *   toast.error('Swap failed', 'Slippage too low')
 */
export type ToastKind = 'success' | 'error' | 'info'
export type ToastItem = {
  id: number
  kind: ToastKind
  title: string
  message?: string
  icon?: GameIconName
  action?: { label: string; onPress: () => void }
  ms: number
}
type Opts = Partial<Pick<ToastItem, 'icon' | 'action' | 'ms'>>

type ToastState = { queue: ToastItem[]; push: (t: ToastItem) => void; dismiss: (id: number) => void }
let seq = 1

export const useToast = create<ToastState>((set, get) => ({
  queue: [],
  push: (t) => set({ queue: [...get().queue.slice(-2), t] }), // keep it short: at most 3 waiting
  dismiss: (id) => set({ queue: get().queue.filter((q) => q.id !== id) }),
}))

function show(kind: ToastKind, title: string, message?: string, opts: Opts = {}) {
  useToast.getState().push({ id: seq++, kind, title, message, icon: opts.icon, action: opts.action, ms: opts.ms ?? (kind === 'error' ? 5200 : 3800) })
}

export const toast = {
  success: (title: string, message?: string, opts?: Opts) => show('success', title, message, opts),
  error: (title: string, message?: string, opts?: Opts) => show('error', title, message, opts),
  info: (title: string, message?: string, opts?: Opts) => show('info', title, message, opts),
}
