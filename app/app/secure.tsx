import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { StepBar } from '@/components/onboarding'
import { PinDots, PinPad, useCountdown } from '@/components/pin-pad'
import { GameIcon } from '@/components/ui/game-icon'
import { Btn, Header, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { dialog } from '@/lib/dialog'
import { goBack } from '@/lib/nav'
import { bioLabel, useSecurity, weakPin } from '@/lib/security'

type Phase = 'old' | 'create' | 'confirm' | 'bio'

/**
 * Create (onboarding) or change (Profile) the 6-digit passcode, then offer biometric unlock.
 *   /secure?next=hatch|tabs   → onboarding step "Secure"
 *   /secure?mode=change       → verify the current passcode first
 */
export default function Secure() {
  const { next = 'tabs', mode } = useLocalSearchParams<{ next?: string; mode?: string }>()
  const { t } = useTranslation()
  const change = mode === 'change'
  const { hasPin, bioKind, bioEnabled, setPin, verify, setBio, fails } = useSecurity()
  const [phase, setPhase] = useState<Phase>(change && hasPin ? 'old' : 'create')
  const [pin, setPinText] = useState('')
  const [first, setFirst] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useCountdown(fails.until)

  // Someone opening onboarding with a passcode already set goes straight on.
  useEffect(() => {
    if (!change && hasPin && phase === 'create' && !first) finish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function finish() {
    if (change) return goBack()
    router.replace(next === 'hatch' ? '/hatch' : '/(tabs)')
  }

  async function onComplete(v: string) {
    setError(null)
    if (phase === 'old') {
      setBusy(true)
      const r = await verify(v)
      setBusy(false)
      setPinText('')
      if (!r.ok) return setError(r.lockedUntil > Date.now() ? t('pin.tooMany') : t('secure.wrongLeft', { left: r.left }))
      return setPhase('create')
    }
    if (phase === 'create') {
      setPinText('')
      if (weakPin(v)) return setError(t('secure.weak'))
      setFirst(v)
      return setPhase('confirm')
    }
    if (phase === 'confirm') {
      setPinText('')
      if (v !== first) {
        setFirst('')
        setPhase('create')
        return setError(t('secure.mismatch'))
      }
      setBusy(true)
      await setPin(v)
      setBusy(false)
      if (bioKind && !bioEnabled && !change) return setPhase('bio')
      if (change) await dialog.alert(t('secure.changedTitle'), t('secure.changedBody'), 'lock')
      finish()
    }
  }

  async function turnOnBio() {
    setBusy(true)
    const ok = await setBio(true)
    setBusy(false)
    if (!ok) await dialog.alert(t('secure.bioFailTitle'), t('secure.bioFailBody'), 'finger')
    finish()
  }

  const title = phase === 'old' ? t('secure.titleOld') : phase === 'create' ? (change ? t('secure.titleNew') : t('secure.titleCreate')) : phase === 'confirm' ? t('secure.titleConfirm') : t('secure.titleBio', { bio: bioLabel(bioKind) })
  const sub = phase === 'old' ? t('secure.subOld') : phase === 'create' ? t('secure.subCreate') : phase === 'confirm' ? t('secure.subConfirm') : t('secure.subBio')

  return (
    <Screen backdrop="deep" edges={['top', 'bottom']}>
      {change ? <Header title={t('secure.header')} onBack={goBack} dark /> : <StepBar current={2} dark />}

      {phase === 'bio' ? (
        <>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
            <View style={{ width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(203,188,255,0.4)' }}>
              <GameIcon name={bioKind === 'face' ? 'eye' : 'finger'} size={104} />
            </View>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 26, color: '#fff' }} center>{title}</Txt>
            <Txt v="small" color={C.nightMuted} center style={{ maxWidth: 300 }}>{sub}</Txt>
            <Row gap={8} style={{ padding: 10, borderRadius: 14, backgroundColor: 'rgba(35,156,118,0.14)', marginTop: 6 }}>
              <GameIcon name="shield" size={24} />
              <Txt v="small" color="#8fe0bf" style={{ flex: 1 }}>{t('secure.bioPrivate')}</Txt>
            </Row>
          </View>
          <View style={{ gap: 10, paddingBottom: 6 }}>
            <Btn size="lg" full img={bioKind === 'face' ? 'eye' : 'finger'} label={t('secure.turnOn', { bio: bioLabel(bioKind) })} loading={busy} onPress={turnOnBio} />
            <Btn size="lg" full tone="glassDark" label={t('secure.notNow')} onPress={finish} />
          </View>
        </>
      ) : (
        <>
          <View style={{ alignItems: 'center', marginTop: change ? 10 : 26, gap: 8 }}>
            <GameIcon name="lock" size={72} />
            <Txt style={{ fontFamily: F.displayBold, fontSize: 24, color: '#fff' }} center>{title}</Txt>
            <Txt v="small" color={C.nightMuted} center style={{ maxWidth: 300 }}>{sub}</Txt>
          </View>
          <View style={{ marginTop: 24, gap: 12 }}>
            <PinDots value={pin} error={!!error && !pin} dark />
            <Txt v="small" color={C.coral1} center style={{ minHeight: 20 }}>{lock.left > 0 ? t('pin.tryIn', { time: lock.label }) : error ?? ''}</Txt>
          </View>
          <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: 10 }}>
            <PinPad dark value={pin} onChange={(v) => { setPinText(v); setError(null) }} onComplete={onComplete} disabled={busy || (phase === 'old' && lock.left > 0)} />
          </View>
          {phase === 'confirm' ? <Btn tone="glassDark" label={t('secure.startOver')} onPress={() => { setFirst(''); setPinText(''); setPhase('create') }} /> : null}
        </>
      )}
    </Screen>
  )
}
