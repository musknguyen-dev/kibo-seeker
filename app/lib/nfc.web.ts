// Web preview: no real NFC. Same API so the screens render and show the "not available" state.
// Test hook (web only): set `window.__KIBO_FAKE_NFC = true` to pretend NFC is on, and `window.__KIBO_NFC_TAG = '<text>'`
// to simulate a tap. Used by e2e/walkthrough.cjs; the Android build uses lib/nfc.ts and has no such hook.
export type NfcStatus = 'ready' | 'off' | 'unsupported'
const w = () => (typeof window !== 'undefined' ? (window as any) : {})
let cancelled = false

export const nfcStatus = async (): Promise<NfcStatus> => (w().__KIBO_FAKE_NFC ? 'ready' : 'unsupported')
export const openNfcSettings = () => Promise.resolve()

export async function readPaymentTag(): Promise<string | null> {
  if (!w().__KIBO_FAKE_NFC) throw new Error('NFC is not available on this device')
  cancelled = false
  while (!cancelled) {
    const tag = w().__KIBO_NFC_TAG
    if (typeof tag === 'string') {
      w().__KIBO_NFC_TAG = undefined
      return tag
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error('cancelled')
}
export async function writePaymentTag(_url: string): Promise<void> {
  if (!w().__KIBO_FAKE_NFC) throw new Error('NFC is not available on this device')
  await readPaymentTag() // a fake "tap" completes the write
}
export const cancelNfc = async () => {
  cancelled = true
}
export async function emulatePaymentTag(url: string, onRead: () => void) {
  w().__KIBO_NFC_EMITTING = url
  const t = setInterval(() => {
    if (w().__KIBO_NFC_READ) {
      w().__KIBO_NFC_READ = undefined
      onRead()
    }
  }, 200)
  return async () => {
    clearInterval(t)
    w().__KIBO_NFC_EMITTING = undefined
  }
}
