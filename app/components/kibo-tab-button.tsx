import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Txt } from '@/components/ui/kit'
import { C } from '@/constants/theme'

// Upper-body renders of the real 3D Kibo (same model, captured once), so the tab bar never runs a 3D view.
const BUST = {
  idle: require('@/assets/kibo/bust-idle.png'),
  blink: require('@/assets/kibo/bust-blink.png'),
  wave: require('@/assets/kibo/bust-wave.png'),
  cheer: require('@/assets/kibo/bust-cheer.png'),
  love: require('@/assets/kibo/bust-love.png'),
} as const
type Pose = keyof typeof BUST
const POSES = Object.keys(BUST) as Pose[]

const H = 92 // visible height of the bust above the bar's bottom edge
const IMG_H = 104
const IMG_W = IMG_H * (545 / 300)

/**
 * Kibo standing in the middle of the tab bar (opens Kibo's home). Its upper half rises out of the bar and the waist
 * fades into the bar colour. It breathes, sways and blinks, waves now and then, cheers when pressed and wears a
 * happy face while its home is open. All poses are stacked and cross-faded, so nothing reloads or flickers.
 */
export function KiboTabButton({ focused, onPress, barColor }: { focused: boolean; onPress: () => void; barColor: string }) {
  const { t } = useTranslation()
  const [pose, setPose] = useState<Pose>('idle')
  const busy = useRef(false)
  const breath = useRef(new Animated.Value(0)).current
  const press = useRef(new Animated.Value(0)).current

  // One breath every 7–10 s, then perfectly still. A never-ending loop here would make the whole window
  // redraw 60 times a second on every screen (the tab bar is always visible), which costs battery and heat.
  useEffect(() => {
    let alive = true
    let id: ReturnType<typeof setTimeout>
    const next = () => {
      id = setTimeout(() => {
        if (!alive) return
        breath.setValue(0)
        Animated.timing(breath, { toValue: 1, duration: 3600, easing: Easing.linear, useNativeDriver: true }).start(() => alive && next())
      }, 3500 + Math.random() * 3000)
    }
    next()
    return () => { alive = false; clearTimeout(id); breath.stopAnimation() }
  }, [breath])

  // blinks, and an occasional wave (more often while Kibo's home is open)
  useEffect(() => {
    let alive = true
    let id: ReturnType<typeof setTimeout>
    const tick = () => {
      id = setTimeout(() => {
        if (!alive) return
        if (!busy.current) {
          if (Math.random() < (focused ? 0.35 : 0.18)) {
            busy.current = true
            setPose('wave')
            setTimeout(() => { if (alive) { setPose('idle'); busy.current = false } }, 1600)
          } else {
            setPose('blink')
            setTimeout(() => alive && !busy.current && setPose('idle'), 140)
          }
        }
        tick()
      }, 2600 + Math.random() * 2600)
    }
    tick()
    return () => { alive = false; clearTimeout(id) }
  }, [focused])

  function tap() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    busy.current = true
    setPose(focused ? 'love' : 'cheer')
    setTimeout(() => { setPose('idle'); busy.current = false }, 900)
    if (!focused) onPress()
  }

  const a = breath.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 1, 0, -1, 0] })
  const b = breath.interpolate({ inputRange: [0, 0.125, 0.375, 0.625, 0.875, 1], outputRange: [0, 1, -1, 1, -1, 0] })
  const body = {
    transform: [
      { translateY: press.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) },
      { rotate: a.interpolate({ inputRange: [-1, 1], outputRange: ['-1.2deg', '1.2deg'] }) },
      { scaleY: Animated.add(b.interpolate({ inputRange: [-1, 1], outputRange: [0.985, 1.015] }), press.interpolate({ inputRange: [0, 1], outputRange: [0, -0.06] })) },
    ],
  }

  return (
    <View pointerEvents="box-none" style={{ alignItems: 'center', width: 100 }}>
      <Pressable
        onPressIn={() => Animated.timing(press, { toValue: 1, duration: 90, useNativeDriver: true }).start()}
        onPressOut={() => Animated.timing(press, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()}
        onPress={tap}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={t('kiboHome.tabA11y')}
        style={{ width: 100, height: H + 16, marginTop: -(H - 22), alignItems: 'center', justifyContent: 'flex-end' }}
      >
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, width: 100, height: H, overflow: 'hidden', alignItems: 'center' }}>
          {/* soft glow behind Kibo while its home is open */}
          {focused ? <View style={{ position: 'absolute', bottom: -30, width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(139,120,238,0.28)' }} /> : null}
          <Animated.View style={[{ position: 'absolute', top: 4, width: IMG_W, height: IMG_H, transformOrigin: 'bottom' } as any, body]}>
            {POSES.map((p) => (
              <Image key={p} source={BUST[p]} style={{ position: 'absolute', inset: 0, opacity: p === pose ? 1 : 0 }} contentFit="contain" />
            ))}
          </Animated.View>
          <LinearGradient colors={[`${barColor}00`, `${barColor}cc`, barColor]} locations={[0, 0.6, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 20 }} />
        </View>
        <Txt v="tiny" color={focused ? C.violet3 : C.muted} style={{ marginBottom: 2 }}>Kibo</Txt>
      </Pressable>
    </View>
  )
}
