import { useEffect, useRef, useState } from 'react'
import { Modal, Pressable, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { PinDots, PinPad, useCountdown } from '@/components/pin-pad'
import { GameIcon } from '@/components/ui/game-icon'
import { Btn, Row, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { ConfirmOpts, useDialog } from '@/lib/dialog'
import { usePrefs } from '@/lib/prefs'
import { bioLabel, useSecurity } from '@/lib/security'

/** Renders the front of the dialog queue: confirm/alert cards and the passcode sheet for approvals. */
export function DialogHost() {
  const front = useDialog((s) => s.queue[0])
  const shift = useDialog((s) => s.shift)
  if (!front) return null
  const done = (v: boolean) => {
    shift()
    front.resolve(v)
  }
  return front.kind === 'confirm' ? <ConfirmCard opts={front.opts} done={done} /> : <AuthSheet reason={front.reason} done={done} />
}

function ConfirmCard({ opts, done }: { opts: ConfirmOpts; done: (v: boolean) => void }) {
  const { t } = useTranslation()
  const single = opts.cancelLabel === null
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => done(false)}>
      <View style={{ flex: 1, backgroundColor: C.scrim, alignItems: 'center', justifyContent: 'center', padding: 22 }}>
        <View style={{ width: '100%', maxWidth: 380, borderRadius: 30, backgroundColor: C.sheet, padding: 20, gap: 12, boxShadow: '0 24px 60px -20px rgba(20,10,60,0.6)' }}>
          {opts.icon ? <View style={{ alignSelf: 'center', marginTop: -54, width: 84, height: 84, borderRadius: 42, backgroundColor: C.sheet, alignItems: 'center', justifyContent: 'center' }}><GameIcon name={opts.icon} size={64} /></View> : null}
          <Txt style={{ fontFamily: F.displayBold, fontSize: 21, color: C.ink }} center>{opts.title}</Txt>
          {opts.message ? <Txt v="small" color={C.muted} center>{opts.message}</Txt> : null}
          {opts.rows?.length ? (
            <View style={{ backgroundColor: C.surface, borderRadius: 18, padding: 12, gap: 8 }}>
              {opts.rows.map((r) => (
                <Row key={r.label} style={{ justifyContent: 'space-between' }} gap={12}>
                  <Txt v="small" color={C.muted}>{r.label}</Txt>
                  <Txt v="small" color={r.tone === 'good' ? C.mint3 : r.tone === 'warn' ? C.gold3 : r.tone === 'bad' ? C.coral3 : r.tone === 'muted' ? C.muted : C.ink} style={{ flexShrink: 1, textAlign: 'right' }} numberOfLines={2}>{r.value}</Txt>
                </Row>
              ))}
            </View>
          ) : null}
          {opts.warning ? (
            <View style={{ padding: 10, borderRadius: 14, backgroundColor: 'rgba(233,164,50,0.16)' }}>
              <Txt v="small" color={C.gold3}>{opts.warning}</Txt>
            </View>
          ) : null}
          <Row gap={10} style={{ marginTop: 4 }}>
            {!single ? <Btn style={{ flex: 1 }} full tone="glass" label={opts.cancelLabel ?? t('common.cancel')} onPress={() => done(false)} /> : null}
            <Btn style={{ flex: 1 }} full tone={opts.danger ? 'coral' : opts.tone ?? 'violet'} label={opts.confirmLabel ?? t('common.confirm')} onPress={() => done(true)} />
          </Row>
        </View>
      </View>
    </Modal>
  )
}

/**
 * Approval before signing. Skipped when "Ask before every transaction" is off or no passcode exists.
 * Biometrics on → approve with biometrics only (no passcode). The keypad shows only when the user taps
 * "Use passcode", or biometrics are locked out / gone.
 */
function AuthSheet({ reason, done }: { reason: string; done: (v: boolean) => void }) {
  const { t } = useTranslation()
  const confirmEvery = usePrefs((s) => s.confirmEvery)
  const { hasPin, bioEnabled, bioKind, verify, bioPrompt, fails } = useSecurity()
  const [mode, setMode] = useState<'bio' | 'pin'>(bioEnabled ? 'bio' : 'pin')
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const prompting = useRef(false)
  const lock = useCountdown(fails.until)
  const skip = !confirmEvery || !hasPin

  async function bio() {
    if (prompting.current) return
    prompting.current = true
    const r = await bioPrompt(reason)
    prompting.current = false
    if (r === 'ok') return done(true)
    if (r === 'passcode') setMode('pin')
  }

  useEffect(() => {
    if (skip) return done(true)
    if (mode === 'bio') bio()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (skip) return null

  async function check(v: string) {
    setBusy(true)
    const r = await verify(v)
    setBusy(false)
    if (r.ok) return done(true)
    setPin('')
    setError(r.lockedUntil > Date.now() ? t('pin.tooManyWait') : t('pin.triesLeft', { count: r.left }))
  }

  const header = (
    <Row gap={10} style={{ justifyContent: 'center' }}>
      <GameIcon name="shield" size={36} />
      <View style={{ flexShrink: 1 }}>
        <Txt style={{ fontFamily: F.displayBold, fontSize: 19, color: C.ink }}>{t('dialog.confirmIt')}</Txt>
        <Txt v="small" color={C.muted} numberOfLines={1}>{reason}</Txt>
      </View>
    </Row>
  )

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => done(false)}>
      <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={() => done(false)} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 18, gap: 14 }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
          {header}
          {mode === 'bio' ? (
            <>
              <Pressable onPress={bio} accessibilityRole="button" accessibilityLabel={t('dialog.confirmWith', { bio: bioLabel(bioKind) })} style={{ alignSelf: 'center', marginVertical: 8 }}>
                <View style={{ width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surface, borderWidth: 2, borderColor: 'rgba(141,122,232,0.35)' }}>
                  <GameIcon name={bioKind === 'face' ? 'eye' : 'finger'} size={80} />
                </View>
              </Pressable>
              <Txt v="small" color={C.muted} center>{t('dialog.confirmWithRetry', { bio: bioLabel(bioKind).toLowerCase() })}</Txt>
              <Pressable onPress={() => setMode('pin')} hitSlop={10} style={{ alignSelf: 'center' }} accessibilityRole="button">
                <Txt color={C.violet3}>{t('pin.usePasscode')}</Txt>
              </Pressable>
            </>
          ) : (
            <>
              <PinDots value={pin} error={!!error && !pin} />
              <Txt v="small" color={error ? C.coral3 : C.muted} center>{lock.left > 0 ? t('pin.tryIn', { time: lock.label }) : error ?? t('dialog.enter')}</Txt>
              <PinPad
                value={pin}
                onChange={(v) => { setPin(v); setError(null) }}
                onComplete={check}
                onBio={bioEnabled ? bio : undefined}
                bioIcon={bioKind === 'face' ? 'eye' : 'finger'}
                disabled={busy || lock.left > 0}
              />
            </>
          )}
          <Btn tone="glass" label={t('common.cancel')} onPress={() => done(false)} />
        </SafeAreaView>
      </View>
    </Modal>
  )
}
