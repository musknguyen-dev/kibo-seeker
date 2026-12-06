import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { router } from 'expo-router'
import { useEffect, useRef } from 'react'
import { Animated, Easing, Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { OUTFIT_THUMBS } from '@/assets/outfits'
import { PACK_ART } from '@/assets/gacha'
import { GameIcon } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Row, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { PACK_STYLE, PackId, TIER_COLOR, useGacha } from '@/lib/gacha'
import { useDark } from '@/lib/theme-mode'

const ORDER: PackId[] = ['pouch', 'chest', 'vault']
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

/**
 * Explore → Kibo Gacha: a banner with the legendary prizes floating, then the three packs side by side.
 * Pack art is a still render of the 3D packs, so Explore never runs a 3D view.
 */
export function GachaSection() {
  const { t } = useTranslation()
  const dark = useDark()
  const g = useGacha()
  // one slow, gentle loop: the featured prize floats and its halo breathes
  const float = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 2400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]))
    a.start()
    return () => a.stop()
  }, [float])
  const GOLD = '#e9c46a'

  return (
    <View style={{ gap: 10 }}>
      <Pressable onPress={() => router.push('/gacha')} accessibilityRole="button" accessibilityLabel={`${t('gacha.title')}. ${t('gacha.tagline')}`}>
        {({ pressed }) => (
          <View style={{ height: 156, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(233,196,106,0.35)', transform: [{ scale: pressed ? 0.985 : 1 }], boxShadow: '0 16px 32px -20px rgba(20,10,60,0.8)' }}>
            <LinearGradient colors={['#1c1738', '#272052']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', inset: 0 }} />
            {/* soft glow behind the featured prize */}
            <Animated.View
              style={{
                position: 'absolute', right: -10, top: 6, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(233,196,106,0.16)',
                transform: [{ scale: float.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.04] }) }],
              }}
            />
            <View style={{ position: 'absolute', right: 22, top: 30, width: 112, height: 112, borderRadius: 56, backgroundColor: 'rgba(233,196,106,0.12)' }} />
            <View style={{ position: 'absolute', left: 20, top: 20, bottom: 20, right: 150, justifyContent: 'space-between' }}>
              <View style={{ gap: 4 }}>
                <Txt style={{ fontFamily: F.bodyBlack, fontSize: 11, letterSpacing: 2.4, color: GOLD }}>GACHA</Txt>
                <Txt style={{ fontFamily: F.displayBold, fontSize: 24, color: '#ffffff' }}>{t('gacha.title')}</Txt>
                <Txt v="small" color="rgba(236,230,250,0.7)" numberOfLines={2}>{t('gacha.tagline')}</Txt>
              </View>
              <Row gap={6} style={{ alignItems: 'center' }}>
                <Txt style={{ fontFamily: F.bodyBlack, fontSize: 13, color: GOLD }}>{t('gacha.cta')}</Txt>
                <Icon name="chev" size={14} color={GOLD} stroke={2.6} />
              </Row>
            </View>
            {/* the featured legendary prize */}
            <Animated.View style={{ position: 'absolute', right: 18, top: 14, alignItems: 'center', transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [2, -4] }) }] }}>
              <Image source={OUTFIT_THUMBS['galaxy-crown']} style={{ width: 118, height: 118 }} contentFit="contain" />
            </Animated.View>
            <View style={{ position: 'absolute', right: 30, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, backgroundColor: 'rgba(233,196,106,0.14)', borderWidth: 1, borderColor: 'rgba(233,196,106,0.4)' }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: TIER_COLOR.legendary }} />
              <Txt style={{ fontFamily: F.bodyBlack, fontSize: 10, color: GOLD }}>{t('outfit.rarity.legendary')}</Txt>
            </View>
          </View>
        )}
      </Pressable>

      <Row gap={10}>
        {ORDER.map((id) => {
          const p = g.data?.packs.find((x) => x.id === id)
          const st = PACK_STYLE[id]
          const price = p ?? FALLBACK[id]
          return (
            <Pressable key={id} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/gacha', params: { pack: id } })} accessibilityRole="button" accessibilityLabel={`${t(`gacha.pack.${id}`)}, ${price.price} ${price.currency}`}>
              {({ pressed }) => (
                <View style={{ borderRadius: 20, padding: 10, alignItems: 'center', gap: 3, backgroundColor: dark ? C.surface : 'rgba(255,255,255,0.82)', borderWidth: 1, borderColor: C.line, transform: [{ scale: pressed ? 0.97 : 1 }] }}>
                  <View style={{ width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ position: 'absolute', width: '78%', height: '78%', borderRadius: 999, backgroundColor: `${st.accent}${dark ? '2e' : '1f'}` }} />
                    <Image source={PACK_ART[id]} style={{ width: '92%', height: '92%' }} contentFit="contain" />
                  </View>
                  <Txt v="tiny" numberOfLines={1} style={{ fontFamily: F.bodyBlack }}>{t(`gacha.pack.${id}`)}</Txt>
                  <PackPrice currency={price.currency} price={price.price} />
                  {p ? <Txt style={{ fontSize: 10, fontFamily: F.bodyBlack, color: C.muted }}>{t('gacha.legendaryOdds', { pct: (p.odds.legendary * 100).toFixed(p.odds.legendary < 0.01 ? 1 : 0) })}</Txt> : null}
                </View>
              )}
            </Pressable>
          )
        })}
      </Row>
    </View>
  )
}
