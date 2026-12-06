import { pbkdf2Async } from '@noble/hashes/pbkdf2.js'
import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, hexToBytes, randomBytes } from '@noble/hashes/utils.js'
import * as LocalAuthentication from 'expo-local-authentication'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { create } from 'zustand'
import i18n from '@/i18n'

/**
 * App passcode + biometric unlock.
 *
 * - The 6-digit passcode is never stored: only PBKDF2-SHA256(salt, passcode) lives in SecureStore
 *   (Android Keystore). Verification is constant-time.
 * - Wrong attempts are counted in SecureStore too, so killing the app doesn't reset the lockout:
 *   5 wrong → 30 s, then 1 min, 5 min, 15 min for every further miss.
 * - Biometrics only unlock the app; the passcode is always the fallback. Enabling biometrics requires a
 *   successful biometric check first.
 * - Kibo holds no keys, so a forgotten passcode is fixed by disconnecting and reconnecting the wallet
 *   (`resetAll`), which wipes the passcode and the session. Funds are never at risk.
 */

export const PIN_LENGTH = 6
const K_PIN = 'kibo.pin.v1'
const K_BIO = 'kibo.bio.v1'
const K_FAILS = 'kibo.pinfails.v1'
const ITERATIONS = 60_000

const store = Platform.OS === 'web'
  ? { getItemAsync: async (k: string) => localStorage.getItem(k), setItemAsync: async (k: string, v: string) => localStorage.setItem(k, v), deleteItemAsync: async (k: string) => localStorage.removeItem(k) }
  : SecureStore

type PinRecord = { v: 1; salt: string; hash: string; iter: number }
type Fails = { count: number; until: number }

// PBKDF2-SHA256. On the phone we use the native implementation (react-native-quick-crypto): the same result,
// in well under a second instead of ~40 s of pure JS on Hermes. Web preview / tests fall back to @noble/hashes.
async function derive(pin: string, salt: Uint8Array, iter: number): Promise<Uint8Array> {
  if (Platform.OS !== 'web') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const qc = require('react-native-quick-crypto') as { pbkdf2: (p: Uint8Array, s: Uint8Array, i: number, k: number, d: string, cb: (e: Error | null, key?: Uint8Array) => void) => void }
      return await new Promise<Uint8Array>((resolve, reject) =>
        qc.pbkdf2(new TextEncoder().encode(pin), salt, iter, 32, 'sha256', (e, key) => (e || !key ? reject(e ?? new Error('pbkdf2')) : resolve(new Uint8Array(key)))),
      )
    } catch {
      // native module unavailable: use the JS implementation below
    }
  }
  return pbkdf2Async(sha256, new TextEncoder().encode(pin), salt, { c: iter, dkLen: 32, asyncTick: 20 })
}
function sameBytes(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]
  return d === 0
}

/** Lockout length after `count` wrong attempts (0 = no lock). */
export function lockoutMs(count: number) {
  if (count < 5) return 0
  return [30_000, 60_000, 300_000][count - 5] ?? 900_000
}

/** Passcodes that are too easy to guess (all same digit, straight runs, common picks). */
export function weakPin(pin: string) {
  if (/^(\d)\1+$/.test(pin)) return true
  const asc = '01234567890', desc = '09876543210'
  if (asc.includes(pin) || desc.includes(pin)) return true
  return ['123123', '112233', '121212', '696969', '111222', '000123'].includes(pin)
}

export type BioKind = 'face' | 'fingerprint' | 'iris' | null
export type VerifyResult = { ok: true } | { ok: false; left: number; lockedUntil: number }

type SecurityState = {
  ready: boolean
  hasPin: boolean
  bioEnabled: boolean
  bioKind: BioKind // what the device offers (null = no enrolled biometrics)
  fails: Fails
  load: () => Promise<void>
  setPin: (pin: string) => Promise<void>
  verify: (pin: string) => Promise<VerifyResult>
  bioPrompt: (reason: string) => Promise<BioResult>
  setBio: (on: boolean) => Promise<boolean>
  resetAll: () => Promise<void>
}

async function detectBio(): Promise<BioKind> {
  if (Platform.OS === 'web') return null
  try {
    if (!(await LocalAuthentication.hasHardwareAsync()) || !(await LocalAuthentication.isEnrolledAsync())) return null
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync()
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face'
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint'
    if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) return 'iris'
    return 'fingerprint'
  } catch {
    return null
  }
}

export const useSecurity = create<SecurityState>((set, get) => ({
  ready: false,
  hasPin: false,
  bioEnabled: false,
  bioKind: null,
  fails: { count: 0, until: 0 },

  async load() {
    const [pin, bio, fails, kind] = await Promise.all([store.getItemAsync(K_PIN), store.getItemAsync(K_BIO), store.getItemAsync(K_FAILS), detectBio()])
    let f: Fails = { count: 0, until: 0 }
    try {
      if (fails) f = JSON.parse(fails)
    } catch {}
    // Biometrics turned off in phone settings (or re-enrolled away) → silently fall back to the passcode.
    set({ ready: true, hasPin: !!pin, bioEnabled: bio === '1' && !!kind, bioKind: kind, fails: f })
  },

  async setPin(pin) {
    if (!new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)) throw new Error(i18n.t('security.mustBe6'))
    const salt = randomBytes(16)
    const hash = await derive(pin, salt, ITERATIONS)
    const rec: PinRecord = { v: 1, salt: bytesToHex(salt), hash: bytesToHex(hash), iter: ITERATIONS }
    await store.setItemAsync(K_PIN, JSON.stringify(rec))
    await store.deleteItemAsync(K_FAILS)
    set({ hasPin: true, fails: { count: 0, until: 0 } })
  },

  async verify(pin) {
    const now = Date.now()
    const f = get().fails
    if (f.until > now) return { ok: false, left: 0, lockedUntil: f.until }
    const raw = await store.getItemAsync(K_PIN)
    if (!raw) return { ok: true }
    const rec = JSON.parse(raw) as PinRecord
    const hash = await derive(pin, hexToBytes(rec.salt), rec.iter)
    if (sameBytes(hash, hexToBytes(rec.hash))) {
      await store.deleteItemAsync(K_FAILS)
      set({ fails: { count: 0, until: 0 } })
      return { ok: true }
    }
    const count = f.count + 1
    const next: Fails = { count, until: lockoutMs(count) ? now + lockoutMs(count) : 0 }
    await store.setItemAsync(K_FAILS, JSON.stringify(next))
    set({ fails: next })
    return { ok: false, left: Math.max(0, 5 - count), lockedUntil: next.until }
  },

  async bioPrompt(reason) {
    if (!get().bioEnabled || Platform.OS === 'web') return 'passcode'
    try {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: i18n.t('pin.usePasscode'), disableDeviceFallback: true })
      if (!r.success && (r.error === 'not_enrolled' || r.error === 'not_available' || r.error === 'passcode_not_set')) {
        // biometrics were removed from the phone: stop offering them, the passcode takes over
        await store.deleteItemAsync(K_BIO)
        set({ bioEnabled: false })
      }
      return bioOutcome(r)
    } catch {
      return 'passcode'
    }
  },

  async setBio(on) {
    if (!on) {
      await store.deleteItemAsync(K_BIO)
      set({ bioEnabled: false })
      return true
    }
    const kind = await detectBio()
    if (!kind) return false
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: i18n.t('security.turnOnPrompt'), cancelLabel: i18n.t('common.cancel'), disableDeviceFallback: true }).catch(() => ({ success: false }))
    if (!r.success) return false
    await store.setItemAsync(K_BIO, '1')
    set({ bioEnabled: true, bioKind: kind })
    return true
  },

  async resetAll() {
    await Promise.all([store.deleteItemAsync(K_PIN), store.deleteItemAsync(K_BIO), store.deleteItemAsync(K_FAILS)])
    set({ hasPin: false, bioEnabled: false, fails: { count: 0, until: 0 } })
  },
}))

/**
 * What to do after a biometric prompt:
 *  ok       → unlocked / approved, no passcode needed
 *  passcode → the user tapped "Use passcode", or biometrics are locked out / gone → show the keypad
 *  retry    → the system closed the prompt (app went to background, another prompt…) → offer to try again
 */
export type BioResult = 'ok' | 'passcode' | 'retry'
export function bioOutcome(r: { success: boolean; error?: string }): BioResult {
  if (r.success) return 'ok'
  if (r.error === 'system_cancel' || r.error === 'app_cancel' || r.error === 'timeout') return 'retry'
  return 'passcode' // user_cancel ("Use passcode"), user_fallback, lockout, not_enrolled, not_available, unknown…
}

/** Name of the phone's biometric method, in the current language (resolved at call time). */
export const bioLabel = (k: BioKind) => i18n.t(k === 'face' ? 'security.face' : k === 'iris' ? 'security.iris' : 'security.fingerprint')
