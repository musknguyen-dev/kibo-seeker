import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { GameIconName } from '@/components/ui/game-icon'
import i18n from '@/i18n'
import { toast } from '@/lib/toast'

/**
 * The in-app notification inbox (bell on Home). Every money movement and Kibo event is logged here,
 * stored on the phone only. Text is kept as i18n keys + params so it follows the language picker later.
 *
 *   notify({ type: 'send', title: { k: 'send.toastSent', p: { what } }, sig, chain, toast: 'success' })
 */
export type NotifType = 'send' | 'receive' | 'swap' | 'bridge' | 'pay' | 'fail' | 'pending' | 'network' | 'levelup' | 'hatch' | 'reward' | 'quest' | 'xp' | 'alert'
export type Msg = { k: string; p?: Record<string, string | number> } | { raw: string }
export type Notif = { id: string; type: NotifType; title: Msg; body?: Msg; sig?: string; chain?: string; at: number; read: boolean }

/** Which filter tab each type belongs to. */
export const GROUP: Record<NotifType, 'tx' | 'kibo' | 'system'> = {
  send: 'tx', receive: 'tx', swap: 'tx', bridge: 'tx', pay: 'tx', fail: 'tx', pending: 'tx',
  levelup: 'kibo', hatch: 'kibo', reward: 'kibo', quest: 'kibo', xp: 'kibo',
  network: 'system', alert: 'system',
}
export const ICON: Record<NotifType, GameIconName> = {
  send: 'send', receive: 'receive', swap: 'swap', bridge: 'link', pay: 'send', fail: 'shield', pending: 'clock',
  network: 'globe', levelup: 'xp', hatch: 'egg-crack', reward: 'rewards', quest: 'quests', xp: 'xp', alert: 'bell',
}

const MAX = 150

type State = {
  items: Notif[]
  add: (n: Omit<Notif, 'id' | 'at' | 'read'>) => void
  markAllRead: () => void
  markRead: (id: string) => void
  remove: (id: string) => void
  clear: () => void
}

export const useNotifs = create<State>()(
  persist(
    (set, get) => ({
      items: [],
      add: (n) => {
        // the same transaction can report twice (e.g. "still confirming", then the watcher sees it): keep the newest only
        const rest = n.sig ? get().items.filter((x) => !(x.sig === n.sig && x.type === n.type)) : get().items
        const item: Notif = { ...n, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), read: false }
        set({ items: [item, ...rest].slice(0, MAX) })
      },
      markAllRead: () => set({ items: get().items.map((x) => (x.read ? x : { ...x, read: true })) }),
      markRead: (id) => set({ items: get().items.map((x) => (x.id === id ? { ...x, read: true } : x)) }),
      remove: (id) => set({ items: get().items.filter((x) => x.id !== id) }),
      clear: () => set({ items: [] }),
    }),
    { name: 'kibo-notifications', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
)

export const useUnread = () => useNotifs((s) => s.items.reduce((n, x) => n + (x.read ? 0 : 1), 0))

export const msgText = (m?: Msg) => (!m ? '' : 'raw' in m ? m.raw : String(i18n.t(m.k, m.p as any)))

/** Logs a notification and (optionally) shows the matching top toast with the same text. */
export function notify(
  n: Omit<Notif, 'id' | 'at' | 'read'> & { toast?: 'success' | 'error' | 'info'; icon?: GameIconName; action?: { label: string; onPress: () => void } },
) {
  const { toast: kind, icon, action, ...rest } = n
  useNotifs.getState().add(rest)
  if (kind) toast[kind](msgText(rest.title), rest.body ? msgText(rest.body) : undefined, { icon, action })
}
