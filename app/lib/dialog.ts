import { create } from 'zustand'
import type { GameIconName } from '@/components/ui/game-icon'
import i18n from '@/i18n'

/**
 * One dialog system for the whole app (replaces Alert.alert, which looks off-brand and does nothing on web).
 *
 *   await dialog.alert('Swap', 'Swap complete.')
 *   if (await dialog.confirm({ title: 'Disconnect?', danger: true })) …
 *   if (await dialog.authorize('Send 0.1 SOL')) …   // passcode / biometrics before signing
 *
 * Rendered by <DialogHost/> in the root layout.
 */
export type Row = { label: string; value: string; tone?: 'muted' | 'good' | 'warn' | 'bad' }
export type ConfirmOpts = {
  title: string
  message?: string
  icon?: GameIconName
  rows?: Row[]
  warning?: string
  confirmLabel?: string
  cancelLabel?: string | null // null = single button (alert)
  danger?: boolean
  tone?: 'violet' | 'gold'
}
type Pending =
  | { kind: 'confirm'; opts: ConfirmOpts; resolve: (v: boolean) => void }
  | { kind: 'auth'; reason: string; resolve: (v: boolean) => void }

type DialogState = { queue: Pending[]; push: (p: Pending) => void; shift: () => void }

export const useDialog = create<DialogState>((set, get) => ({
  queue: [],
  push: (p) => set({ queue: [...get().queue, p] }),
  shift: () => set({ queue: get().queue.slice(1) }),
}))

export const dialog = {
  confirm(opts: ConfirmOpts) {
    return new Promise<boolean>((resolve) => useDialog.getState().push({ kind: 'confirm', opts, resolve }))
  },
  alert(title: string, message?: string, icon?: GameIconName) {
    return new Promise<void>((resolve) =>
      useDialog.getState().push({ kind: 'confirm', opts: { title, message, icon, confirmLabel: i18n.t('common.ok'), cancelLabel: null }, resolve: () => resolve() }),
    )
  },
  /** Ask for the passcode (or biometrics) before a sensitive action. Resolves true when verified. */
  authorize(reason: string) {
    return new Promise<boolean>((resolve) => useDialog.getState().push({ kind: 'auth', reason, resolve }))
  },
}
