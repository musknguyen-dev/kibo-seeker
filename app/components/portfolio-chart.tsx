import * as Haptics from 'expo-haptics'
import { useMemo, useRef, useState } from 'react'
import { PanResponder, Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg'
import { Row, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { pct, usd } from '@/lib/format'
import type { PricedHolding } from '@/lib/hooks'
import { portfolioSeries, Range, smoothPath } from '@/lib/portfolio-series'
import { useDark } from '@/lib/theme-mode'

const H = 104 // drawing height
const PAD_T = 14 // room for the end-dot halo at the top
const PAD_B = 8

/**
 * Portfolio value line chart for the Home wallet card. Green when the range is up, red when down.
 * Drag (or tap) on it to read the value at any hour.
 */
export function PortfolioChart({ holdings, change24h }: { holdings: PricedHolding[]; change24h?: number }) {
  const { t, i18n } = useTranslation()
  const dark = useDark()
  const [range, setRange] = useState<Range>('24h')
  const [w, setW] = useState(0)
  const [scrub, setScrub] = useState<number | null>(null)
  const pts = useMemo(() => portfolioSeries(holdings, range), [holdings, range])

  const geo = useMemo(() => {
    if (pts.length < 2 || !w) return null
    const vs = pts.map((p) => p.v)
    let lo = Math.min(...vs)
    let hi = Math.max(...vs)
    // a nearly flat line (stablecoins) shouldn't be blown up into big waves: keep at least ±0.5% of headroom
    const minSpan = Math.max(hi * 0.01, 0.01)
    if (hi - lo < minSpan) {
      const mid = (hi + lo) / 2
      lo = mid - minSpan / 2
      hi = mid + minSpan / 2
    }
    const R = w - 7 // keep the end dot inside the card
    const x = (i: number) => (i / (pts.length - 1)) * R
    const y = (v: number) => PAD_T + (1 - (v - lo) / (hi - lo)) * (H - PAD_T - PAD_B)
    const xy = pts.map((p, i) => [x(i), y(p.v)] as [number, number])
    const line = smoothPath(xy)
    const area = `${line}L${R},${H}L0,${H}Z`
    return { xy, line, area }
  }, [pts, w])

  const first = pts[0]?.v ?? 0
  const last = pts[pts.length - 1]?.v ?? 0
  // 24H uses the same weighted 24h change as the speech bubble (CoinGecko's daily change), so the numbers always match;
  // 7D is measured from the line itself.
  const change = range === '24h' && change24h != null ? change24h : first > 0 ? ((last - first) / first) * 100 : 0
  const delta = range === '24h' && change24h != null ? last - last / (1 + change24h / 100) : last - first
  const up = change >= 0
  const color = up ? C.rise : C.fall

  // scrubbing: map finger x → nearest point
  const wRef = useRef(0)
  wRef.current = w
  const nRef = useRef(0)
  nRef.current = pts.length
  const lastIdx = useRef(-1)
  const pick = (x: number) => {
    const n = nRef.current
    if (n < 2 || !wRef.current) return
    const i = Math.max(0, Math.min(n - 1, Math.round((x / Math.max(1, wRef.current - 7)) * (n - 1))))
    if (i !== lastIdx.current) {
      lastIdx.current = i
      Haptics.selectionAsync().catch(() => {})
      setScrub(i)
    }
  }
  const end = () => {
    lastIdx.current = -1
    setScrub(null)
  }
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > Math.abs(g.dy),
        // once you're dragging sideways the chart keeps the finger; a vertical swipe still scrolls the page
        onPanResponderTerminationRequest: (_, g) => Math.abs(g.dx) < 8,
        onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
        onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
        onPanResponderRelease: end,
        onPanResponderTerminate: end,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  if (pts.length < 2) return null
  const sp = scrub != null ? pts[scrub] : null
  const spXY = scrub != null && geo ? geo.xy[scrub] : null
  const endXY = geo?.xy[geo.xy.length - 1]
  const spChange = sp && first > 0 ? ((sp.v - first) / first) * 100 : null
  const when = sp ? new Date(sp.t).toLocaleString(i18n.language, range === '24h' ? { hour: '2-digit', minute: '2-digit' } : { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
  const gid = up ? 'pfUp' : 'pfDown'

  return (
    <View style={{ marginTop: 10 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'center', minHeight: 30 }}>
        {sp ? (
          <View>
            <Txt style={{ fontFamily: F.bodyBlack, fontSize: 15 }}>{usd(sp.v)}</Txt>
            <Txt v="tiny" color={C.muted}>{when}</Txt>
          </View>
        ) : (
          <Row gap={6} style={{ alignItems: 'center' }}>
            <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: up ? (dark ? 'rgba(95,217,160,0.16)' : 'rgba(27,148,104,0.1)') : dark ? 'rgba(255,116,104,0.16)' : 'rgba(212,69,58,0.1)' }}>
              <Txt style={{ fontFamily: F.bodyBlack, fontSize: 13, color }}>{`${up ? '▲' : '▼'} ${pct(change, 2)}`}</Txt>
            </View>
            <Txt v="tiny" color={color}>{`${up ? '+' : '−'}${usd(Math.abs(delta))}`}</Txt>
            <Txt v="tiny" color={C.muted}>{t(range === '24h' ? 'chart.past24h' : 'chart.past7d')}</Txt>
          </Row>
        )}
        <Row gap={2} style={{ backgroundColor: C.tint, borderRadius: 12, padding: 3 }}>
          {(['24h', '7d'] as Range[]).map((r) => (
            <Pressable
              key={r}
              onPress={() => setRange(r)}
              hitSlop={4}
              accessibilityRole="tab"
              accessibilityState={{ selected: range === r }}
              style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9, backgroundColor: range === r ? C.surface : 'transparent' }}
            >
              <Txt v="tiny" color={range === r ? C.ink : C.muted} style={{ fontFamily: F.bodyBlack }}>{t(r === '24h' ? 'chart.r24h' : 'chart.r7d')}</Txt>
            </Pressable>
          ))}
        </Row>
      </Row>

      <View
        style={{ height: H, marginTop: 6, marginHorizontal: -4 }}
        onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('chart.a11y', { change: pct(change, 2), range: t(range === '24h' ? 'chart.past24h' : 'chart.past7d'), value: usd(last) })}
        {...pan.panHandlers}
      >
        {geo ? (
          <Svg width={w} height={H} pointerEvents="none">
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={dark ? 0.34 : 0.26} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {/* baseline at the range's opening value */}
            <Line x1={0} x2={w} y1={geo.xy[0][1]} y2={geo.xy[0][1]} stroke={C.tintStrong} strokeWidth={1} strokeDasharray="3 5" />
            <Path d={geo.area} fill={`url(#${gid})`} />
            <Path d={geo.line} stroke={color} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={sp ? 0.55 : 1} />
            {spXY ? (
              <>
                <Line x1={spXY[0]} x2={spXY[0]} y1={4} y2={H} stroke={color} strokeWidth={1.2} strokeDasharray="2 4" />
                <Circle cx={spXY[0]} cy={spXY[1]} r={9} fill={color} opacity={0.18} />
                <Circle cx={spXY[0]} cy={spXY[1]} r={5} fill={C.surface} stroke={color} strokeWidth={2.6} />
              </>
            ) : endXY ? (
              <>
                <Circle cx={endXY[0]} cy={endXY[1]} r={10} fill={color} opacity={0.16} />
                <Circle cx={endXY[0]} cy={endXY[1]} r={4.5} fill={color} stroke={C.surface} strokeWidth={2} />
              </>
            ) : null}
          </Svg>
        ) : null}
        {sp && spChange != null && spXY ? (
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: Math.max(0, Math.min(w - 70, spXY[0] - 35)), width: 70, alignItems: 'center' }}>
            <Txt v="tiny" style={{ fontFamily: F.bodyBlack, color: spChange >= 0 ? C.rise : C.fall }}>{pct(spChange, 2)}</Txt>
          </View>
        ) : null}
      </View>
    </View>
  )
}
