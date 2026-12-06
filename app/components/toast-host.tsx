import * as Haptics from 'expo-haptics'
import { useEffect, useRef } from 'react'
import { Animated, PanResponder, Platform, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GameIcon } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { useDark } from '@/lib/theme-mode'
import { ToastItem, useToast } from '@/lib/toast'

/** Renders the front toast as a pill that drops in from the top. Tap or swipe up to dismiss. */
export function ToastHost() {
  const front = useToast((s) => s.queue[0])
  return front ? <ToastView key={front.id} t={front} /> : null
}

// Computed at render: light pastels by day, deep tints with light ink at night (C.violet3/mint3/coral3 flip with the theme).
function tones(dark: boolean) {
  return {
    success: { bar: C.mint2, bg: dark ? '#1f3a33' : '#f2fbf6', ink: dark ? C.mint3 : '#1f6b51', fallback: 'check' as const },
    error: { bar: C.coral2, bg: dark ? '#3a2226' : '#fff3f0', ink: dark ? C.coral3 : '#9b3a2e', fallback: 'close' as const },
    info: { bar: C.violet2, bg: dark ? '#2a2450' : '#f5f1ff', ink: C.violet3, fallback: 'info' as const },
  }
}

function ToastView({ t }: { t: ToastItem }) {
  const insets = useSafeAreaInsets()
  const dismiss = useToast((s) => s.dismiss)
  const y = useRef(new Animated.Value(-140)).current
  const dark = useDark()
  const tone = tones(dark)[t.kind]
  const gone = useRef(false)

  function hide() {
    if (gone.current) return
    gone.current = true
    Animated.timing(y, { toValue: -160, duration: 220, useNativeDriver: true }).start(() => dismiss(t.id))
  }

  useEffect(() => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(t.kind === 'error' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success).catch(() => {})
    Animated.spring(y, { toValue: 0, friction: 8, tension: 90, useNativeDriver: true }).start()
    const id = setTimeout(hide, t.ms)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy < -6,
      onPanResponderMove: (_, g) => y.setValue(Math.min(0, g.dy)),
      onPanResponderRelease: (_, g) => (g.dy < -30 ? hide() : Animated.spring(y, { toValue: 0, useNativeDriver: true }).start()),
    }),
  ).current

  return (
    <Animated.View
      pointerEvents="box-none"
      style={{ position: 'absolute', top: Math.max(insets.top, 10) + 4, left: 12, right: 12, zIndex: 200, transform: [{ translateY: y }] }}
      {...pan.panHandlers}
    >
      <Pressable onPress={hide} accessibilityRole="alert" accessibilityLabel={`${t.title}. ${t.message ?? ''}`}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingRight: 14, borderRadius: 22, backgroundColor: tone.bg, borderWidth: 1, borderColor: dark ? C.line : 'rgba(255,255,255,0.9)', boxShadow: '0 14px 30px -14px rgba(40,20,90,0.45)' }}>
          <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: tone.bar }} />
          {t.icon ? (
            <GameIcon name={t.icon} size={34} />
          ) : (
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: tone.bar, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={tone.fallback} size={16} color="#fff" stroke={3} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Txt style={{ fontFamily: F.display, fontSize: 15.5, color: tone.ink }} numberOfLines={1}>{t.title}</Txt>
            {t.message ? <Txt v="small" color={C.muted} numberOfLines={2}>{t.message}</Txt> : null}
          </View>
          {t.action ? (
            <Pressable onPress={() => { t.action!.onPress(); hide() }} hitSlop={8} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: dark ? C.chip : 'rgba(255,255,255,0.9)' }}>
              <Txt v="small" color={tone.ink}>{t.action.label}</Txt>
            </Pressable>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  )
}
