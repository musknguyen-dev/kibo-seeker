import { Image } from 'expo-image'
import * as Haptics from 'expo-haptics'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef } from 'react'
import { Animated, Easing, Modal, Platform, useWindowDimensions, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg'
import { OUTFIT_THUMBS } from '@/assets/outfits'
import { GameIcon } from '@/components/ui/game-icon'
import { Btn, Txt } from '@/components/ui/kit'
import { F } from '@/constants/theme'
import { OpenResult, Tier, TIER_COLOR, TIER_GLOW } from '@/lib/gacha'

const KIBO_BUST = require('@/assets/kibo/bust-wave.png')
const CW = 200 // card size (trading-card proportions)
const CH = 280
const PIPS: Record<Tier, number> = { common: 1, rare: 2, epic: 3, legendary: 4 }
const GOLD = ['#fff1b8', '#e9b949', '#a8741c', '#f6d77a'] as const
const RAYS = 16
// art-panel colours per rarity: [light centre, deep edge]
const ART: Record<Tier, [string, string]> = {
  common: ['#9fb0cc', '#1e2536'],
  rare: ['#5aa8ff', '#0b1a44'],
  epic: ['#ff7ac0', '#3d0b2c'],
  legendary: ['#ffd25e', '#4a2604'],
}
// sparkle burst: angle (deg), distance, size
const BURST = Array.from({ length: 14 }, (_, i) => [i * (360 / 14) + (i % 2) * 9, 120 + (i % 3) * 36, 8 + (i % 4) * 3] as const)

const buzz = (k: 'light' | 'heavy' | 'success') => {
  if (Platform.OS === 'web') return
  if (k === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
  else Haptics.impactAsync(k === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {})
}

function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={color} />
    </Svg>
  )
}

/** A soft radial glow (no hard edge), sized w×h, in `color`. */
function SoftGlow({ w, h, color, id, strength = 0.85 }: { w: number; h: number; color: string; id: string; strength?: number }) {
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={color} stopOpacity={strength} />
          <Stop offset="0.45" stopColor={color} stopOpacity={strength * 0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d={`M0 ${h / 2} A${w / 2} ${h / 2} 0 1 0 ${w} ${h / 2} A${w / 2} ${h / 2} 0 1 0 0 ${h / 2} Z`} fill={`url(#${id})`} />
    </Svg>
  )
}

/** Gold frame shared by both faces: a gradient rim and a thin inner line with corner brackets. */
function GoldFrame({ children, radius = 16 }: { children: React.ReactNode; radius?: number }) {
  return (
    <View style={{ width: CW, height: CH, borderRadius: radius, padding: 3 }}>
      <LinearGradient colors={GOLD} locations={[0, 0.35, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0, borderRadius: radius }} />
      <View style={{ flex: 1, borderRadius: radius - 3, overflow: 'hidden' }}>{children}</View>
    </View>
  )
}

function Corners({ color }: { color: string }) {
  const s = { position: 'absolute' as const, width: 18, height: 18, borderColor: color }
  return (
    <>
      <View style={{ ...s, top: 10, left: 10, borderTopWidth: 2, borderLeftWidth: 2 }} />
      <View style={{ ...s, top: 10, right: 10, borderTopWidth: 2, borderRightWidth: 2 }} />
      <View style={{ ...s, bottom: 10, left: 10, borderBottomWidth: 2, borderLeftWidth: 2 }} />
      <View style={{ ...s, bottom: 10, right: 10, borderBottomWidth: 2, borderRightWidth: 2 }} />
    </>
  )
}

/** The face-down card: dark lacquer, gold filigree lines and Kibo in a gold diamond. */
function CardBack() {
  return (
    <GoldFrame>
      <LinearGradient colors={['#2a2140', '#130f22']} style={{ position: 'absolute', inset: 0 }} />
      <View style={{ position: 'absolute', inset: 8, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(240,200,110,0.55)' }} />
      <Corners color="rgba(246,215,122,0.9)" />
      {[0.28, 0.72].map((y) => (
        <View key={y} style={{ position: 'absolute', left: 30, right: 30, top: `${y * 100}%`, height: 1, backgroundColor: 'rgba(240,200,110,0.35)' }} />
      ))}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 92, height: 92, transform: [{ rotate: '45deg' }], borderRadius: 14, padding: 3 }}>
          <LinearGradient colors={GOLD} locations={[0, 0.35, 0.7, 1]} style={{ position: 'absolute', inset: 0, borderRadius: 14 }} />
          <View style={{ flex: 1, borderRadius: 11, backgroundColor: '#1d1631', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            <Image source={KIBO_BUST} style={{ width: 96, height: 54, transform: [{ rotate: '-45deg' }, { translateY: 6 }] }} contentFit="contain" />
          </View>
        </View>
      </View>
    </GoldFrame>
  )
}

/** The face-up card: rarity-tinted art panel, the prize, a name plate and rarity pips. */
function CardFront({ result, title, pips, shine, tilt }: { result: OpenResult; title: string; pips: Animated.Value[]; shine: Animated.Value; tilt: Animated.AnimatedInterpolation<number> }) {
  const { t } = useTranslation()
  const { tier, prize } = result
  const color = TIER_COLOR[tier]
  const glow = TIER_GLOW[tier]
  return (
    <GoldFrame>
      <LinearGradient colors={['#2a2140', '#171228']} style={{ position: 'absolute', inset: 0 }} />
      {/* art panel */}
      <View style={{ margin: 9, height: 168, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(246,215,122,0.6)' }}>
        <Svg width={CW - 24} height={168} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Defs>
            <RadialGradient id={`art-${tier}`} cx="50%" cy="42%" rx="70%" ry="70%">
              <Stop offset="0" stopColor={ART[tier][0]} stopOpacity={1} />
              <Stop offset="1" stopColor={ART[tier][1]} stopOpacity={1} />
            </RadialGradient>
          </Defs>
          <Path d={`M0 0 H${CW - 24} V168 H0 Z`} fill={`url(#art-${tier})`} />
        </Svg>
        <LinearGradient colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 0.45 }} style={{ position: 'absolute', inset: 0 }} />
        {prize.type === 'outfit' && OUTFIT_THUMBS[prize.itemId] ? (
          <Image source={OUTFIT_THUMBS[prize.itemId]} style={{ width: 140, height: 140 }} contentFit="contain" cachePolicy="memory" />
        ) : prize.type === 'bites' ? (
          <GameIcon name="bites" size={104} />
        ) : (
          <View style={{ width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#fff3c4', backgroundColor: '#7c5cf0', boxShadow: '0 6px 18px rgba(0,0,0,0.35)' }}>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 48, color: '#fff' }}>K</Txt>
          </View>
        )}
      </View>
      {/* name plate */}
      <View style={{ marginHorizontal: 14, marginTop: 2, paddingVertical: 5, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(246,215,122,0.7)', backgroundColor: 'rgba(20,14,36,0.9)' }}>
        <Txt numberOfLines={1} style={{ fontFamily: F.displayBold, fontSize: 15, color: '#fff' }}>{title}</Txt>
      </View>
      <Txt center style={{ marginTop: 6, fontFamily: F.bodyBlack, fontSize: 11, letterSpacing: 2, color: glow }}>{t(`outfit.rarity.${tier}`).toUpperCase()}</Txt>
      {/* rarity pips fill in one by one */}
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 7, marginTop: 6 }}>
        {pips.map((p, i) => (
          <View key={i} style={{ width: 11, height: 11, transform: [{ rotate: '45deg' }], borderRadius: 2, borderWidth: 1, borderColor: 'rgba(246,215,122,0.6)' }}>
            <Animated.View style={{ flex: 1, borderRadius: 1, backgroundColor: i < PIPS[tier] ? '#f6d77a' : 'transparent', opacity: p, transform: [{ scale: p.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.2, 1.5, 1] }) }] }} />
          </View>
        ))}
      </View>
      {/* holographic sheen that slides as the card tilts */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -60, bottom: -60, width: 120, left: CW / 2 - 60, opacity: 0.32, transform: [{ translateX: tilt.interpolate({ inputRange: [-1, 1], outputRange: [-120, 120] }) }, { rotate: '22deg' }] }}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,240,200,0.8)', 'rgba(190,230,255,0.6)', 'rgba(255,255,255,0)']} locations={[0, 0.45, 0.6, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
      </Animated.View>
      {/* foil shine sweeping across */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -40, bottom: -40, width: 70, opacity: shine.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 1, 1, 0] }), transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-110, CW + 40] }) }, { rotate: '18deg' }] }}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1 }} />
      </Animated.View>
    </GoldFrame>
  )
}

/**
 * Prize reveal, staged like a premium card pull:
 * 1) build-up: the face-down card hovers over a ring of light, its rarity glow swelling and the card trembling;
 * 2) slow flip; 3) a burst of light as it turns edge-on; 4) a foil shine sweeps the face and sparkles fly out;
 * 5) punch: the card pops, rarity pips fill in one by one (with haptics), then the text and buttons arrive.
 * Face up, the card keeps tilting slowly in 3D (gold edge thickness and a holographic sheen follow the tilt).
 */
export function Reveal({ result, onClose, onAgain, onWear, againLabel, canAgain }: {
  result: OpenResult | null
  onClose: () => void
  onAgain: () => void
  onWear?: () => void
  againLabel: string
  canAgain: boolean
}) {
  const { t } = useTranslation()
  const { width } = useWindowDimensions()
  const enter = useRef(new Animated.Value(0)).current
  const build = useRef(new Animated.Value(0)).current
  const tremble = useRef(new Animated.Value(0)).current
  const flip = useRef(new Animated.Value(0)).current
  const burst = useRef(new Animated.Value(0)).current
  const shine = useRef(new Animated.Value(0)).current
  const pop = useRef(new Animated.Value(1)).current
  const sparks = useRef(new Animated.Value(0)).current
  const text = useRef(new Animated.Value(0)).current
  const spin = useRef(new Animated.Value(0)).current
  const hover = useRef(new Animated.Value(0)).current
  const pips = useRef(Array.from({ length: 4 }, () => new Animated.Value(0))).current
  const sway = useRef(new Animated.Value(0)).current // -1..1, the slow 3D tilt once face up
  const settle = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!result) return
    ;[enter, build, tremble, flip, burst, shine, sparks, text, settle, ...pips].forEach((v) => v.setValue(0))
    pop.setValue(1)
    const n = PIPS[result.tier]
    const big = result.tier === 'epic' || result.tier === 'legendary'
    const shake = Animated.loop(Animated.sequence([
      Animated.timing(tremble, { toValue: 1, duration: 45, useNativeDriver: true }),
      Animated.timing(tremble, { toValue: -1, duration: 90, useNativeDriver: true }),
      Animated.timing(tremble, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]))
    const timers: ReturnType<typeof setTimeout>[] = []
    const at = (ms: number, f: () => void) => timers.push(setTimeout(f, ms))

    Animated.timing(enter, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()
    // 1) build-up
    Animated.timing(build, { toValue: 1, duration: big ? 1300 : 900, easing: Easing.in(Easing.quad), useNativeDriver: true }).start()
    at(big ? 500 : 350, () => { shake.start(); buzz('light') })
    const flipAt = big ? 1350 : 950
    // 2) slow flip, 3) burst at edge-on
    at(flipAt, () => {
      shake.stop(); tremble.setValue(0)
      Animated.timing(flip, { toValue: 1, duration: big ? 900 : 650, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start()
    })
    at(flipAt + (big ? 420 : 300), () => {
      buzz('heavy')
      Animated.sequence([
        Animated.timing(burst, { toValue: 1, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(burst, { toValue: 0, duration: 700, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start()
      Animated.timing(sparks, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()
    })
    // 4) foil shine + 5) punch
    const landed = flipAt + (big ? 900 : 650)
    at(landed, () => {
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.09, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }),
      ]).start()
      Animated.timing(shine, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start()
      Animated.timing(settle, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start()
    })
    for (let i = 0; i < n; i++) {
      at(landed + 300 + i * 170, () => {
        buzz(i === n - 1 && big ? 'success' : 'light')
        Animated.timing(pips[i], { toValue: 1, duration: 260, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start()
      })
    }
    at(landed + 300 + n * 170, () => Animated.timing(text, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start())

    const loops = [
      Animated.loop(Animated.timing(spin, { toValue: 1, duration: 26000, easing: Easing.linear, useNativeDriver: true })),
      Animated.loop(Animated.sequence([
        Animated.timing(hover, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(hover, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 4400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])),
    ]
    loops.forEach((l) => l.start())
    return () => { timers.forEach(clearTimeout); shake.stop(); loops.forEach((l) => l.stop()) }
  }, [result, enter, build, tremble, flip, burst, shine, pop, sparks, text, spin, hover, pips, sway, settle])

  if (!result) return null
  const { tier, prize } = result
  const color = TIER_COLOR[tier]
  const glow = TIER_GLOW[tier]
  const R = Math.min(width, 520) * 0.9
  const title =
    prize.type === 'outfit'
      ? t(`outfit.items.${prize.itemId}`, { defaultValue: prize.itemId })
      : prize.type === 'bites'
        ? t('gacha.win.bites', { n: prize.amount.toLocaleString('en-US') })
        : t('gacha.win.kibo', { n: prize.amount })
  const note = result.pity
    ? { text: t('gacha.pityHit'), c: '#ffd36b' }
    : result.duplicate
      ? { text: t('gacha.duplicate', { n: result.duplicate.bites }), c: 'rgba(255,255,255,0.75)' }
      : result.fallback
        ? { text: t('gacha.fallback', { n: result.fallback.bites }), c: 'rgba(255,255,255,0.75)' }
        : prize.type === 'outfit'
          ? { text: t('gacha.newOutfit'), c: 'rgba(255,255,255,0.75)' }
          : null

  const revealed = flip.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0, 0, 1, 1] })
  const tilt = Animated.multiply(sway, settle) // -1..1, 0 until the card has landed face up
  const tiltDeg = (a: number) => tilt.interpolate({ inputRange: [-1, 1], outputRange: [`${-a}deg`, `${a}deg`] })
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={{ flex: 1, opacity: enter }}>
        <LinearGradient colors={['#07050f', '#120d22', '#07050f']} style={{ position: 'absolute', inset: 0 }} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 150 }}>
          <View style={{ width: CW, height: CH, alignItems: 'center', justifyContent: 'center' }}>
            {/* rays behind, only once the card is face up */}
            <Animated.View pointerEvents="none" style={{ position: 'absolute', width: R * 2, height: R * 2, opacity: Animated.multiply(revealed, 0.75), transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
              <Svg width={R * 2} height={R * 2} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}>
                <Defs>
                  <RadialGradient id="ray" cx="0" cy="0" r={R} gradientUnits="userSpaceOnUse">
                    <Stop offset="0.12" stopColor={glow} stopOpacity={0.5} />
                    <Stop offset="0.5" stopColor={glow} stopOpacity={0.12} />
                    <Stop offset="1" stopColor={glow} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                {Array.from({ length: RAYS }, (_, i) => {
                  const a = (i / RAYS) * Math.PI * 2
                  const w = i % 2 ? 0.025 : 0.045
                  return <Path key={i} d={`M0 0 L${Math.cos(a - w) * R} ${Math.sin(a - w) * R} L${Math.cos(a + w) * R} ${Math.sin(a + w) * R} Z`} fill="url(#ray)" />
                })}
              </Svg>
            </Animated.View>

            {/* rarity glow swelling behind the card */}
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute', width: CW * 2.2, height: CH * 1.9,
                opacity: Animated.add(build.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.85] }), Animated.multiply(revealed, 0.15)),
                transform: [{ scale: build.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.08] }) }],
              }}
            >
              <SoftGlow w={CW * 2.2} h={CH * 1.9} color={glow} id="cardGlow" strength={0.7} />
            </Animated.View>

            {/* floor: the card's soft shadow and a thin ring of light */}
            <View pointerEvents="none" style={{ position: 'absolute', bottom: -70, alignItems: 'center', justifyContent: 'center' }}>
              <Animated.View style={{ position: 'absolute', opacity: build.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }}>
                <SoftGlow w={300} h={84} color={glow} id="floorGlow" strength={0.55} />
              </Animated.View>
              <Svg width={230} height={52}>
                <Defs>
                  <RadialGradient id="ringStroke" cx="50%" cy="50%" rx="50%" ry="50%">
                    <Stop offset="0.6" stopColor="#fff6d8" stopOpacity={0.15} />
                    <Stop offset="1" stopColor="#fff6d8" stopOpacity={0.95} />
                  </RadialGradient>
                </Defs>
                <Path d="M6 26 A109 20 0 1 0 224 26 A109 20 0 1 0 6 26 Z" fill="none" stroke="url(#ringStroke)" strokeWidth={2} />
              </Svg>
              <View style={{ position: 'absolute' }}>
                <SoftGlow w={150} h={30} color="#000000" id="cardShadow" strength={0.6} />
              </View>
            </View>

            {/* sparkle burst */}
            {BURST.map(([deg, d, s], i) => {
              const a = (deg * Math.PI) / 180
              return (
                <Animated.View
                  key={i}
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    opacity: sparks.interpolate({ inputRange: [0, 0.08, 0.7, 1], outputRange: [0, 1, 0.8, 0] }),
                    transform: [
                      { translateX: sparks.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * d] }) },
                      { translateY: sparks.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * d] }) },
                      { scale: sparks.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.2, 1.2, 0.5] }) },
                      { rotate: sparks.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${i % 2 ? 160 : -160}deg`] }) },
                    ],
                  }}
                >
                  <Sparkle size={s} color={i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? glow : '#ffd36b'} />
                </Animated.View>
              )
            })}

            {/* the card: hovers, trembles, flips, pops */}
            <Animated.View
              style={{
                transform: [
                  { translateY: Animated.add(hover.interpolate({ inputRange: [0, 1], outputRange: [3, -5] }), enter.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] })) },
                  { rotateZ: tremble.interpolate({ inputRange: [-1, 1], outputRange: ['-1.6deg', '1.6deg'] }) },
                  { scale: pop },
                  { perspective: 900 },
                  { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) },
                  { rotateY: tiltDeg(16) },
                  { rotateX: tiltDeg(-5) },
                ],
              }}
            >
              {/* card thickness: gold edge layers that show as it tilts */}
              {['#6e4a12', '#8f6219', '#b07a22', '#d29a34'].map((c, i) => (
                <Animated.View
                  key={c}
                  pointerEvents="none"
                  style={{ position: 'absolute', width: CW, height: CH, borderRadius: 16, backgroundColor: c, transform: [{ translateX: tilt.interpolate({ inputRange: [-1, 1], outputRange: [(4 - i) * 1.6, -(4 - i) * 1.6] }) }, { translateY: (4 - i) * 0.8 }] }}
                />
              ))}
              <Animated.View style={{ opacity: flip.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [1, 1, 0, 0] }) }}>
                <CardBack />
              </Animated.View>
              <Animated.View style={{ position: 'absolute', inset: 0, opacity: revealed, transform: [{ rotateY: '180deg' }] }}>
                <CardFront result={result} title={title} pips={pips} shine={shine} tilt={tilt} />
              </Animated.View>
            </Animated.View>

            {/* 3) the burst of light at edge-on: a tall beam and a soft flash */}
            <Animated.View pointerEvents="none" style={{ position: 'absolute', width: 26, height: CH * 2.4, borderRadius: 13, opacity: burst, transform: [{ scaleX: burst.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.6] }) }] }}>
              <LinearGradient colors={['rgba(255,255,255,0)', '#ffffff', glow, 'rgba(255,255,255,0)']} locations={[0, 0.42, 0.58, 1]} style={{ flex: 1, borderRadius: 13 }} />
            </Animated.View>
            <Animated.View pointerEvents="none" style={{ position: 'absolute', width: 460, height: 460, opacity: Animated.multiply(burst, 0.9), transform: [{ scale: burst.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.15] }) }] }}>
              <SoftGlow w={460} h={460} color="#fff6d8" id="flash" strength={0.75} />
            </Animated.View>
          </View>

          <Animated.View style={{ alignItems: 'center', marginTop: 84, paddingHorizontal: 32, opacity: text, transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 24, color: '#fff' }} center>{title}</Txt>
            {note ? <Txt v="small" color={note.c} center style={{ marginTop: 6, maxWidth: 300 }}>{note.text}</Txt> : null}
          </Animated.View>
        </View>

        <Animated.View style={{ position: 'absolute', bottom: 36, left: 0, right: 0, alignItems: 'center', opacity: text }}>
          <View style={{ width: '100%', maxWidth: 420, paddingHorizontal: 24, gap: 10 }}>
            {onWear ? <Btn size="lg" full tone="gold" label={t('gacha.wearNow')} onPress={onWear} /> : null}
            <Btn size="lg" full tone="violet" label={againLabel} disabled={!canAgain} onPress={onAgain} />
            <Btn size="md" full tone="glassDark" label={t('common.done')} onPress={onClose} />
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  )
}
