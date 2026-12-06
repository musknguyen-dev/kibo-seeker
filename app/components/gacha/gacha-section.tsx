import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg'
import { PACK_ART, PACK_HERO } from '@/assets/gacha'
import { GameIcon } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Row, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { PackId, useGacha } from '@/lib/gacha'
import { useDark } from '@/lib/theme-mode'

const ORDER: PackId[] = ['pouch', 'chest', 'vault']
// the foil colour of each pack (matches design/bake/foil-labels.py)
const FOIL_TINT: Record<PackId, string> = { pouch: '#f2a93b', chest: '#2f9be8', vault: '#f0567c' }
const FALLBACK: Record<PackId, { currency: 'bites' | 'kibo' | 'sol'; price: number }> = { pouch: { currency: 'bites', price: 300 }, chest: { currency: 'kibo', price: 25 }, vault: { currency: 'sol', price: 0.05 } }

/** Price chip used on pack cards and the open button. */
export function PackPrice({ currency, price, light }: { currency: 'bites' | 'kibo' | 'sol'; price: number; light?: boolean }) {
  const color = light ? '#fff' : C.ink
  return (
    <Row gap={4} style={{ alignItems: 'center' }}>
      {currency === 'bites' ? (
        <GameIcon name="bites" size={18} />
      ) : (
        <View style={{ width: 17, height: 17, borderRadius: 9, backgroundColor: currency === 'kibo' ? '#7c5cf0' : '#14f195', alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ color: currency === 'kibo' ? '#fff' : '#0b1b14', fontFamily: F.bodyBlack, fontSize: 9, lineHeight: 11 }}>{currency === 'kibo' ? 'K' : '◎'}</Txt>
        </View>
      )}
      <Txt style={{ fontFamily: F.bodyBlack, fontSize: 13, color }}>{`${price.toLocaleString('en-US')} ${currency === 'bites' ? '' : currency.toUpperCase()}`.trim()}</Txt>
    </Row>
  )
}

// Banner palette: a bright sunrise (gold → peach → coral), white type, a white pill CTA.
const SUN = ['#ffd45e', '#ff9f5a', '#ff6b8b'] as const
const CORAL = '#f0476f'
const SPARKS = [
  { left: '52%', top: 16, size: 14, delay: 0 },
  { left: '90%', top: 22, size: 10, delay: 700 },
  { left: '60%', top: 118, size: 9, delay: 1300 },
  { left: '94%', top: 112, size: 12, delay: 400 },
] as const

/** A four-point sparkle that twinkles on its own clock. */
function Sparkle({ size, delay, style, active }: { size: number; delay: number; style: object; active: boolean }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!active) return
    const a = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(600),
    ]))
    a.start()
    return () => a.stop()
  }, [v, delay, active])
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] }) }] }, style]}>
      <Txt style={{ fontSize: size, lineHeight: size + 2, color: '#fff' }}>✦</Txt>
    </Animated.View>
  )
}

/**
 * Explore → Kibo Gacha: a bright banner with the three foil blind packs fanned out, then the packs side by side.
 * All art is pre-rendered (stills of the 3D packs), so Explore never runs a 3D view.
 */
export function GachaSection() {
  const { t } = useTranslation()
  const dark = useDark()
  const g = useGacha()
  // the banner's loops run only for a few seconds after Explore comes on screen (tabs stay mounted in the background)
  const [active, setActive] = useState(true)
  useFocusEffect(useCallback(() => {
    setActive(true)
    const t = setTimeout(() => setActive(false), 10000) // then hold still: no endless redraws while you read
    return () => { clearTimeout(t); setActive(false) }
  }, []))
  // one slow, gentle loop: the bag floats and sways, the prizes bob the other way, the glow breathes
  const float = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!active) return
    const a = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]))
    a.start()
    return () => a.stop()
  }, [float, active])
  const bob = (a: number, b: number) => float.interpolate({ inputRange: [0, 1], outputRange: [a, b] })

  return (
    <View style={{ gap: 10 }}>
      <Pressable onPress={() => router.push('/gacha')} accessibilityRole="button" accessibilityLabel={`${t('gacha.title')}. ${t('gacha.tagline')}`}>
        {({ pressed }) => (
          <View style={{ height: 164, borderRadius: 26, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.65)', transform: [{ scale: pressed ? 0.985 : 1 }], boxShadow: '0 18px 30px -18px rgba(240,71,111,0.75)' }}>
            <LinearGradient colors={SUN} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
            {/* glossy sheen across the top */}
            <LinearGradient colors={['rgba(255,255,255,0.42)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 0.6 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 100 }} />
            {SPARKS.map((p, i) => <Sparkle key={i} active={active} size={p.size} delay={p.delay} style={{ left: p.left, top: p.top }} />)}

            <View style={{ position: 'absolute', left: 18, top: 18, bottom: 18, right: 150, justifyContent: 'space-between' }}>
              <View style={{ gap: 5, alignItems: 'flex-start' }}>
                <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.3)' }}>
                  <Txt style={{ fontFamily: F.bodyBlack, fontSize: 10, letterSpacing: 2, color: '#fff' }}>GACHA</Txt>
                </View>
                <Txt style={{ fontFamily: F.displayBold, fontSize: 25, color: '#fff', textShadowColor: 'rgba(176,52,40,0.35)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 6 }}>{t('gacha.title')}</Txt>
                <Txt v="small" color="rgba(255,255,255,0.96)" numberOfLines={2} style={{ fontFamily: F.bodyHeavy, textShadowColor: 'rgba(176,52,40,0.25)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}>{t('gacha.tagline')}</Txt>
              </View>
              <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 14, paddingRight: 10, paddingVertical: 7, borderRadius: 999, backgroundColor: '#fff', boxShadow: '0 6px 14px -6px rgba(176,52,40,0.55)' }}>
                <Txt style={{ fontFamily: F.bodyBlack, fontSize: 13, color: CORAL }}>{t('gacha.cta')}</Txt>
                <Icon name="chev" size={14} color={CORAL} stroke={2.8} />
              </View>
            </View>

            {/* three foil blind packs fanned out, gently floating */}
            <Animated.View style={{ position: 'absolute', right: 2, top: 4, transform: [{ translateY: bob(3, -5) }, { rotate: bob(-2, 2).interpolate({ inputRange: [-2, 2], outputRange: ['-2deg', '2deg'] }) }] }}>
              <Image source={PACK_HERO} style={{ width: 156, height: 156 }} contentFit="contain" cachePolicy="memory" />
            </Animated.View>
          </View>
        )}
      </Pressable>

      <Row gap={10}>
        {ORDER.map((id) => {
          const p = g.data?.packs.find((x) => x.id === id)
          const tint = FOIL_TINT[id]
          const price = p ?? FALLBACK[id]
          return (
            <Pressable key={id} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/gacha', params: { pack: id } })} accessibilityRole="button" accessibilityLabel={`${t(`gacha.pack.${id}`)}, ${price.price} ${price.currency}`}>
              {({ pressed }) => (
                <View style={{ borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.9)', backgroundColor: dark ? C.surface : '#ffffff', transform: [{ scale: pressed ? 0.97 : 1 }], boxShadow: dark ? '0 10px 22px -16px rgba(0,0,0,0.9)' : `0 12px 22px -16px ${tint}aa` }}>
                  {/* a faint wash of the pack's colour from the top, fading out */}
                  <LinearGradient colors={[`${tint}${dark ? '33' : '2b'}`, `${tint}00`]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 0.75 }} style={{ position: 'absolute', inset: 0 }} />
                  <LinearGradient colors={['rgba(255,255,255,0)', `${tint}aa`, 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ position: 'absolute', left: 18, right: 18, top: 0, height: 1.5 }} />
                  <View style={{ width: '100%', aspectRatio: 0.92, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6 }}>
                    {/* soft contact shadow under the pack */}
                    <Svg width="64%" height={16} style={{ position: 'absolute', bottom: 2 }} viewBox="0 0 100 16" preserveAspectRatio="none">
                      <Defs>
                        <RadialGradient id={`sh-${id}`} cx="50%" cy="50%" rx="50%" ry="50%">
                          <Stop offset="0" stopColor={dark ? '#000000' : tint} stopOpacity={dark ? 0.55 : 0.35} />
                          <Stop offset="1" stopColor={dark ? '#000000' : tint} stopOpacity={0} />
                        </RadialGradient>
                      </Defs>
                      <Path d="M0 8 A50 8 0 1 0 100 8 A50 8 0 1 0 0 8 Z" fill={`url(#sh-${id})`} />
                    </Svg>
                    <Image source={PACK_ART[id]} style={{ width: '100%', height: '100%' }} contentFit="contain" cachePolicy="memory" />
                  </View>
                  <View style={{ alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 12 }}>
                    <Txt numberOfLines={1} style={{ fontFamily: F.bodyBlack, fontSize: 12.5, color: C.ink }}>{t(`gacha.pack.${id}`)}</Txt>
                    <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: dark ? 'rgba(255,255,255,0.07)' : `${tint}1c`, borderWidth: 1, borderColor: dark ? 'rgba(255,255,255,0.1)' : `${tint}40` }}>
                      <PackPrice currency={price.currency} price={price.price} />
                    </View>
                    {p ? (
                      <Row gap={4} style={{ alignItems: 'center' }}>
                        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#f0a81e' }} />
                        <Txt style={{ fontSize: 10, fontFamily: F.bodyHeavy, color: C.muted }}>{t('gacha.legendaryOdds', { pct: (p.odds.legendary * 100).toFixed(p.odds.legendary < 0.01 ? 1 : 0) })}</Txt>
                      </Row>
                    ) : null}
                  </View>
                </View>
              )}
            </Pressable>
          )
        })}
      </Row>
    </View>
  )
}
