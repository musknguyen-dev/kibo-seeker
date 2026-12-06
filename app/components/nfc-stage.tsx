import { useEffect, useRef } from 'react'
import { Animated, Easing, useWindowDimensions, View } from 'react-native'
import Svg, { Line, Path } from 'react-native-svg'
import { KiboMood, KiboView } from '@/components/kibo/kibo-view'
import { Icon } from '@/components/ui/icon'
import { Txt } from '@/components/ui/kit'
import { F } from '@/constants/theme'

export type NfcState = 'starting' | 'ready' | 'off' | 'unsupported' | 'busy' | 'done' | 'error'

// One square stage with everything centred on it: a soft glow, ripples spreading out while NFC is listening,
// Kibo (facing forward) on top, and one status badge at the bottom centre that changes with the state.
// All animation runs on the native driver.

const TONE: Record<NfcState, { glow: string; ring: string; badge: string }> = {
  starting: { glow: 'rgba(139,120,238,0.22)', ring: 'rgba(203,188,255,0.75)', badge: '#7b63e6' },
  ready: { glow: 'rgba(139,120,238,0.30)', ring: 'rgba(203,188,255,0.85)', badge: '#7b63e6' },
  busy: { glow: 'rgba(139,120,238,0.30)', ring: 'rgba(203,188,255,0.85)', badge: '#7b63e6' },
  done: { glow: 'rgba(63,214,150,0.28)', ring: 'rgba(127,227,185,0.8)', badge: '#22b07a' },
  error: { glow: 'rgba(240,110,90,0.24)', ring: 'rgba(255,160,140,0.8)', badge: '#e0604c' },
  off: { glow: 'rgba(255,255,255,0.08)', ring: 'rgba(255,255,255,0.3)', badge: '#5d567c' },
  unsupported: { glow: 'rgba(255,255,255,0.08)', ring: 'rgba(255,255,255,0.3)', badge: '#5d567c' },
}
const RIPPLES = 3
const RIPPLE_MS = 2400
const isListening = (s: NfcState) => s === 'ready' || s === 'starting' || s === 'busy'

export function NfcStage({ state, mood }: { state: NfcState; mood: KiboMood }) {
  const { width } = useWindowDimensions()
  const S = Math.min(width - 56, 310)
  const tone = TONE[state]
  const listening = isListening(state)

  // ripples: one clock and three evenly spaced phases, so the spacing never drifts
  const clock = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!listening) return
    clock.setValue(0)
    const loop = Animated.loop(Animated.timing(clock, { toValue: 1, duration: RIPPLE_MS, easing: Easing.linear, useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [listening, clock])

  // the glow breathes slowly
  const breathe = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [breathe])

  return (
    <View style={{ width: S, height: S, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', width: S * 0.8, height: S * 0.8, borderRadius: S, backgroundColor: tone.glow,
          transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.04] }) }],
        }}
      />
      {listening
        ? Array.from({ length: RIPPLES }, (_, i) => {
            const p = Animated.modulo(Animated.add(clock, i / RIPPLES), 1)
            return (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={{
                  position: 'absolute', width: S * 0.62, height: S * 0.62, borderRadius: S, borderWidth: 2, borderColor: tone.ring,
                  opacity: p.interpolate({ inputRange: [0, 0.12, 0.7, 1], outputRange: [0, 0.75, 0.25, 0] }),
                  transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.72, 1.6] }) }],
                }}
              />
            )
          })
        : null}
      <View style={{ width: S * 0.74, height: S * 0.84, marginTop: -S * 0.06 }}>
        <KiboView mini mood={mood} turn={-0.2} style={{ flex: 1 }} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', bottom: S * 0.02, alignItems: 'center', justifyContent: 'center' }}>
        <Badge state={state} color={tone.badge} />
      </View>
    </View>
  )
}

/** Status badge: contactless mark (pulsing) while listening, a popping check when done, a shaking "!" on errors. */
function Badge({ state, color }: { state: NfcState; color: string }) {
  const pop = useRef(new Animated.Value(0)).current
  const pulse = useRef(new Animated.Value(0)).current
  const shake = useRef(new Animated.Value(0)).current
  const burst = useRef(new Animated.Value(0)).current
  const listening = isListening(state)

  useEffect(() => {
    pop.setValue(0)
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start()
    if (state === 'done') {
      burst.setValue(0)
      Animated.timing(burst, { toValue: 1, duration: 750, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()
    }
    if (state === 'error') {
      shake.setValue(0)
      Animated.sequence([0.9, -0.8, 0.6, -0.4, 0.2, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 60, useNativeDriver: true }))).start()
    }
  }, [state, pop, burst, shake])

  useEffect(() => {
    if (!listening) {
      pulse.setValue(0)
      return
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [listening, pulse])

  const D = 58
  return (
    <View style={{ width: D, height: D, alignItems: 'center', justifyContent: 'center' }}>
      {state === 'done'
        ? Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2
            return (
              <Animated.View
                key={i}
                style={{
                  position: 'absolute', width: i % 2 ? 6 : 8, height: i % 2 ? 6 : 8, borderRadius: 4, backgroundColor: i % 2 ? '#ffe08a' : '#7fe3b9',
                  opacity: burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
                  transform: [
                    { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * 52] }) },
                    { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * 52] }) },
                  ],
                }}
              />
            )
          })
        : null}
      <Animated.View
        style={{
          width: D, height: D, borderRadius: D / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center',
          borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', boxShadow: `0 8px 20px -6px ${color}`,
          transform: [
            { scale: Animated.multiply(pop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }), pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] })) },
            { translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-8, 8] }) },
          ],
        }}
      >
        {state === 'done' ? (
          <Icon name="check" size={28} color="#fff" stroke={3.4} />
        ) : state === 'error' ? (
          <Txt style={{ fontFamily: F.displayBold, fontSize: 28, color: '#fff', lineHeight: 32 }}>!</Txt>
        ) : (
          <Contactless size={30} off={state === 'off' || state === 'unsupported'} />
        )}
      </Animated.View>
    </View>
  )
}

/** The standard contactless mark (three arcs), centred in its box; `off` draws it dimmed with a slash. */
function Contactless({ size, off }: { size: number; off?: boolean }) {
  const c = off ? 'rgba(255,255,255,0.55)' : '#fff'
  const x0 = 5
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {[4.5, 8.5, 12.5].map((r) => (
        <Path key={r} d={`M${x0 + r * 0.5} ${12 - r * 0.85} A ${r} ${r} 0 0 1 ${x0 + r * 0.5} ${12 + r * 0.85}`} stroke={c} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      ))}
      {off ? <Line x1={4} y1={20} x2={20} y2={4} stroke="#fff" strokeWidth={2.4} strokeLinecap="round" /> : null}
    </Svg>
  )
}
