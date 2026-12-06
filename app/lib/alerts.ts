import AsyncStorage from '@react-native-async-storage/async-storage'
import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { Platform } from 'react-native'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import i18n from '@/i18n'
import { fetchMarkets } from '@/lib/market'
import { price as fmtPrice } from '@/lib/format'
import { crossed, type PriceAlert } from './alerts-core'

/**
 * Price alerts that actually arrive. Alerts live on the phone; prices come from CoinGecko (through the Kibo
 * Worker, keyless fallback). They're checked every minute while the app is open and every ~15 minutes in the
 * background (Android WorkManager via expo-background-task); a crossing fires a local notification that opens
 * the token, with Swap one tap away. No push server or Firebase needed.
 */
export type { PriceAlert } from './alerts-core'
export { crossed } from './alerts-core'
export const MAX_ALERTS = 20
export const ALERT_TASK = 'kibo-price-alerts'
const CHANNEL = 'price-alerts'

type State = {
  alerts: PriceAlert[]
  add: (a: Omit<PriceAlert, 'id' | 'createdAt'>) => void
  remove: (id: string) => void
  rearm: (id: string) => void
  markFired: (ids: { id: string; price: number }[]) => void
}

export const useAlerts = create<State>()(
  persist(
    (set, get) => ({
      alerts: [],
      add: (a) => set({ alerts: [{ ...a, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, createdAt: Date.now() }, ...get().alerts].slice(0, MAX_ALERTS) }),
      remove: (id) => set({ alerts: get().alerts.filter((x) => x.id !== id) }),
      rearm: (id) => set({ alerts: get().alerts.map((x) => (x.id === id ? { ...x, firedAt: undefined, firedPrice: undefined } : x)) }),
      markFired: (hits) => {
        const m = new Map(hits.map((h) => [h.id, h.price]))
        set({ alerts: get().alerts.map((x) => (m.has(x.id) ? { ...x, firedAt: Date.now(), firedPrice: m.get(x.id) } : x)) })
      },
    }),
    { name: 'kibo-price-alerts', storage: createJSONStorage(() => AsyncStorage), version: 1 },
  ),
)

async function ensureChannel() {
  if (Platform.OS !== 'android') return
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: i18n.t('alerts.channel'),
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: '#8b78ee',
  })
}

/** Ask for notification permission (Android 13+ shows the system prompt). Returns whether we may notify. */
export async function ensureNotifyPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true
  await ensureChannel()
  const cur = await Notifications.getPermissionsAsync()
  if (cur.granted) return true
  const req = await Notifications.requestPermissionsAsync()
  return req.granted
}

/** Fetch prices, fire notifications for crossings, mark them. Used by the foreground watcher and the background task. */
export async function checkAlerts(prices?: Record<string, number>): Promise<number> {
  const armed = useAlerts.getState().alerts.filter((a) => !a.firedAt)
  if (!armed.length) return 0
  let map = prices
  if (!map) {
    const ids = [...new Set(armed.map((a) => a.coinId))]
    const coins = await fetchMarkets(ids)
    map = Object.fromEntries(coins.map((c) => [c.id, c.current_price]))
  }
  const hits = crossed(armed, map)
  if (!hits.length) return 0
  useAlerts.getState().markFired(hits.map((h) => ({ id: h.alert.id, price: h.price })))
  if (Platform.OS !== 'web') {
    await ensureChannel()
    for (const h of hits) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: i18n.t(h.alert.kind === 'above' ? 'alerts.notifAbove' : 'alerts.notifBelow', { sym: h.alert.symbol, price: fmtPrice(h.alert.price) }),
          body: i18n.t('alerts.notifBody', { sym: h.alert.symbol, now: fmtPrice(h.price) }),
          data: { kind: 'price-alert', coinId: h.alert.coinId },
          ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}),
        } as Notifications.NotificationContentInput,
        trigger: null,
      })
    }
  }
  return hits.length
}

// Background check. Defined at import time (this module is imported from the root layout), as TaskManager requires.
if (Platform.OS !== 'web') {
  TaskManager.defineTask(ALERT_TASK, async () => {
    try {
      await useAlerts.persist.rehydrate()
      await checkAlerts()
      return BackgroundTask.BackgroundTaskResult.Success
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed
    }
  })
}

/** Keep the background check registered only while there are armed alerts. */
export async function syncBackgroundTask() {
  if (Platform.OS === 'web') return
  try {
    const armed = useAlerts.getState().alerts.some((a) => !a.firedAt)
    const registered = await TaskManager.isTaskRegisteredAsync(ALERT_TASK)
    if (armed && !registered) await BackgroundTask.registerTaskAsync(ALERT_TASK, { minimumInterval: 15 })
    if (!armed && registered) await BackgroundTask.unregisterTaskAsync(ALERT_TASK)
  } catch {
    // background work unavailable (e.g. restricted by the OS): foreground checks still run
  }
}
