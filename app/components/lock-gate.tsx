import { Image } from 'expo-image'
import { router } from 'expo-router'
import { PropsWithChildren, useCallback, useEffect, useRef, useState } from 'react'
import { AppState, Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { FACES } from '@/components/kibo/faces'
import { PinDots, PinPad, useCountdown } from '@/components/pin-pad'
import { GameIcon } from '@/components/ui/game-icon'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { dialog } from '@/lib/dialog'
import { usePrefs } from '@/lib/prefs'
import { bioLabel, useSecurity } from '@/lib/security'
import { useSession } from '@/lib/session'
import { useAppLock } from '@/lib/app-lock'

/**
 * App lock. Once a passcode exists the app opens locked, and locks again after being in the background
 * longer than the auto-lock time. Biometrics (if on) are offered first; the passcode always works.
 *
 * The app stays mounted underneath and the lock screen covers it: unlocking returns you to exactly the screen
 * you left (navigation, half-filled forms and all). Unmounting the app instead would restart navigation from the
 * entry route on every unlock. While locked, the content is hidden from screen readers and touches.
 */
export function LockGate({ children }: PropsWithChildren) {
  const hasPin = useSecurity((s) => s.hasPin)
  const autoLockMin = usePrefs((s) => s.autoLockMin)
  // Locked on a cold start only if a passcode already existed; someone who just created one isn't asked again.
  const [locked, setLocked] = useState(() => useSecurity.getState().hasPin)
  const bgAt = useRef<number | null>(null)
  const show = hasPin && locked
  useEffect(() => { useAppLock.setState({ locked: show }) }, [show])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') bgAt.current = Date.now()
      if (s === 'active' && bgAt.current && Date.now() - bgAt.current >= autoLockMin * 60_000) setLocked(true)
      if (s === 'active') bgAt.current = null
    })
    return () => sub.remove()
  }, [autoLockMin])

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} importantForAccessibility={show ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={show} pointerEvents={show ? 'none' : 'auto'}>
        {children}
      </View>
      {show ? (
        <View style={StyleSheet.absoluteFill}>
          <LockScreen onUnlock={() => setLocked(false)} />
        </View>
      ) : null}
    </View>
  )
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { t } = useTranslation()
  const { bioEnabled, bioKind, verify, bioPrompt, fails, resetAll } = useSecurity()
  const wallet = useSeekerWallet()
  // Biometrics on → unlock with biometrics only; the keypad appears only if the user asks for it,
  // or biometrics are locked out / gone.
  const [mode, setMode] = useState<'bio' | 'pin'>(bioEnabled ? 'bio' : 'pin')
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useCountdown(fails.until)
  const prompting = useRef(false)

  const bio = useCallback(async () => {
    if (prompting.current) return
    prompting.current = true
    const r = await bioPrompt(t('lock.unlockPrompt'))
    prompting.current = false
    if (r === 'ok') return onUnlock()
    if (r === 'passcode') setMode('pin')
    // 'retry': stay on the biometric screen with the button to try again
  }, [bioPrompt, onUnlock, t])

  useEffect(() => {
    if (mode === 'bio') bio()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function check(v: string) {
    setBusy(true)
    const r = await verify(v)
    setBusy(false)
    if (r.ok) return onUnlock()
    setPin('')
    setError(r.lockedUntil > Date.now() ? t('pin.tooMany') : t('pin.triesLeft', { count: r.left }))
  }

  async function forgot() {
    const ok = await dialog.confirm({
      title: t('lock.forgotTitle'),
      message: t('lock.forgotBody'),
      icon: 'key',
      confirmLabel: t('lock.forgotConfirm'),
      danger: true,
    })
    if (!ok) return
    await resetAll()
    await useSession.getState().clear()
    await wallet.disconnect().catch(() => {})
    onUnlock()
    router.replace('/welcome')
  }

  const wait = lock.left > 0
  const face = (
    <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: '#e6d6bd', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: 'rgba(255,255,255,0.18)' }}>
      <Image source={FACES[wait ? 'face-sad' : 'face-sleepy']} style={{ width: 80, height: 62, borderRadius: 40 }} />
    </View>
  )

  if (mode === 'bio') {
    return (
      <Screen backdrop="deep" edges={['top', 'bottom']}>
        <View style={{ alignItems: 'center', marginTop: 34, gap: 10 }}>
          {face}
          <Txt style={{ fontFamily: F.displayBold, fontSize: 24, color: '#fff' }}>{t('lock.welcomeBack')}</Txt>
          <Txt v="small" color={C.nightMuted}>{t('lock.unlockWith', { bio: bioLabel(bioKind).toLowerCase() })}</Txt>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Pressable onPress={bio} accessibilityRole="button" accessibilityLabel={t('lock.unlockWith', { bio: bioLabel(bioKind) })}>
            <View style={{ width: 150, height: 150, borderRadius: 75, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 2, borderColor: 'rgba(203,188,255,0.45)' }}>
              <GameIcon name={bioKind === 'face' ? 'eye' : 'finger'} size={100} />
            </View>
          </Pressable>
          <Txt v="small" color={C.nightMuted} style={{ marginTop: 14 }}>{t('lock.tapRetry')}</Txt>
        </View>
        <View style={{ gap: 14, paddingBottom: 10 }}>
          <Pressable onPress={() => setMode('pin')} hitSlop={10} style={{ alignSelf: 'center' }} accessibilityRole="button">
            <Txt color="#fff">{t('pin.usePasscode')}</Txt>
          </Pressable>
        </View>
      </Screen>
    )
  }

  return (
    <Screen backdrop="deep" edges={['top', 'bottom']}>
      <View style={{ alignItems: 'center', marginTop: 34, gap: 10 }}>
        {face}
        <Txt style={{ fontFamily: F.displayBold, fontSize: 24, color: '#fff' }}>{t('lock.welcomeBack')}</Txt>
        <Txt v="small" color={error || wait ? C.coral1 : C.nightMuted}>{wait ? t('pin.tryIn', { time: lock.label }) : error ?? t('lock.enter')}</Txt>
      </View>
      <View style={{ marginVertical: 26 }}>
        <PinDots value={pin} error={!!error && !pin} dark />
      </View>
      <View style={{ flex: 1, justifyContent: 'flex-end', gap: 18, paddingBottom: 10 }}>
        <PinPad
          dark
          value={pin}
          onChange={(v) => { setPin(v); setError(null) }}
          onComplete={check}
          onBio={bioEnabled ? bio : undefined}
          bioIcon={bioKind === 'face' ? 'eye' : 'finger'}
          disabled={busy || wait}
        />
        <Pressable onPress={forgot} hitSlop={10} style={{ alignSelf: 'center' }}>
          <Txt v="small" color={C.nightMuted}>{t('lock.forgot')}</Txt>
        </Pressable>
      </View>
    </Screen>
  )
}
