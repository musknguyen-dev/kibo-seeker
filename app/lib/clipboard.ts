import * as Clipboard from 'expo-clipboard'
import i18n from '@/i18n'

/**
 * Read text from the clipboard without crashing. Browsers (and some Android builds) can refuse
 * clipboard access; then this returns null and the screen asks the user to paste by hand.
 */
export async function readClipboard(): Promise<string | null> {
  try {
    const s = await Clipboard.getStringAsync()
    return s ? s.trim() : null
  } catch {
    return null
  }
}

/** Shown when readClipboard() returns null. Translated at call time. */
export const pasteBlocked = () => i18n.t('payLink.pasteBlocked')
