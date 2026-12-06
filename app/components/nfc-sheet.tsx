import { useEffect, useRef, useState } from 'react'
import { AppState, Modal, View } from 'react-native'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { KiboMood } from '@/components/kibo/kibo-view'
import { NfcStage, NfcState } from '@/components/nfc-stage'
import { Btn, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { cancelNfc, emulatePaymentTag, nfcStatus, openNfcSettings, readPaymentTag, writePaymentTag } from '@/lib/nfc'

export type NfcMode = 'pay' | 'receive' | 'write'
type State = NfcState

/**
 * Full-screen NFC moment with Kibo:
 *  - pay:     wait for another phone / sticker, hand the text to `onTag` (it validates and opens the pay sheet)
 *  - receive: this phone becomes an NFC tag carrying `url` (the Solana Pay request) until Cancel
 *  - write:   put `url` on an NFC sticker
 * Cancel always works and stops NFC immediately (also when the app goes to the background).
 */
export function NfcSheet({ visible, mode: initialMode, url, summary, onTag, onClose }: {
  visible: boolean
  mode: NfcMode
  url?: string
  summary?: string // e.g. "0.05 SOL" for receive/write
  onTag?: (text: string) => string | void // return an error message to stay open
  onClose: () => void
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {visible ? <Body initialMode={initialMode} url={url} summary={summary} onTag={onTag} onClose={onClose} /> : null}
    </Modal>
  )
}

function Body({ initialMode, url, summary, onTag, onClose }: { initialMode: NfcMode; url?: string; summary?: string; onTag?: (t: string) => string | void; onClose: () => void }) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<NfcMode>(initialMode)
  const [state, setState] = useState<State>('starting')
  const [error, setError] = useState<string | null>(null)
  const [run, setRun] = useState(0) // bump to restart
  const stopEmit = useRef<null | (() => Promise<void>)>(null)
  const alive = useRef(true)

  async function stopAll() {
    await cancelNfc()
    if (stopEmit.current) {
      const s = stopEmit.current
      stopEmit.current = null
      await s()
    }
  }

  // start / restart NFC for the current mode
  useEffect(() => {
    alive.current = true
    setError(null)
    setState('starting')
    ;(async () => {
      const st = await nfcStatus()
      if (!alive.current) return
      if (st !== 'ready') return setState(st)
      setState('ready')
      try {
        if (mode === 'receive' && url) {
          stopEmit.current = await emulatePaymentTag(url, () => alive.current && setState('done'))
        } else if (mode === 'write' && url) {
          await writePaymentTag(url)
          if (alive.current) setState('done')
        } else if (mode === 'pay') {
          const text = await readPaymentTag()
          if (!alive.current) return
          if (!text) {
            setError(t('nfc.noPayment'))
            return setState('error')
          }
          const msg = onTag?.(text)
          if (typeof msg === 'string') {
            setError(msg)
            setState('error')
          } else setState('done')
        }
      } catch (e) {
        if (!alive.current) return
        const m = e instanceof Error ? e.message : String(e)
        if (/cancel/i.test(m)) return
        setError(mode === 'write' ? t('nfc.writeFail') : t('nfc.tapFail'))
        setState('error')
      }
    })()
    return () => {
      alive.current = false
      stopAll()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, run])

  // stop broadcasting in the background; restart when back (also re-checks NFC after the settings screen)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') stopAll()
      if (s === 'active') setRun((n) => n + 1)
    })
    return () => sub.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function cancel() {
    alive.current = false
    await stopAll()
    onClose()
  }

  const copy = copyFor(t, mode, state)
  const mood: KiboMood = state === 'done' ? 'celebrate' : state === 'error' ? 'sad' : state === 'off' || state === 'unsupported' ? 'sleepy' : 'wow'
  const live = state === 'ready'

  return (
    <Screen backdrop="deep" edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'center', marginTop: 10 }} gap={8}>
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: live ? 'rgba(35,156,118,0.25)' : 'rgba(255,255,255,0.1)' }}>
          <Row gap={6}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: live ? '#7fe3b9' : C.nightMuted }} />
            <Txt v="tiny" color={live ? '#bff3dc' : C.nightMuted}>{live ? t('nfc.on') : state === 'done' ? t('nfc.done') : 'NFC'}</Txt>
          </Row>
        </View>
        <Txt style={{ fontFamily: F.display, fontSize: 17, color: '#fff' }}>{t(`nfc.title.${mode}`)}</Txt>
      </Row>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <NfcStage state={state} mood={mood} />
      </View>

      <View style={{ alignItems: 'center', gap: 6, paddingHorizontal: 12, marginBottom: 14 }}>
        <Txt style={{ fontFamily: F.displayBold, fontSize: 24, color: '#fff' }} center>{copy.title}</Txt>
        <Txt v="small" color={C.nightMuted} center style={{ maxWidth: 320 }}>{error && state === 'error' ? error : copy.body}</Txt>
        {summary && mode !== 'pay' ? (
          <View style={{ marginTop: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' }}>
            <Txt v="small" color="#fff">{summary}</Txt>
          </View>
        ) : null}
      </View>

      <View style={{ gap: 10, paddingBottom: 6 }}>
        {state === 'off' ? <Btn size="lg" full img="globe" label={t('nfc.turnOn')} onPress={openNfcSettings} /> : null}
        {state === 'error' ? <Btn size="lg" full label={t('common.retry')} onPress={() => setRun((n) => n + 1)} /> : null}
        {mode === 'receive' && (state === 'ready' || state === 'done') ? <Btn size="md" full tone="glassDark" img="doc" label={t('nfc.writeSticker')} onPress={() => setMode('write')} /> : null}
        <Btn size="lg" full tone={state === 'done' ? 'violet' : 'glassDark'} label={state === 'done' ? t('common.done') : t('common.cancel')} onPress={cancel} />
      </View>
    </Screen>
  )
}

type Copy = { title: string; body: string }
/** Title + body for each mode / state, resolved at render so it follows the current language. */
function copyFor(t: TFunction, mode: NfcMode, state: State): Copy {
  const m = `nfc.${mode}`
  switch (state) {
    case 'starting': return { title: t('nfc.startingTitle'), body: t('nfc.startingBody') }
    case 'ready': return { title: t(`${m}.readyTitle`), body: t(`${m}.readyBody`) }
    case 'busy': return { title: t(`${m}.busyTitle`), body: mode === 'write' ? t('nfc.write.busyBody') : t('nfc.keepTogether') }
    case 'done': return { title: t(`${m}.doneTitle`), body: t(`${m}.doneBody`) }
    case 'error': return { title: mode === 'write' ? t('nfc.write.errorTitle') : t('nfc.errorTitle'), body: '' }
    case 'off': return { title: t('nfc.offTitle'), body: t(`${m}.offBody`) }
    case 'unsupported': return { title: t('nfc.noNfcTitle'), body: t(`${m}.noNfcBody`) }
  }
}
