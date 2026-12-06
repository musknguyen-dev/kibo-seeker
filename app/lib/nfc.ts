import NfcManager, { Ndef, NfcTech, TagEvent } from 'react-native-nfc-manager'
import { HCESession, NFCTagType4, NFCTagType4NDEFContentType } from 'react-native-hce'

/**
 * NFC for "tap to pay" (Android).
 *  - read:    the sender reads a Solana Pay link from another phone (emulating a tag) or an NFC sticker
 *  - emulate: the receiver's phone acts as an NFC tag carrying its payment request (Host Card Emulation)
 *  - write:   put a payment request on an NFC sticker / card
 * Everything read is untrusted input: callers must run it through parseQr() and the usual send checks.
 */
export type NfcStatus = 'ready' | 'off' | 'unsupported'
const MAX_LEN = 600

let started = false
async function ensureStarted() {
  if (!started) {
    await NfcManager.start()
    started = true
  }
}

export async function nfcStatus(): Promise<NfcStatus> {
  try {
    if (!(await NfcManager.isSupported())) return 'unsupported'
    await ensureStarted()
    return (await NfcManager.isEnabled()) ? 'ready' : 'off'
  } catch {
    return 'unsupported'
  }
}

export const openNfcSettings = () => NfcManager.goToNfcSetting().catch(() => {})

function textOf(tag: TagEvent | null): string | null {
  const rec = tag?.ndefMessage?.[0]
  if (!rec) return null
  const payload = new Uint8Array(rec.payload as number[])
  try {
    // TNF 1 (well known): 'U' = URI record, 'T' = text record
    const type = String.fromCharCode(...(rec.type as number[]))
    const out = type === 'U' ? Ndef.uri.decodePayload(payload) : type === 'T' ? Ndef.text.decodePayload(payload) : null
    return out ? out.trim().slice(0, MAX_LEN) : null
  } catch {
    return null
  }
}

/** Wait for a tag / phone and return its text (null if it had no readable NDEF record). Throws on cancel. */
export async function readPaymentTag(): Promise<string | null> {
  await ensureStarted()
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef)
    return textOf(await NfcManager.getTag())
  } finally {
    NfcManager.cancelTechnologyRequest().catch(() => {})
  }
}

/** Write a payment link to an NFC sticker. Throws on cancel or if the tag isn't writable. */
export async function writePaymentTag(url: string): Promise<void> {
  await ensureStarted()
  try {
    await NfcManager.requestTechnology(NfcTech.Ndef)
    const bytes = Ndef.encodeMessage([Ndef.uriRecord(url)])
    if (!bytes) throw new Error('Could not encode the payment link')
    await NfcManager.ndefHandler.writeNdefMessage(bytes)
  } finally {
    NfcManager.cancelTechnologyRequest().catch(() => {})
  }
}

export const cancelNfc = () => NfcManager.cancelTechnologyRequest().catch(() => {})

/**
 * Turn this phone into an NFC tag with the payment link. Returns a stop function; always call it
 * (on cancel, unmount and when the app goes to the background) so the phone stops broadcasting.
 */
export async function emulatePaymentTag(url: string, onRead: () => void): Promise<() => Promise<void>> {
  const session = await HCESession.getInstance()
  const tag = new NFCTagType4({ type: NFCTagType4NDEFContentType.URL, content: url, writable: false })
  await session.setApplication(tag)
  await session.setEnabled(true)
  const off = session.on(HCESession.Events.HCE_STATE_READ, () => onRead())
  return async () => {
    off()
    await session.setEnabled(false).catch(() => {})
  }
}
