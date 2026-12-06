import * as Haptics from 'expo-haptics'
import { useEffect, useRef, useState } from 'react'
import { Animated, Platform, Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { GameIcon } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { PIN_LENGTH } from '@/lib/security'
import { useDark } from '@/lib/theme-mode'

const tap = () => Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {})

/** Six dots that fill as you type and shake on a wrong code. */
export function PinDots({ value, error, dark }: { value: string; error?: boolean; dark?: boolean }) {
  const themeDark = useDark()
  const shake = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!error) return
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    Animated.sequence([10, -10, 8, -8, 4, 0].map((x) => Animated.timing(shake, { toValue: x, duration: 55, useNativeDriver: true }))).start()
  }, [error, shake])
  return (
    <Animated.View style={{ flexDirection: 'row', gap: 16, justifyContent: 'center', transform: [{ translateX: shake }] }}>
      {Array.from({ length: PIN_LENGTH }).map((_, i) => {
        const on = i < value.length
        return (
          <View
            key={i}
            style={{
              width: 16, height: 16, borderRadius: 8,
              backgroundColor: error ? C.coral2 : on ? (dark ? '#f4ecff' : C.violet2) : 'transparent',
              borderWidth: 2, borderColor: error ? C.coral2 : dark ? 'rgba(244,236,255,0.55)' : themeDark ? 'rgba(201,188,255,0.55)' : 'rgba(88,68,200,0.45)',
              transform: [{ scale: on ? 1.1 : 1 }],
            }}
          />
        )
      })}
    </Animated.View>
  )
}

/**
 * Number pad. `onComplete` fires when 6 digits are in; return true to keep the digits (e.g. while checking),
 * the caller clears them. Bottom-left slot shows the biometric button when `onBio` is set.
 */
export function PinPad({ value, onChange, onComplete, onBio, bioIcon = 'finger', disabled, dark }: {
  value: string
  onChange: (v: string) => void
  onComplete: (v: string) => void
  onBio?: () => void
  bioIcon?: 'finger' | 'eye'
  disabled?: boolean
  dark?: boolean
}) {
  const { t } = useTranslation()
  const themeDark = useDark()
  const [pressed, setPressed] = useState<string | null>(null)
  function press(k: string) {
    if (disabled) return
    tap()
    if (k === 'del') return onChange(value.slice(0, -1))
    if (value.length >= PIN_LENGTH) return
    const v = value + k
    onChange(v)
    if (v.length === PIN_LENGTH) setTimeout(() => onComplete(v), 90)
  }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', onBio ? 'bio' : '', '0', 'del']
  const ink = dark ? '#f4ecff' : C.ink
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 14, columnGap: 26, maxWidth: 300, alignSelf: 'center', opacity: disabled ? 0.45 : 1 }}>
      {keys.map((k, i) => {
        if (!k) return <View key={i} style={{ width: 74, height: 74 }} />
        const isNum = /\d/.test(k)
        return (
          <Pressable
            key={i}
            onPress={() => (k === 'bio' ? onBio?.() : press(k))}
            onPressIn={() => setPressed(k)}
            onPressOut={() => setPressed(null)}
            accessibilityRole="button"
            accessibilityLabel={k === 'del' ? t('pin.delete') : k === 'bio' ? t('pin.useBio') : k}
            style={{
              width: 74, height: 74, borderRadius: 37, alignItems: 'center', justifyContent: 'center',
              backgroundColor: isNum ? (pressed === k ? (dark || themeDark ? 'rgba(255,255,255,0.22)' : 'rgba(88,68,200,0.16)') : dark ? 'rgba(255,255,255,0.08)' : C.chip) : 'transparent',
              borderWidth: isNum ? 1 : 0, borderColor: dark || themeDark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.9)',
            }}
          >
            {isNum ? <Txt style={{ fontFamily: F.display, fontSize: 30, color: ink }}>{k}</Txt> : k === 'del' ? <Icon name="back" size={26} color={ink} /> : <GameIcon name={bioIcon === 'eye' ? 'eye' : 'finger'} size={44} />}
          </Pressable>
        )
      })}
    </View>
  )
}

/** "Try again in 0:27" countdown for the lockout. */
export function useCountdown(until: number) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (until <= Date.now()) return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [until])
  const left = Math.max(0, until - now)
  const s = Math.ceil(left / 1000)
  return { left, label: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }
}
