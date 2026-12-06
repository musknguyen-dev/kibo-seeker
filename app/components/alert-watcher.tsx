import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { Platform } from 'react-native'
import { checkAlerts, syncBackgroundTask, useAlerts } from '@/lib/alerts'
import { price as fmtPrice } from '@/lib/format'
import { useMarkets } from '@/lib/hooks'
import { notify } from '@/lib/notifications'

if (Platform.OS !== 'web') {
  // show alerts as banners even while the app is open
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  })
}

/**
 * Foreground side of price alerts: re-checks with the live market query (refreshes every minute), keeps the
 * background task registered while alerts are armed, logs each hit in the in-app inbox, and opens the token
 * when a notification is tapped.
 */
export function AlertWatcher() {
  const alerts = useAlerts((s) => s.alerts)
  const ids = useMemo(() => [...new Set(alerts.filter((a) => !a.firedAt).map((a) => a.coinId))], [alerts])
  const markets = useMarkets(ids.length ? ids : ['solana'])

  useEffect(() => {
    syncBackgroundTask()
  }, [alerts])

  useEffect(() => {
    if (!ids.length || !markets.data) return
    const before = new Set(useAlerts.getState().alerts.filter((a) => a.firedAt).map((a) => a.id))
    checkAlerts(Object.fromEntries(markets.data.map((c) => [c.id, c.current_price]))).then((n) => {
      if (!n) return
      for (const a of useAlerts.getState().alerts) {
        if (!a.firedAt || before.has(a.id)) continue
        notify({
          type: 'alert',
          title: { k: a.kind === 'above' ? 'alerts.notifAbove' : 'alerts.notifBelow', p: { sym: a.symbol, price: fmtPrice(a.price) } },
          body: { k: 'alerts.notifBody', p: { sym: a.symbol, now: fmtPrice(a.firedPrice ?? 0) } },
          toast: Platform.OS === 'web' ? 'info' : undefined, // on the phone the system notification shows it
          icon: 'bell',
        })
      }
    }).catch(() => {})
  }, [markets.data, ids.length])

  useEffect(() => {
    if (Platform.OS === 'web') return
    const open = (r: Notifications.NotificationResponse | null) => {
      const d = r?.notification.request.content.data as { kind?: string; coinId?: string } | undefined
      if (d?.kind === 'price-alert' && d.coinId) router.push({ pathname: '/token/[id]', params: { id: d.coinId, cg: d.coinId, from: 'alert' } })
    }
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {})
    const sub = Notifications.addNotificationResponseReceivedListener(open)
    return () => sub.remove()
  }, [])

  return null
}

