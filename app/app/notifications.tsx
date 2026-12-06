import * as WebBrowser from 'expo-web-browser'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { GameIcon } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Btn, Empty, Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C } from '@/constants/theme'
import { dialog } from '@/lib/dialog'
import { timeAgo } from '@/lib/format'
import { goBack } from '@/lib/nav'
import { GROUP, ICON, msgText, Notif, useNotifs } from '@/lib/notifications'
import { useDark } from '@/lib/theme-mode'

type Filter = 'all' | 'tx' | 'kibo' | 'system'
const FILTERS: Filter[] = ['all', 'tx', 'kibo', 'system']

// Soft tint behind each icon so the list reads at a glance: money in = mint, out = violet, problems = coral, Kibo = gold.
function tintFor(n: Notif, dark: boolean) {
  const a = dark ? 0.22 : 0.16
  if (n.type === 'fail') return `rgba(224,85,69,${a})`
  if (n.type === 'receive') return `rgba(42,163,140,${a})`
  if (GROUP[n.type] === 'kibo') return `rgba(229,163,58,${a})`
  if (n.type === 'network') return `rgba(61,127,208,${a})`
  return `rgba(138,92,240,${a})`
}

function dayKey(ms: number) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export default function Notifications() {
  const { t, i18n } = useTranslation()
  const dark = useDark()
  const items = useNotifs((s) => s.items)
  const markRead = useNotifs((s) => s.markRead)
  const [f, setF] = useState<Filter>('all')

  // Everything counts as seen once you've opened the inbox; the dots stay visible while you're here.
  useEffect(() => () => useNotifs.getState().markAllRead(), [])

  const list = useMemo(() => items.filter((n) => f === 'all' || GROUP[n.type] === f), [items, f])
  const groups = useMemo(() => {
    const today = dayKey(Date.now())
    const yesterday = dayKey(Date.now() - 86_400_000)
    const out: [string, Notif[]][] = []
    for (const n of list) {
      const k = dayKey(n.at)
      const label = k === today ? t('notifs.today') : k === yesterday ? t('notifs.yesterday') : new Date(n.at).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })
      const last = out[out.length - 1]
      if (last && last[0] === label) last[1].push(n)
      else out.push([label, [n]])
    }
    return out
  }, [list, t, i18n.language])
  const unread = items.some((n) => !n.read)

  function open(n: Notif) {
    markRead(n.id)
    if (n.sig && n.chain) WebBrowser.openBrowserAsync(AppConfig.explorer(n.sig, n.chain as any))
    else if (n.type === 'levelup' || n.type === 'hatch' || n.type === 'xp') router.push('/(tabs)')
    else if (n.type === 'reward') router.push('/rewards')
    else if (n.type === 'quest') router.push('/quests')
  }
  async function clearAll() {
    if (await dialog.confirm({ title: t('notifs.clearTitle'), message: t('notifs.clearBody'), danger: true, confirmLabel: t('notifs.clear') })) useNotifs.getState().clear()
  }

  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header
        title={t('notifs.title')}
        onBack={goBack}
        right={items.length ? (
          <Row gap={8}>
            {unread ? <Btn size="sm" tone="glass" label={t('notifs.readAll')} onPress={() => useNotifs.getState().markAllRead()} /> : null}
            <Btn size="sm" tone="glass" icon="close" a11y={t('notifs.clear')} onPress={clearAll} />
          </Row>
        ) : undefined}
      />
      <Row style={{ backgroundColor: C.chip, borderRadius: 18, padding: 5, marginBottom: 10 }} gap={4}>
        {FILTERS.map((k) => (
          <Pressable key={k} onPress={() => setF(k)} accessibilityRole="tab" accessibilityState={{ selected: f === k }} style={{ flex: 1, paddingVertical: 9, borderRadius: 14, backgroundColor: f === k ? C.surface : 'transparent', alignItems: 'center' }}>
            <Txt v="small" color={f === k ? C.ink : C.muted} numberOfLines={1}>{t(`notifs.f.${k}`)}</Txt>
          </Pressable>
        ))}
      </Row>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        {!list.length && <Empty icon="bell" title={t('notifs.empty')} body={t('notifs.emptyBody')} />}
        {groups.map(([day, rows]) => (
          <View key={day} style={{ gap: 8 }}>
            <Txt v="small" color={C.muted} style={{ marginLeft: 4 }}>{day}</Txt>
            <Panel style={{ paddingVertical: 2, paddingHorizontal: 0 }}>
              {rows.map((n, i) => (
                <Pressable
                  key={n.id}
                  onPress={() => open(n)}
                  accessibilityRole="button"
                  accessibilityLabel={`${n.read ? '' : t('notifs.unreadA11y') + '. '}${msgText(n.title)}. ${msgText(n.body)}`}
                  style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                >
                  <Row gap={12} style={{ paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: i === rows.length - 1 ? 0 : 1, borderColor: C.line }}>
                    <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: tintFor(n, dark), alignItems: 'center', justifyContent: 'center' }}>
                      <GameIcon name={ICON[n.type]} size={30} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Row gap={6}>
                        <Txt v="body" style={{ flex: 1 }} numberOfLines={1} color={n.type === 'fail' ? C.coral3 : C.ink}>{msgText(n.title)}</Txt>
                        <Txt v="tiny" color={C.muted}>{timeAgo(n.at)}</Txt>
                      </Row>
                      {n.body ? <Txt v="small" color={C.muted} numberOfLines={2}>{msgText(n.body)}</Txt> : null}
                      {n.sig ? (
                        <Row gap={4}>
                          <Txt v="tiny" color={C.violet3}>{t('common.viewExplorer')}</Txt>
                          <Icon name="external" size={11} color={C.violet3} />
                        </Row>
                      ) : null}
                    </View>
                    {!n.read ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: C.coral2 }} /> : null}
                  </Row>
                </Pressable>
              ))}
            </Panel>
          </View>
        ))}
        {list.length ? (
          <Pressable onPress={() => router.push('/(tabs)/history')} style={{ alignSelf: 'center', padding: 8 }} accessibilityRole="link">
            <Txt v="small" color={C.violet3}>{t('notifs.fullHistory')}</Txt>
          </Pressable>
        ) : null}
      </ScrollView>
    </Screen>
  )
}
