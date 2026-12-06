import { Image } from 'expo-image'
import { View } from 'react-native'
import Svg, { Polyline } from 'react-native-svg'
import { Txt } from '@/components/ui/kit'
import { C } from '@/constants/theme'
import { useDark } from '@/lib/theme-mode'

const FACE = { happy: require('@/assets/kibo/bust-idle.png'), cheer: require('@/assets/kibo/bust-cheer.png'), love: require('@/assets/kibo/bust-love.png'), wave: require('@/assets/kibo/bust-wave.png') }

/** Kibo talking: its little bust on the left and a stack of chat bubbles (one line of analysis each). */
export function KiboSays({ lines, face = 'happy' }: { lines: string[]; face?: keyof typeof FACE }) {
  const dark = useDark()
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
      <View style={{ width: 58, height: 58, borderRadius: 29, overflow: 'hidden', backgroundColor: dark ? 'rgba(139,120,238,0.25)' : 'rgba(88,68,200,0.12)', alignItems: 'center' }}>
        <Image source={FACE[face]} style={{ width: 106, height: 58, marginTop: 4 }} contentFit="contain" />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        {lines.filter(Boolean).map((l, i, arr) => (
          <View
            key={i}
            style={{
              alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: dark ? C.surface : '#ffffff', paddingHorizontal: 13, paddingVertical: 9,
              borderRadius: 18, borderBottomLeftRadius: i === arr.length - 1 ? 6 : 18, boxShadow: dark ? undefined : '0 4px 12px -8px rgba(60,30,120,0.35)',
            }}
          >
            <Txt v="small">{l}</Txt>
          </View>
        ))}
      </View>
    </View>
  )
}

/** Tiny 7-day sparkline. */
export function Spark({ data, up, w = 64, h = 24 }: { data?: number[]; up: boolean; w?: number; h?: number }) {
  if (!data || data.length < 2) return <View style={{ width: w, height: h }} />
  const step = Math.max(1, Math.floor(data.length / 40))
  const pts = data.filter((_, i) => i % step === 0)
  const lo = Math.min(...pts)
  const hi = Math.max(...pts)
  const span = hi - lo || 1
  const d = pts.map((v, i) => `${((i / (pts.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - lo) / span) * (h - 4)).toFixed(1)}`).join(' ')
  return (
    <Svg width={w} height={h}>
      <Polyline points={d} fill="none" stroke={up ? C.rise : C.fall} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  )
}
