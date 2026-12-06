import { LinearGradient } from 'expo-linear-gradient'
import { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'
import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, IconName } from '@/components/ui/icon'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Txt } from '@/components/ui/kit'
import { KiboTabButton } from '@/components/kibo-tab-button'
import { C } from '@/constants/theme'
import { useDark } from '@/lib/theme-mode'

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

const ICONS: Record<string, GameIconName> = { index: 'home', explore: 'explore', history: 'history', profile: 'profile' }

function Dock({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const dark = useDark()
  const labels: Record<string, string> = { index: t('tabs.home'), explore: t('tabs.explore'), history: t('tabs.history'), profile: t('tabs.profile') }
  const tab = (route: (typeof state.routes)[number], i: number) => {
    const on = state.index === i
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        onPress={() => !on && navigateToTab(route.key)}
        style={{ width: 60, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? (dark ? C.tintStrong : 'rgba(255,255,255,0.85)') : 'transparent', boxShadow: on ? `0 4px 12px -5px ${C.shadow}` : undefined }}
      >
        <GameIcon name={ICONS[route.name] ?? 'home'} size={on ? 32 : 28} dim={!on} />
        <Txt v="tiny" color={on ? C.violet3 : C.muted}>{labels[route.name]}</Txt>
      </Pressable>
    )
  }
  const r = state.routes
  return (
    <View style={{ position: 'absolute', left: 12, right: 12, bottom: Math.max(insets.bottom, 10) }}>
      <View style={{ height: 74, borderRadius: 30, overflow: 'visible', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 6, borderWidth: 1, borderColor: dark ? C.glassEdge : 'rgba(255,255,255,0.8)', boxShadow: `0 12px 30px -14px ${dark ? C.shadow : 'rgba(70,40,140,0.45)'}` }}>
        <LinearGradient colors={dark ? ['rgba(43,36,82,0.98)', 'rgba(30,25,64,0.97)'] : ['rgba(255,255,255,0.98)', 'rgba(246,242,253,0.97)']} style={{ position: 'absolute', inset: 0, borderRadius: 30 }} />
        {r.map((route, i) =>
          route.name === 'kibo' ? (
            <KiboTabButton key={route.key} focused={state.index === i} onPress={() => navigateToTab(route.key)} barColor={dark ? '#251f4c' : '#faf8fe'} />
          ) : (
            tab(route, i)
          ),
        )}
      </View>
    </View>
  )
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <Dock {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="kibo" />
      <Tabs.Screen name="history" />
      <Tabs.Screen name="profile" />
    </Tabs>
  )
}
