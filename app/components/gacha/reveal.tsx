import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useEffect, useRef } from 'react'
import { Animated, Easing, Modal, useWindowDimensions, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg'
import { OUTFIT_THUMBS } from '@/assets/outfits'
import { GameIcon } from '@/components/ui/game-icon'
import { Btn, Txt } from '@/components/ui/kit'
import { F } from '@/constants/theme'
import { OpenResult, TIER_COLOR, TIER_GLOW } from '@/lib/gacha'

const RAYS = 18
const SPARKS: [number, number, number, number][] = [
  // x, y (relative to centre), size, delay (ms)
  [-118, -126, 14, 0], [126, -96, 10, 500], [-150, 18, 9, 900], [146, 52, 13, 250],
  [-92, 132, 10, 700], [104, 138, 8, 1100], [-30, -168, 8, 1300], [40, 176, 9, 400],
]

/** Four-point sparkle. */
function Sparkle({ size, color }: { size: number; color: string }) {
  const s = size
  return (
    <Svg width={s} height={s} viewBox="0 0 24 24">
      <Path d="M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z" fill={color} />
    </Svg>
  )
}

/**
 * Prize reveal. Soft bloom and fading light rays in the rarity colour slowly turn behind a card that flips in;
 * the prize floats on the card, sparkles twinkle around it, and epic / legendary add a confetti burst.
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
  const spin = useRef(new Animated.Value(0)).current
  const enter = useRef(new Animated.Value(0)).current
  const flip = useRef(new Animated.Value(0)).current
  const bob = useRef(new Animated.Value(0)).current
  const twinkle = useRef(new Animated.Value(0)).current
  const conf = useRef(new Animated.Value(0)).current
  const text = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!result) return
    ;[enter, flip, conf, text].forEach((v) => v.setValue(0))
    Animated.sequence([
      Animated.timing(enter, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.parallel([
        Animated.spring(flip, { toValue: 1, friction: 7, tension: 60, useNativeDriver: true }),
        Animated.timing(conf, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.sequence([Animated.delay(220), Animated.timing(text, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true })]),
      ]),
    ]).start()
    const loops = [
      Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: true })),
      Animated.loop(Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])),
      Animated.loop(Animated.timing(twinkle, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true })),
    ]
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [result, enter, flip, conf, text, spin, bob, twinkle])

  if (!result) return null
  const { tier, prize } = result
  const color = TIER_COLOR[tier]
  const glow = TIER_GLOW[tier]
  const big = tier === 'epic' || tier === 'legendary'
  const R = Math.min(width, 520) * 0.85 // ray radius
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

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={{ flex: 1, opacity: enter }}>
        <LinearGradient colors={['rgba(12,8,30,0.94)', 'rgba(22,14,48,0.96)']} style={{ position: 'absolute', inset: 0 }} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 170 }}>
          {/* one stage: every effect and the card share its centre */}
          <View style={{ width: 196, height: 196, alignItems: 'center', justifyContent: 'center' }}>
          {/* bloom */}
          {[1.0, 0.72, 0.48].map((k, i) => (
            <Animated.View
              key={i}
              pointerEvents="none"
              style={{
                position: 'absolute', width: R * k * 1.15, height: R * k * 1.15, borderRadius: R, backgroundColor: glow, opacity: 0.07 + i * 0.05,
                transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
              }}
            />
          ))}
          {/* slim rays that fade out toward the edge */}
          <Animated.View pointerEvents="none" style={{ position: 'absolute', width: R * 2, height: R * 2, opacity: big ? 0.9 : 0.6, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }, { scale: flip.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>
            <Svg width={R * 2} height={R * 2} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}>
              <Defs>
                <RadialGradient id="ray" cx="0" cy="0" r={R} gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor={glow} stopOpacity={0.55} />
                  <Stop offset="0.45" stopColor={glow} stopOpacity={0.18} />
                  <Stop offset="1" stopColor={glow} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              {Array.from({ length: RAYS }, (_, i) => {
                const a = (i / RAYS) * Math.PI * 2
                const w = i % 2 ? 0.035 : 0.06
                return <Path key={i} d={`M0 0 L${Math.cos(a - w) * R} ${Math.sin(a - w) * R} L${Math.cos(a + w) * R} ${Math.sin(a + w) * R} Z`} fill="url(#ray)" />
              })}
            </Svg>
          </Animated.View>

          {/* sparkles */}
          {SPARKS.map(([x, y, s, d], i) => {
            const p = Animated.modulo(Animated.add(twinkle, d / 1800), 1)
            return (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  opacity: Animated.multiply(flip, p.interpolate({ inputRange: [0, 0.25, 0.5, 1], outputRange: [0, 1, 0, 0] })),
                  transform: [{ translateX: x }, { translateY: y }, { scale: p.interpolate({ inputRange: [0, 0.25, 0.5, 1], outputRange: [0.3, 1, 0.3, 0.3] }) }, { rotate: p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }],
                }}
              >
                <Sparkle size={s} color={i % 3 === 0 ? '#ffffff' : glow} />
              </Animated.View>
            )
          })}

          {/* confetti for epic / legendary */}
          {big
            ? Array.from({ length: 22 }, (_, i) => {
                const a = (i / 22) * Math.PI * 2 + (i % 2) * 0.12
                const d = 120 + (i % 4) * 34
                return (
                  <Animated.View
                    key={`c${i}`}
                    pointerEvents="none"
                    style={{
                      position: 'absolute', width: i % 3 ? 6 : 8, height: i % 3 ? 10 : 8, borderRadius: i % 3 ? 2 : 4,
                      backgroundColor: [color, '#ffd36b', '#ffffff', glow][i % 4],
                      opacity: conf.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
                      transform: [
                        { translateX: conf.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * d] }) },
                        { translateY: conf.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, Math.sin(a) * d, Math.sin(a) * d + 70] }) },
                        { rotate: conf.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 420}deg`] }) },
                      ],
                    }}
                  />
                )
              })
            : null}

          {/* tier ribbon + card */}
          <Animated.View style={{ position: 'absolute', top: -46, alignSelf: 'center', opacity: flip, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 5, borderRadius: 14, backgroundColor: 'rgba(20,14,44,0.7)', borderWidth: 1, borderColor: `${color}aa` }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
            <Txt style={{ fontFamily: F.bodyBlack, fontSize: 12, color: glow, letterSpacing: 2 }}>{t(`outfit.rarity.${tier}`).toUpperCase()}</Txt>
          </Animated.View>
          <Animated.View style={{ opacity: flip, transform: [{ perspective: 800 }, { rotateY: flip.interpolate({ inputRange: [0, 1], outputRange: ['80deg', '0deg'] }) }, { scale: flip.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
            <View style={{ width: 196, height: 196, borderRadius: 36, padding: 2, boxShadow: `0 0 50px ${color}66` }}>
              <LinearGradient colors={[glow, color, `${color}55`]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0, borderRadius: 36 }} />
              <View style={{ flex: 1, borderRadius: 34, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                <LinearGradient colors={['#2a2152', '#171230']} style={{ position: 'absolute', inset: 0 }} />
                <View style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: `${glow}22` }} />
                <Animated.View style={{ transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [4, -6] }) }] }}>
                  {prize.type === 'outfit' && OUTFIT_THUMBS[prize.itemId] ? (
                    <Image source={OUTFIT_THUMBS[prize.itemId]} style={{ width: 160, height: 160 }} contentFit="contain" />
                  ) : prize.type === 'bites' ? (
                    <GameIcon name="bites" size={118} />
                  ) : (
                    <View style={{ width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center', borderWidth: 5, borderColor: '#d9ceff', backgroundColor: '#7c5cf0', boxShadow: '0 6px 20px rgba(124,92,240,0.6)' }}>
                      <Txt style={{ fontFamily: F.displayBold, fontSize: 54, color: '#fff' }}>K</Txt>
                    </View>
                  )}
                </Animated.View>
              </View>
            </View>
          </Animated.View>
          </View>
          <Animated.View style={{ alignItems: 'center', marginTop: 22, paddingHorizontal: 32, opacity: text, transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 26, color: '#fff' }} center>{title}</Txt>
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
