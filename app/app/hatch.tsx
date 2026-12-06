import { useScreenFocused } from '@/lib/use-screen-focused'
import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboView } from '@/components/kibo/kibo-view'
import { StepBar } from '@/components/onboarding'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { GameIcon } from '@/components/ui/game-icon'
import { Btn, Row, Screen, Txt } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { api, ApiError } from '@/lib/api'
import { notify } from '@/lib/notifications'
import { short } from '@/lib/format'

type Phase = 'egg' | 'name' | 'hatching' | 'done'
const NAMES = ['Mochi', 'Bao', 'Momo', 'Kiki', 'Tofu', 'Pudding']

export default function Hatch() {
  const screenFocused = useScreenFocused() // pause the 3D Kibo while another screen is on top
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { chain } = useSeekerWallet()
  const [phase, setPhase] = useState<Phase>('egg')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [asset, setAsset] = useState<string | null>(null)
  const finalName = name.trim() || t('hatch.placeholder')
  const wob = useRef(new Animated.Value(0)).current

  // The egg wobbles gently while waiting, and shakes hard while hatching.
  useEffect(() => {
    if (phase === 'done') return
    const fast = phase === 'hatching'
    const d = fast ? 90 : 520
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(wob, { toValue: 1, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(wob, { toValue: -1, duration: d * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(wob, { toValue: 0, duration: d, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.delay(fast ? 0 : 900),
    ]))
    loop.start()
    return () => loop.stop()
  }, [phase, wob])

  async function hatch() {
    setPhase('hatching')
    setError(null)
    try {
      const r = await api<{ asset?: string }>('/kibo/hatch', { body: { name: finalName.slice(0, 20) }, timeoutMs: 45000 })
      setAsset(r.asset ?? null)
      notify({ type: 'hatch', title: { k: 'notifs.hatched', p: { name: finalName.slice(0, 20) } }, body: { k: 'notifs.hatchedBody' } })
      await qc.invalidateQueries({ queryKey: ['me'] })
      setPhase('done')
    } catch (e) {
      setPhase('name')
      setError(e instanceof ApiError && e.code === 'AUTHORITY_NOT_READY' ? t('hatch.notReady') : t('hatch.failed'))
    }
  }

  const rotate = wob.interpolate({ inputRange: [-1, 1], outputRange: phase === 'hatching' ? ['-9deg', '9deg'] : ['-5deg', '5deg'] })
  const step = phase === 'egg' ? 3 : phase === 'done' ? 5 : 4

  return (
    <Screen backdrop="dusk" edges={['top', 'bottom']}>
      <StepBar current={step} />

      {/* stage */}
      <View style={{ flex: 1, marginHorizontal: -16, alignItems: 'center', justifyContent: 'center' }}>
        {phase === 'done' ? (
          <KiboView mood="celebrate" pedestal="gold" style={{ position: 'absolute', inset: 0 }} paused={!screenFocused} />
        ) : (
          <Pressable onPress={() => phase === 'egg' && setPhase('name')} accessibilityRole="button" accessibilityLabel={t('hatch.eggA11y')}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ position: 'absolute', bottom: -70, width: 200, height: 200, borderRadius: 100, transform: [{ scaleY: 0.18 }], backgroundColor: 'rgba(120,80,40,0.22)', boxShadow: '0 0 30px 18px rgba(233,164,50,0.25)' }} />
              <Animated.View style={{ transform: [{ rotate }, { translateY: phase === 'hatching' ? 0 : -4 }] }}>
                <GameIcon name={phase === 'egg' ? 'egg' : 'egg-crack'} size={phase === 'egg' ? 230 : 190} />
              </Animated.View>
            </View>
          </Pressable>
        )}
      </View>

      {phase === 'egg' && (
        <View style={{ gap: 10, paddingBottom: 6 }}>
          <Txt v="title" center>{t('hatch.ready')}</Txt>
          <Txt v="small" color={C.muted} center>{t('hatch.intro')}</Txt>
          <Btn size="lg" full tone="gold" img="egg-crack" label={t('hatch.hatchEgg')} onPress={() => setPhase('name')} />
          <Row gap={6} style={{ justifyContent: 'center' }}>
            <GameIcon name="coin" size={18} />
            <Txt v="tiny" color={C.muted}>{t('hatch.fee')}</Txt>
          </Row>
        </View>
      )}

      {(phase === 'name' || phase === 'hatching') && (
        <View style={{ gap: 10, paddingBottom: 6 }}>
          <Txt v="title" center>{phase === 'hatching' ? t('hatch.hatching') : t('hatch.naming')}</Txt>
          {phase === 'hatching' ? (
            <Txt v="small" color={C.muted} center>{t('hatch.minting')}</Txt>
          ) : (
            <>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t('hatch.placeholder')}
                maxLength={20}
                autoCorrect={false}
                style={{ fontFamily: F.display, fontSize: 24, textAlign: 'center', backgroundColor: C.surface, borderRadius: 20, paddingVertical: 12, color: C.ink, borderWidth: 2, borderColor: 'rgba(233,164,50,0.45)' }}
                placeholderTextColor={C.muted}
              />
              <Row gap={6} style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
                {NAMES.map((n) => (
                  <Pressable key={n} onPress={() => setName(n)}>
                    <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, backgroundColor: finalName === n ? C.violet2 : C.chip }}>
                      <Txt v="small" color={finalName === n ? '#fff' : C.ink}>{n}</Txt>
                    </View>
                  </Pressable>
                ))}
              </Row>
              <Txt v="tiny" color={C.muted} center>{t('hatch.renameLater')}</Txt>
            </>
          )}
          {error ? <Txt v="small" color={C.coral3} center>{error}</Txt> : null}
          <Btn size="lg" full tone="gold" img="egg-crack" label={t('hatch.hatchName', { name: finalName })} loading={phase === 'hatching'} onPress={hatch} />
          {error ? <Btn size="md" full tone="glass" label={t('common.continue')} onPress={() => router.replace('/(tabs)')} /> : null}
        </View>
      )}

      {phase === 'done' && (
        <View style={{ gap: 10, paddingBottom: 6 }}>
          <View style={{ borderRadius: 24, overflow: 'hidden' }}>
            <LinearGradient colors={['#7a64e0', '#3a2b94']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <GameIcon name="profile" size={46} />
              <View style={{ flex: 1 }}>
                <Txt v="tiny" color="rgba(255,255,255,0.7)" style={{ letterSpacing: 1.2 }}>{t('hatch.nftLevel')}</Txt>
                <Txt style={{ fontFamily: F.displayBold, fontSize: 22, color: '#fff' }}>{finalName}</Txt>
                {asset ? <Txt v="tiny" color="rgba(255,255,255,0.7)">{`${short(asset, 6)} · ${t('common.devnet')}`}</Txt> : null}
              </View>
              {asset ? <Btn size="sm" tone="glassDark" label={t('common.view')} onPress={() => WebBrowser.openBrowserAsync(AppConfig.explorerAccount(asset, chain))} /> : null}
            </LinearGradient>
          </View>
          <Txt v="title" center>{t('hatch.hatched', { name: finalName })}</Txt>
          <Btn size="lg" full img="home" label={t('hatch.go')} onPress={() => router.replace('/(tabs)')} />
        </View>
      )}
    </Screen>
  )
}
