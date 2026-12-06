import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboView } from '@/components/kibo/kibo-view'
import { Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'

/**
 * Cold-start intro shown over the app (the native splash is the same deep purple, so the hand-off is seamless):
 * Kibo leans in and peeks from the left edge, steps out with little hops and waves; the "kibo" title drops in
 * above, a "Hi!" bubble pops up, then everything fades into the app. Tap anywhere to skip.
 */
export function IntroSplash({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation()
  const title = useRef(new Animated.Value(0)).current
  const bubble = useRef(new Animated.Value(0)).current
  const fade = useRef(new Animated.Value(1)).current
  const [leaving, setLeaving] = useState(false)
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null)

  function leave() {
    if (leaving) return
    setLeaving(true)
    Animated.timing(fade, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onDone())
  }

  useEffect(() => {
    // title drops in while Kibo steps out; the speech bubble pops when the wave starts
    Animated.sequence([
      Animated.delay(1700),
      Animated.spring(title, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }),
    ]).start()
    Animated.sequence([Animated.delay(4000), Animated.spring(bubble, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true })]).start()
    safety.current = setTimeout(leave, 9500) // never trap the user if GL is slow or fails
    return () => {
      if (safety.current) clearTimeout(safety.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const ty = title.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] })
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100 }]}>
      <Pressable style={{ flex: 1 }} onPress={leave} accessibilityLabel={t('splash.skipA11y')}>
        <Screen backdrop="deep" edges={['top', 'bottom']}>
          <Animated.View style={{ alignItems: 'center', marginTop: 96, opacity: title, transform: [{ translateY: ty }] }}>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 72, color: '#f4ecff', letterSpacing: -2, lineHeight: 80, textShadowColor: 'rgba(141,122,232,0.7)', textShadowRadius: 22 }}>kibo</Txt>
            <Txt v="small" color={C.nightMuted}>{t('welcome.tagline')}</Txt>
          </Animated.View>
          <View style={{ flex: 1, marginHorizontal: -16 }}>
            <KiboView intro onIntroDone={() => setTimeout(leave, 650)} style={{ flex: 1 }} />
            {/* centred above Kibo's head (it ends its walk in the middle), with a small tail pointing down at it */}
            <View pointerEvents="none" style={{ position: 'absolute', top: '4%', left: 0, right: 0, alignItems: 'center' }}>
              <Animated.View style={{ alignItems: 'center', opacity: bubble, transform: [{ scale: bubble }] }}>
                <View style={{ paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, backgroundColor: '#fff' }}>
                  {/* always a white bubble, so the ink is fixed dark (C.ink turns light in dark mode) */}
                  <Txt style={{ fontFamily: F.display, fontSize: 20, color: '#221c38' }}>{t('splash.hi')}</Txt>
                </View>
                <View style={{ width: 14, height: 14, backgroundColor: '#fff', transform: [{ rotate: '45deg' }], marginTop: -8, borderRadius: 2 }} />
              </Animated.View>
            </View>
          </View>
          <Txt v="tiny" color={C.nightMuted} center style={{ marginBottom: 10 }}>{t('splash.skip')}</Txt>
        </Screen>
      </Pressable>
    </Animated.View>
  )
}
