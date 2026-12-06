import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Animated, Easing, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { StepBar } from '@/components/onboarding'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { GameIcon } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Btn, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { api, ApiError } from '@/lib/api'
import { signInWithKibo } from '@/lib/auth'
import { short } from '@/lib/format'
import { Me } from '@/lib/hooks'
import { useSecurity } from '@/lib/security'

type Step = 'signing' | 'account' | 'error'

// Runs Sign In With Solana once the wallet is connected, then routes to Hatch or Home.
export default function Connecting() {
  const { t } = useTranslation()
  const wallet = useSeekerWallet()
  const [step, setStep] = useState<Step>('signing')
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)
  const pulse = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [pulse])

  async function run() {
    if (!wallet.account) return router.replace('/welcome')
    setStep('signing')
    setError(null)
    try {
      await signInWithKibo(wallet, wallet.account.address)
      setStep('account')
      const me = await api<Me>('/me').catch(() => null)
      const next = me && !me.pet?.hatched ? 'hatch' : 'tabs'
      // New here (or no passcode yet): create one before going on, like every wallet does.
      if (!useSecurity.getState().hasPin) router.replace({ pathname: '/secure', params: { next } })
      else router.replace(next === 'hatch' ? '/hatch' : '/(tabs)')
    } catch (e) {
      setStep('error')
      if (e instanceof ApiError && e.status === 0) setError(t('connecting.serverDown'))
      else {
        const msg = e instanceof Error ? e.message : ''
        setError(/declin|reject|cancel/i.test(msg) ? t('connecting.declined') : msg || t('connecting.failed'))
      }
    }
  }

  // Start once the wallet account is visible; give the connection state a moment to propagate before giving up.
  useEffect(() => {
    if (started.current) return
    if (wallet.account) {
      started.current = true
      run()
      return
    }
    const timer = setTimeout(() => {
      if (!started.current) router.replace('/welcome')
    }, 5000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet.account])

  const rows: { label: string; sub?: string; s: 'done' | 'now' | 'todo' | 'fail' }[] = [
    { label: t('connecting.walletConnected'), sub: wallet.account ? short(wallet.account.address, 6) : undefined, s: 'done' },
    { label: t('connecting.signInRow'), sub: t('connecting.signInSub'), s: step === 'signing' ? 'now' : step === 'error' ? 'fail' : 'done' },
    { label: t('connecting.accountRow'), s: step === 'account' ? 'now' : 'todo' },
  ]
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] })
  const glow = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.75] })

  return (
    <Screen backdrop="deep" edges={['top', 'bottom']}>
      <StepBar current={1} dark />

      <View style={{ alignItems: 'center', marginTop: 18, gap: 6 }}>
        <View style={{ width: 170, height: 170, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={{ position: 'absolute', width: 170, height: 170, borderRadius: 85, backgroundColor: step === 'error' ? 'rgba(217,95,80,0.35)' : 'rgba(141,122,232,0.45)', opacity: glow, transform: [{ scale }] }} />
          <View style={{ width: 132, height: 132, borderRadius: 66, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 2, borderColor: 'rgba(203,188,255,0.45)', alignItems: 'center', justifyContent: 'center' }}>
            <GameIcon name={step === 'error' ? 'shield' : 'signature'} size={92} />
          </View>
        </View>
        <Txt style={{ fontFamily: F.displayBold, fontSize: 26, color: '#fff' }} center>{step === 'error' ? t('connecting.titleError') : step === 'account' ? t('connecting.titleIn') : t('connecting.titleSign')}</Txt>
        <Txt v="small" color={C.nightMuted} center style={{ maxWidth: 300 }}>
          {step === 'error' ? t('connecting.bodyError') : t('connecting.bodySign')}
        </Txt>
      </View>

      {/* progress */}
      <View style={{ marginTop: 18, padding: 6, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
        {rows.map((r, i) => (
          <Row key={r.label} gap={12} style={{ paddingVertical: 10, paddingHorizontal: 8, borderTopWidth: i ? 1 : 0, borderTopColor: 'rgba(255,255,255,0.07)' }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: r.s === 'done' ? C.mint2 : r.s === 'fail' ? C.coral2 : 'rgba(255,255,255,0.1)' }}>
              {r.s === 'done' ? <Icon name="check" size={15} color="#fff" stroke={3} /> : r.s === 'fail' ? <Icon name="close" size={14} color="#fff" stroke={3} /> : r.s === 'now' ? <ActivityIndicator size="small" color="#cbbcff" /> : <Txt v="tiny" color={C.nightMuted}>{i + 1}</Txt>}
            </View>
            <View style={{ flex: 1 }}>
              <Txt color={r.s === 'todo' ? C.nightMuted : '#fff'}>{r.label}</Txt>
              {r.sub ? <Txt v="tiny" color={C.nightMuted}>{r.sub}</Txt> : null}
            </View>
          </Row>
        ))}
      </View>

      {/* permissions */}
      <Row gap={8} style={{ marginTop: 10 }}>
        <View style={{ flex: 1, padding: 12, borderRadius: 20, backgroundColor: 'rgba(35,156,118,0.14)', gap: 4 }}>
          <Row gap={6}><GameIcon name="eye" size={24} /><Txt v="tiny" color="#8fe0bf">{t('connecting.can')}</Txt></Row>
          <Txt v="small" color="#e9e3fa">{t('connecting.canBody')}</Txt>
        </View>
        <View style={{ flex: 1, padding: 12, borderRadius: 20, backgroundColor: 'rgba(217,95,80,0.14)', gap: 4 }}>
          <Row gap={6}><GameIcon name="lock" size={24} /><Txt v="tiny" color={C.coral1}>{t('connecting.cant')}</Txt></Row>
          <Txt v="small" color="#e9e3fa">{t('connecting.cantBody')}</Txt>
        </View>
      </Row>

      {error ? <Txt v="small" color={C.coral1} center style={{ marginTop: 12 }}>{error}</Txt> : null}
      <View style={{ flex: 1 }} />
      <View style={{ gap: 10, paddingBottom: 6 }}>
        {step === 'error' && <Btn size="lg" full img="signature" label={t('common.retry')} onPress={run} />}
        {step === 'error' && error === t('connecting.serverDown') && <Btn size="lg" full tone="glassDark" label={t('common.continue')} onPress={() => router.replace('/(tabs)')} />}
        <Btn size="lg" full tone="glassDark" label={t('common.cancel')} onPress={async () => { await wallet.disconnect().catch(() => {}); router.replace('/welcome') }} />
      </View>
    </Screen>
  )
}
