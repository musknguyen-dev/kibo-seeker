import { describe, expect, it, vi } from 'vitest'

vi.mock('expo-secure-store', () => ({}))
vi.mock('expo-local-authentication', () => ({}))
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }))

const mem = new Map<string, string>()
;(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
}

const { bioOutcome, lockoutMs, useSecurity, weakPin } = await import('../security')

describe('passcode', () => {
  it('rejects easy passcodes', () => {
    for (const p of ['111111', '123456', '654321', '121212']) expect(weakPin(p)).toBe(true)
    for (const p of ['482915', '730264']) expect(weakPin(p)).toBe(false)
  })
  it('lockout grows after 5 misses', () => {
    expect(lockoutMs(4)).toBe(0)
    expect(lockoutMs(5)).toBe(30_000)
    expect(lockoutMs(6)).toBe(60_000)
    expect(lockoutMs(7)).toBe(300_000)
    expect(lockoutMs(12)).toBe(900_000)
  })
  it('stores only a salted hash and verifies', async () => {
    const s = useSecurity.getState()
    await s.setPin('482915')
    const raw = mem.get('kibo.pin.v1')!
    expect(raw).not.toContain('482915')
    expect(JSON.parse(raw).salt).toHaveLength(32)
    expect(await useSecurity.getState().verify('482915')).toEqual({ ok: true })
    const bad = await useSecurity.getState().verify('000001')
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.left).toBe(4)
  }, 30_000)
  it('locks after 5 wrong tries and survives a reload', async () => {
    await useSecurity.getState().setPin('482915')
    let last: any
    for (let i = 0; i < 5; i++) last = await useSecurity.getState().verify('999998')
    expect(last.ok).toBe(false)
    expect(last.lockedUntil).toBeGreaterThan(Date.now())
    await useSecurity.getState().load()
    expect(useSecurity.getState().fails.count).toBe(5)
    const blocked = await useSecurity.getState().verify('482915') // right code, but still locked
    expect(blocked.ok).toBe(false)
  }, 60_000)
})

describe('biometric outcome', () => {
  it('success needs no passcode', () => expect(bioOutcome({ success: true })).toBe('ok'))
  it('"Use passcode", lockout or removed biometrics fall back to the keypad', () => {
    for (const e of ['user_cancel', 'user_fallback', 'lockout', 'not_enrolled', 'not_available', 'weird']) expect(bioOutcome({ success: false, error: e })).toBe('passcode')
  })
  it('system interruptions offer a retry instead', () => {
    for (const e of ['system_cancel', 'app_cancel', 'timeout']) expect(bioOutcome({ success: false, error: e })).toBe('retry')
  })
})
