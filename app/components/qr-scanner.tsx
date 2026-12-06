import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import * as ImagePicker from 'expo-image-picker'
import { useEffect, useRef, useState } from 'react'
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import i18n from '@/i18n'
import { Icon } from '@/components/ui/icon'
import { Btn, Row, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'

/** Reads a QR code from a photo in the library. Returns null if the user cancels; throws if no QR is found. */
export async function pickQrFromLibrary(): Promise<string | null> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false })
  if (res.canceled || !res.assets?.[0]?.uri) return null
  const found = await scanFromURLAsync(res.assets[0].uri, ['qr']).catch(() => [])
  if (!found.length || !found[0].data) throw new Error(i18n.t('qr.noQr'))
  return found[0].data
}

/**
 * Full-screen QR scanner: live camera with a viewfinder, torch, and "Photos" to read a QR from the library.
 * `onScan` gets the raw text; return a string to show it as an error and keep scanning, or nothing to close.
 */
export function QrScanner({ visible, onClose, onScan, title, hint }: {
  visible: boolean
  onClose: () => void
  onScan: (data: string) => string | void | Promise<string | void>
  title?: string
  hint?: string
}) {
  const { t } = useTranslation()
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {visible ? <ScannerBody onClose={onClose} onScan={onScan} title={title ?? t('qr.title')} hint={hint ?? t('qr.hint')} /> : null}
    </Modal>
  )
}

/** The scanner itself, usable inline (Scan tab) or inside the modal. */
export function ScannerBody({ onClose, onScan, title, hint, inline = false }: {
  onClose?: () => void
  onScan: (data: string) => string | void | Promise<string | void>
  title?: string
  hint?: string
  inline?: boolean
}) {
  const { t } = useTranslation()
  const [perm, requestPerm] = useCameraPermissions()
  const [torch, setTorch] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  const asked = useRef(false)
  useEffect(() => {
    // Ask once when the scanner opens; after that the user taps "Allow camera".
    if (perm && !perm.granted && perm.canAskAgain && !asked.current) {
      asked.current = true
      requestPerm().catch(() => {})
    }
  }, [perm, requestPerm])

  async function handle(data: string) {
    if (lock.current) return
    lock.current = true
    const msg = await onScan(data)
    if (typeof msg === 'string') {
      setError(msg)
      setTimeout(() => (lock.current = false), 1500) // let the user move to another code
    } else {
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      setTimeout(() => (lock.current = false), 800)
    }
  }
  async function fromPhotos() {
    setError(null)
    setBusy(true)
    try {
      const data = await pickQrFromLibrary()
      if (data) await handle(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('qr.photoFail'))
    } finally {
      setBusy(false)
    }
  }

  const granted = !!perm?.granted
  const frame = inline ? 170 : 250
  return (
    <View style={[{ backgroundColor: '#0d0a1c', overflow: 'hidden' }, inline ? { borderRadius: 28, height: 400 } : { flex: 1 }]}>
      {granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => handle(data)}
        />
      ) : null}

      {/* dim around the viewfinder */}
      {granted ? (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: inline ? 'flex-start' : 'center', paddingTop: inline ? 64 : 0 }]}>
        <View style={{ width: frame, height: frame, borderRadius: 30, boxShadow: '0 0 0 2000px rgba(13,10,28,0.55)' }}>
          {[{ top: 0, left: 0 }, { top: 0, right: 0 }, { bottom: 0, left: 0 }, { bottom: 0, right: 0 }].map((pos, i) => (
            <View
              key={i}
              style={{
                position: 'absolute', width: 46, height: 46, borderColor: '#fff', ...pos,
                borderTopWidth: 'top' in pos ? 5 : 0, borderBottomWidth: 'bottom' in pos ? 5 : 0,
                borderLeftWidth: 'left' in pos ? 5 : 0, borderRightWidth: 'right' in pos ? 5 : 0,
                borderTopLeftRadius: i === 0 ? 28 : 0, borderTopRightRadius: i === 1 ? 28 : 0,
                borderBottomLeftRadius: i === 2 ? 28 : 0, borderBottomRightRadius: i === 3 ? 28 : 0,
              }}
            />
          ))}
        </View>
      </View>
      ) : null}

      <SafeAreaView edges={inline ? [] : ['top', 'bottom']} style={{ flex: 1, justifyContent: 'space-between', padding: 16 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          {onClose ? (
            <Pressable onPress={onClose} style={roundBtn} accessibilityLabel={t('common.close')}><Icon name="close" size={20} color="#fff" /></Pressable>
          ) : <View style={{ width: 44 }} />}
          {title ? <Txt style={{ fontFamily: F.display, fontSize: 18, color: '#fff' }}>{title}</Txt> : <View />}
          {granted && Platform.OS !== 'web' ? (
            <Pressable onPress={() => setTorch((v) => !v)} style={[roundBtn, torch && { backgroundColor: C.gold2 }]} accessibilityLabel={t('qr.torch')}><Icon name="zap" size={20} color={torch ? C.goldInk : '#fff'} /></Pressable>
          ) : <View style={{ width: 44 }} />}
        </Row>

        <View style={{ alignItems: 'center', gap: 10 }}>
          {!granted && perm ? (
            <View style={{ alignItems: 'center', gap: 8, padding: 16, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', maxWidth: 300 }}>
              <Txt color="#fff" center>{t('qr.cameraOff')}</Txt>
              <Txt v="small" color="rgba(255,255,255,0.75)" center>{perm.canAskAgain ? t('qr.allowBody') : t('qr.settingsBody')}</Txt>
              {perm.canAskAgain ? <Btn size="sm" label={t('qr.allow')} onPress={requestPerm} /> : null}
            </View>
          ) : (
            <Txt v="small" color="rgba(255,255,255,0.85)" center>{hint}</Txt>
          )}
          {error ? (
            <View style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: 'rgba(217,95,80,0.9)', maxWidth: 320 }}>
              <Txt v="small" color="#fff" center>{error}</Txt>
            </View>
          ) : null}
          <Btn tone="glassDark" icon="image" label={t('qr.photos')} loading={busy} onPress={fromPhotos} />
        </View>
      </SafeAreaView>
    </View>
  )
}

const roundBtn = { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center' as const, justifyContent: 'center' as const }
