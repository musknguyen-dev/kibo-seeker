import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import * as Haptics from 'expo-haptics'
import { PropsWithChildren, ReactNode, useState } from 'react'
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle, useWindowDimensions, Linking } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Svg, { Defs, Ellipse, Polyline, RadialGradient, Stop } from 'react-native-svg'
import { BACKDROPS, Backdrop, C, DARK_BACKDROPS, F, TONES, Tone } from '@/constants/theme'
import { useDark } from '@/lib/theme-mode'
import i18n from '@/i18n'
import { Icon, IconName } from './icon'
import { GameIcon, GameIconName } from './game-icon'

/* ---------- text ---------- */
type TxtProps = TextProps & { v?: 'title' | 'h2' | 'h3' | 'body' | 'small' | 'tiny' | 'num'; color?: string; center?: boolean; style?: StyleProp<TextStyle> }
const TXT: Record<NonNullable<TxtProps['v']>, TextStyle> = {
  title: { fontFamily: F.displayBold, fontSize: 26, letterSpacing: -0.2 },
  h2: { fontFamily: F.displayBold, fontSize: 22 },
  h3: { fontFamily: F.display, fontSize: 17 },
  body: { fontFamily: F.body, fontSize: 14.5 },
  small: { fontFamily: F.body, fontSize: 12 },
  tiny: { fontFamily: F.bodyHeavy, fontSize: 10.5 },
  num: { fontFamily: F.display, fontSize: 15 },
}
export function Txt({ v = 'body', color, center, style, ...rest }: TxtProps) {
  useDark()
  return <Text {...rest} style={[TXT[v], { color: color ?? C.ink }, center && { textAlign: 'center' }, style]} />
}

/* ---------- screen + backdrop ---------- */
export function Screen({ backdrop = 'sky', children, edges = ['top'], padded = true, style }: PropsWithChildren<{ backdrop?: Backdrop; edges?: ('top' | 'bottom')[]; padded?: boolean; style?: StyleProp<ViewStyle> }>) {
  useDark()
  return (
    <View style={{ flex: 1, backgroundColor: BACKDROPS[backdrop].base }}>
      <BackdropBlobs backdrop={backdrop} />
      <SafeAreaView edges={edges} style={[{ flex: 1 }, padded && { paddingHorizontal: 16 }, style]}>
        {children}
      </SafeAreaView>
    </View>
  )
}
export const isDark = (b: Backdrop) => DARK_BACKDROPS.includes(b)

function BackdropBlobs({ backdrop }: { backdrop: Backdrop }) {
  const themeDark = useDark()
  const { width: w, height: h } = useWindowDimensions()
  const [a, b, c, d] = BACKDROPS[backdrop].blobs
  const spots: [string, number, number, number, number][] = [
    [a, 0.12 * w, 0.06 * h, 0.75 * w, 0.32 * h],
    [b, 0.92 * w, 0.22 * h, 0.7 * w, 0.32 * h],
    [c, 0.5 * w, 0.98 * h, 0.9 * w, 0.4 * h],
    [d, 0.85 * w, 0.72 * h, 0.75 * w, 0.42 * h],
  ]
  return (
    <Svg style={StyleSheet.absoluteFill} width={w} height={h}>
      <Defs>
        {spots.map(([col], i) => (
          <RadialGradient key={i} id={`g${i}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={col} stopOpacity={isDark(backdrop) || themeDark ? 0.75 : 1} />
            <Stop offset="1" stopColor={col} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {spots.map(([, cx, cy, rx, ry], i) => <Ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#g${i})`} />)}
    </Svg>
  )
}

/* ---------- glass panel (information surface: flat, no depth) ---------- */
export function Panel({ children, style, dark, tint, onPress }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; dark?: boolean; tint?: [string, string]; onPress?: () => void }>) {
  const themeDark = useDark()
  const colors: [string, string] = tint ?? (dark ? ['rgba(255,255,255,0.11)', 'rgba(255,255,255,0.04)'] : [C.glassTop, C.glassBottom])
  const body = (
    <View style={[S.panel, themeDark && S.panelDark, themeDark && !dark && !tint && { borderColor: C.glassEdge }, dark && S.panelDark, style]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 22 }]} />
      <LinearGradient colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0)']} style={[S.sheen, (dark || themeDark) && { opacity: dark ? 0.25 : 0.12 }]} pointerEvents="none" />
      {children}
    </View>
  )
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => pressed && { transform: [{ scale: 0.99 }] }}>{body}</Pressable> : body
}

/* ---------- one button system: actions are raised jelly ---------- */
type BtnSize = 'lg' | 'md' | 'sm' | 'xs'
export function Btn({
  label, icon, img, tone = 'violet', size = 'md', onPress, disabled, loading, full, style, column, a11y,
}: { label?: string; a11y?: string; icon?: IconName; img?: GameIconName; tone?: Tone; size?: BtnSize; onPress?: () => void; disabled?: boolean; loading?: boolean; full?: boolean; style?: StyleProp<ViewStyle>; column?: boolean }) {
  useDark()
  const t = TONES[tone]
  const [down, setDown] = useState(false)
  const H = { lg: 58, md: 48, sm: 36, xs: 28 }[size]
  const R = { lg: 20, md: 17, sm: 13, xs: 10 }[size]
  const depth = { lg: 5, md: 5, sm: 4, xs: 3 }[size]
  const fs = { lg: 19, md: 17, sm: 14.5, xs: 12.5 }[size]
  const iconOnly = !label && (!!icon || !!img)
  const off = disabled || loading
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label ?? (icon === 'back' ? i18n.t('common.back') : undefined)}
      disabled={off}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {})
        onPress?.()
      }}
      style={[full && { alignSelf: 'stretch' }, style, { opacity: off ? 0.55 : 1 }]}
    >
      <View style={{ borderRadius: R, backgroundColor: t.edge, paddingBottom: down ? 1 : depth, marginTop: down ? depth - 1 : 0, boxShadow: `0 10px 18px -8px ${t.glow}` }}>
        <LinearGradient
          colors={[t.a, t.b]}
          locations={[0, 0.8]}
          style={[
            { height: column ? 112 : H, minWidth: iconOnly ? H : undefined, borderRadius: R, paddingHorizontal: iconOnly ? 0 : size === 'xs' ? 11 : 18, alignItems: 'center', justifyContent: 'center', flexDirection: column ? 'column' : 'row', gap: column ? 4 : 8 },
          ]}
        >
          <LinearGradient colors={['rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']} style={[S.btnGloss, { borderTopLeftRadius: R, borderTopRightRadius: R }]} pointerEvents="none" />
          {loading ? <ActivityIndicator color={t.text} /> : img ? <GameIcon name={img} size={column ? 44 : iconOnly ? (size === 'lg' ? 38 : size === 'md' ? 32 : 24) : size === 'xs' ? 18 : 26} /> : icon ? <Icon name={icon} size={column ? 32 : iconOnly ? (size === 'lg' ? 26 : 21) : 20} color={t.text} stroke={column ? 3 : 2.4} /> : null}
          {label ? <Text style={{ fontFamily: F.display, fontSize: column ? 21 : fs, color: t.text }} numberOfLines={1}>{label}</Text> : null}
        </LinearGradient>
      </View>
    </Pressable>
  )
}

/* ---------- small pieces ---------- */
export function Chip({ children, tone = 'glass', icon, style }: PropsWithChildren<{ tone?: 'glass' | 'violet' | 'up' | 'down' | 'gold' | 'dark'; icon?: IconName; style?: StyleProp<ViewStyle> }>) {
  const themeDark = useDark()
  const map = {
    glass: [C.chip, C.ink],
    violet: [themeDark ? 'rgba(139,120,238,0.2)' : 'rgba(88,68,200,0.12)', C.violet3],
    up: ['rgba(35,156,118,0.14)', C.mint3],
    down: ['rgba(217,95,80,0.13)', C.coral3],
    gold: ['rgba(233,164,50,0.18)', C.gold3],
    dark: ['rgba(255,255,255,0.08)', '#d9cff7'],
  }
  const [bg, fg] = map[tone]
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: bg, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, alignSelf: 'flex-start' }, style]}>
      {icon && <Icon name={icon} size={14} color={fg} />}
      <Text style={{ fontFamily: F.bodyHeavy, fontSize: 12, color: fg }}>{children}</Text>
    </View>
  )
}
export function Change({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined || Number.isNaN(value)) return <Chip>—</Chip>
  return <Chip tone={value >= 0 ? 'up' : 'down'}>{`${value >= 0 ? '+' : ''}${value.toFixed(2)}%`}</Chip>
}
export function Badge({ n }: { n: number }) {
  if (!n) return null
  return (
    <View style={S.badge}>
      <Text style={{ color: '#fff', fontFamily: F.bodyBlack, fontSize: 11 }}>{n}</Text>
    </View>
  )
}
const SOLANA_LOGO = 'https://coin-images.coingecko.com/coins/images/4128/large/solana.png'
/** Token logo; `chain` adds a small Solana badge in the corner (as wallets do), hidden for native SOL. */
export function TokenLogo({ uri, symbol, size = 36, chain = false }: { uri?: string | null; symbol: string; size?: number; chain?: boolean }) {
  const logo = uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.tint }} contentFit="cover" transition={150} />
  ) : (
    <LinearGradient colors={['#b9aef0', '#6f5fd0']} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontFamily: F.display, fontSize: size * 0.38 }}>{symbol.slice(0, 2).toUpperCase()}</Text>
    </LinearGradient>
  )
  if (!chain || symbol === 'SOL') return logo
  const b = Math.max(12, Math.round(size * 0.42))
  return (
    <View style={{ width: size, height: size }}>
      {logo}
      <View style={{ position: 'absolute', right: -3, bottom: -3, width: b, height: b, borderRadius: b / 2, backgroundColor: '#1b1634', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        <Image source={{ uri: SOLANA_LOGO }} style={{ width: b - 4, height: b - 4, borderRadius: (b - 4) / 2 }} contentFit="cover" />
      </View>
    </View>
  )
}
export function Sparkline({ data, up, width = 58, height = 24 }: { data?: number[]; up: boolean; width?: number; height?: number }) {
  if (!data || data.length < 2) return <View style={{ width, height }} />
  const mn = Math.min(...data), mx = Math.max(...data), r = mx - mn || 1
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - mn) / r) * (height - 4)).toFixed(1)}`).join(' ')
  return (
    <Svg width={width} height={height}>
      <Polyline points={pts} fill="none" stroke={up ? C.mint2 : C.coral2} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  )
}
export function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  useDark()
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={() => onChange(!on)} hitSlop={8}>
      <LinearGradient colors={on ? [C.violet1, C.violet2] : [C.tintStrong, C.tintStrong]} style={{ width: 44, height: 26, borderRadius: 99, padding: 3 }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', marginLeft: on ? 18 : 0, boxShadow: '0 2px 4px rgba(0,0,0,0.25)' }} />
      </LinearGradient>
    </Pressable>
  )
}
export function Row({ children, style, gap = 10 }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; gap?: number }>) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>
}
export function Divider() {
  useDark()
  return <View style={{ height: 1, backgroundColor: C.line }} />
}
export function SectionHead({ title, action, onAction, dark }: { title: string; action?: string; onAction?: () => void; dark?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginHorizontal: 4, marginTop: 4 }}>
      <Txt v="h3" color={dark ? '#fff' : C.ink}>{title}</Txt>
      {action ? <Pressable onPress={onAction} hitSlop={8}><Txt v="small" color={C.violet2}>{action}</Txt></Pressable> : null}
    </Row>
  )
}
export function Header({ title, onBack, right, dark }: { title: string; onBack?: () => void; right?: ReactNode; dark?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: 6, marginBottom: 6, minHeight: 48 }}>
      {onBack ? <Btn icon="back" tone={dark ? 'glassDark' : 'glass'} size="md" onPress={onBack} /> : <View style={{ width: 0 }} />}
      <Txt v="title" color={dark ? '#fff' : C.ink} style={{ flex: 1, marginLeft: onBack ? 12 : 0 }}>{title}</Txt>
      {right ?? null}
    </Row>
  )
}
export function Empty({ icon = 'sparkle', title, body, action }: { icon?: IconName; title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', padding: 24, gap: 8 }}>
      <Icon name={icon} size={30} color={C.violet2} />
      <Txt v="h3" center>{title}</Txt>
      {body ? <Txt v="small" color={C.muted} center>{body}</Txt> : null}
      {action}
    </View>
  )
}
const CG_URL = 'https://www.coingecko.com/en/api?utm_source=kibo&utm_medium=referral'
const GT_URL = 'https://www.geckoterminal.com?utm_source=kibo&utm_medium=referral'
/**
 * Data attribution, worded per CoinGecko's attribution guide and linked to the source:
 * 'price' = "Price data by CoinGecko", 'onchain' = "On-chain data provided by GeckoTerminal" (pools, OHLCV, token security).
 * Place it right below the data it covers.
 */
export function Attribution({ dark, source = 'price', align = 'center' }: { dark?: boolean; source?: 'price' | 'onchain'; align?: 'center' | 'left' }) {
  const label = i18n.t(source === 'price' ? 'common.dataBy' : 'common.dataByGt')
  return (
    <Pressable onPress={() => Linking.openURL(source === 'price' ? CG_URL : GT_URL).catch(() => {})} hitSlop={6} accessibilityRole="link" accessibilityLabel={label} style={{ alignSelf: align === 'center' ? 'center' : 'flex-start', marginTop: 4 }}>
      <Txt v="tiny" color={dark ? C.nightMuted : C.muted} style={{ textDecorationLine: 'underline' }}>{label}</Txt>
    </Pressable>
  )
}

const S = StyleSheet.create({
  panel: { borderRadius: 22, overflow: 'hidden', padding: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.75)', boxShadow: '0 12px 28px -16px rgba(70,40,140,0.35)' },
  panelDark: { borderColor: 'rgba(255,255,255,0.12)', boxShadow: '0 18px 40px -20px rgba(0,0,0,0.6)' },
  sheen: { position: 'absolute', left: 0, right: 0, top: 0, height: '45%' },
  btnGloss: { position: 'absolute', left: 1, right: 1, top: 1, height: '48%' },
  badge: { position: 'absolute', top: -7, right: -7, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: '#e05545', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', zIndex: 3 },
})
