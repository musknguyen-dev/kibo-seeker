import { router, useFocusEffect } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { useCallback, useMemo, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboAction, KiboView } from '@/components/kibo/kibo-view'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Attribution, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { pct } from '@/lib/format'
import { useActivity, useMarkets, useMe, usePortfolio } from '@/lib/hooks'
import { dayPart, DayPart, marketBrief, walletCheckup, weeklyDigest } from '@/lib/kibo-insights'
import { useDark } from '@/lib/theme-mode'
import { useAlerts } from '@/lib/alerts'

// Kibo's home: Kibo's room on top (window follows the time of day), Kibo's upper body peeking over the
// list of things it can do for you. Assistant features read live data; "play" features link to the games.

type Room = { wall: [string, string]; sky: [string, string]; floor: string; rug: string; orb: string; stars: boolean }
const ROOMS: Record<DayPart, Room> = {
  morning: { wall: ['#fde8dc', '#f3dcf3'], sky: ['#9ed6ff', '#fff0c4'], floor: '#e9cfe6', rug: '#f7b9cf', orb: '#ffd25a', stars: false },
  afternoon: { wall: ['#e8e2ff', '#f6e8ff'], sky: ['#6fbaff', '#d9efff'], floor: '#d8ccf3', rug: '#c7b4ff', orb: '#fff3b0', stars: false },
  evening: { wall: ['#f6d3e4', '#d7c6f1'], sky: ['#ff9d86', '#6a5acd'], floor: '#cdb4e4', rug: '#f19ab9', orb: '#ffcf8a', stars: false },
  night: { wall: ['#2b2453', '#1c1738'], sky: ['#0c1838', '#2a3274'], floor: '#231d45', rug: '#3b2f74', orb: '#f3f1ff', stars: true },
}

type Feature = { key: string; icon: GameIconName; title: string; sub: string; go?: () => void; soon?: boolean; tint: string }

export default function KiboHome() {
  const { t } = useTranslation()
  const dark = useDark()
  const me = useMe()
  const p = usePortfolio()
  const markets = useMarkets()
  const activity = useActivity()
  const [focused, setFocused] = useState(true)
  const [hidden, setHidden] = useState(false)
  const [say, setSay] = useState<string | null>(null)
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false) }, []))

  const part = dayPart()
  const room = ROOMS[dark ? 'night' : part]
  const name = me.data?.pet?.name?.replace(/^Kibo · /, '') ?? 'Kibo'
  const brief = useMemo(() => marketBrief(markets.data ?? []), [markets.data])
  const sol = p.all.find((h) => h.mint === 'SOL')
  const check = useMemo(
    () => walletCheckup(p.all.map((h) => ({ symbol: h.symbol, usd: h.usd, verified: h.verified, mint: h.mint, change24h: h.change24h })), p.change, sol?.ui),
    [p.all, p.change, sol?.ui],
  )
  const digest = useMemo(() => weeklyDigest(activity.data ?? []), [activity.data])
  const alertCount = useAlerts((st) => st.alerts.filter((a) => !a.firedAt).length)

  // greeting + one fresh insight
  const insight = brief?.sol
    ? t('kiboHome.sayMarket', { sym: 'SOL', pct: pct(brief.sol.price_change_percentage_24h ?? 0, 1) })
    : t('kiboHome.sayIdle')
  const greet = say ?? `${t(`kiboHome.hello.${part}`, { name })} ${insight}`

  const onKibo = (a: KiboAction) => setSay(t(`kiboHome.react.${a === 'pet' ? 'pet' : 'tap'}`))

  const assistant: Feature[] = [
    {
      key: 'brief', icon: 'explore', tint: '#3d7fd0', title: t('kiboHome.f.brief'),
      sub: brief ? t(`kiboHome.f.briefSub.${brief.mood}`, { pct: pct(brief.avg, 1) }) : t('kiboHome.f.briefLoading'),
      go: () => router.push('/kibo-brief'),
    },
    {
      key: 'checkup', icon: 'shield', tint: '#2aa38c', title: t('kiboHome.f.checkup'),
      sub: check.grade === 'empty' ? t('kiboHome.f.checkupEmpty') : t('kiboHome.f.checkupSub', { n: check.score, grade: t(`kiboHome.grade.${check.grade}`) }),
      go: () => router.push('/kibo-checkup'),
    },
    {
      key: 'digest', icon: 'book', tint: '#e5a33a', title: t('kiboHome.f.digest'),
      sub: digest.quiet ? t('kiboHome.f.digestQuiet') : t('kiboHome.f.digestSub', { count: digest.count }),
      go: () => router.push('/kibo-digest'),
    },
    { key: 'scan', icon: 'scan', tint: '#8a5cf0', title: t('kiboHome.f.scan'), sub: t('kiboHome.f.scanSub'), go: () => router.push('/scan') },
    { key: 'alerts', icon: 'bell', tint: '#d06f9a', title: t('kiboHome.f.alerts'), sub: alertCount ? t('kiboHome.f.alertsSubN', { count: alertCount }) : t('kiboHome.f.alertsSub'), go: () => router.push('/alerts') },
  ]
  const play: Feature[] = [
    { key: 'outfit', icon: 'outfit', tint: '#f0a81e', title: t('kiboHome.f.outfit'), sub: t('kiboHome.f.outfitSub'), go: () => router.push('/outfit') },
    { key: 'candle', icon: 'candle', tint: '#6fb79a', title: t('kiboHome.f.candle'), sub: t('kiboHome.f.candleSub'), go: () => router.push('/candle') },
    { key: 'quests', icon: 'quests', tint: '#b08a64', title: t('kiboHome.f.quests'), sub: t('kiboHome.f.questsSub'), go: () => router.push('/quests') },
  ]

  return (
    <Screen backdrop="sky" padded={false}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={64}
        onScroll={(e) => {
          const h = e.nativeEvent.contentOffset.y > 300
          if (h !== hidden) setHidden(h)
        }}
      >
        {/* Kibo's room */}
        <View style={{ height: 340, overflow: 'hidden' }}>
          <LinearGradient colors={room.wall} style={{ position: 'absolute', inset: 0 }} />
          {/* window */}
          <View style={{ position: 'absolute', left: 22, top: 26, width: 118, height: 108, borderRadius: 18, borderWidth: 6, borderColor: dark || part === 'night' ? '#4a3f86' : '#ffffff', overflow: 'hidden', boxShadow: '0 8px 18px -10px rgba(60,30,120,0.5)' }}>
            <LinearGradient colors={room.sky} style={{ position: 'absolute', inset: 0 }} />
            <View style={{ position: 'absolute', right: 14, top: 12, width: 26, height: 26, borderRadius: 13, backgroundColor: room.orb, boxShadow: `0 0 18px ${room.orb}` }} />
            {room.stars
              ? [[12, 16], [30, 40], [58, 14], [20, 62], [70, 52], [48, 70]].map(([x, y], i) => (
                  <View key={i} style={{ position: 'absolute', left: x, top: y, width: i % 2 ? 2 : 3, height: i % 2 ? 2 : 3, borderRadius: 2, backgroundColor: '#fff', opacity: 0.85 }} />
                ))
              : [[10, 58, 40], [46, 70, 52]].map(([x, y, w], i) => (
                  <View key={i} style={{ position: 'absolute', left: x, top: y, width: w, height: 14, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.85)' }} />
                ))}
            <View style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 5, marginLeft: -2.5, backgroundColor: dark || part === 'night' ? '#4a3f86' : '#ffffff' }} />
            <View style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 5, marginTop: -2.5, backgroundColor: dark || part === 'night' ? '#4a3f86' : '#ffffff' }} />
          </View>
          {/* shelf with Kibo's things */}
          <View style={{ position: 'absolute', right: 22, top: 112, width: 120, alignItems: 'center' }}>
            <Row gap={6} style={{ alignItems: 'flex-end' }}>
              <GameIcon name="ranks" size={34} />
              <GameIcon name="book" size={30} />
              <GameIcon name="egg" size={30} />
            </Row>
            <View style={{ width: 120, height: 8, borderRadius: 4, backgroundColor: dark || part === 'night' ? '#4a3f86' : '#c9a982', marginTop: 2 }} />
          </View>
          {/* floor + rug */}
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 70, backgroundColor: room.floor }} />
          <View style={{ position: 'absolute', alignSelf: 'center', bottom: 12, width: 300, height: 64, borderRadius: 150, backgroundColor: room.rug, opacity: 0.7 }} />
          {/* Kibo, upper body */}
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 270 }}>
            <KiboView framing="bust" mood={check.grade === 'great' ? 'love' : p.change > 3 ? 'joy' : 'happy'} style={{ flex: 1 }} onAction={onKibo} paused={!focused || hidden} a11yLabel={t('kibo.a11y')} />
          </View>
          {/* speech */}
          <View pointerEvents="none" style={{ position: 'absolute', top: 18, left: 150, right: 18 }}>
            <View style={{ alignSelf: 'flex-end', maxWidth: 220, backgroundColor: dark ? C.surface : 'rgba(255,255,255,0.95)', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 18, borderBottomRightRadius: 6 }}>
              <Txt v="small">{greet}</Txt>
            </View>
          </View>
        </View>

        {/* name + stats, sitting over Kibo's belly like a desk */}
        <View style={{ marginTop: -26, paddingHorizontal: 16, gap: 14 }}>
          <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Txt style={{ fontFamily: F.displayBold, fontSize: 20 }}>{t('kiboHome.title', { name })}</Txt>
              <Txt v="tiny" color={C.muted}>{t('kiboHome.subtitle')}</Txt>
            </View>
            <Stat icon="xp" value={`${t('kiboHome.lv')} ${me.data?.pet?.level ?? 1}`} />
            <Stat icon="food" value={`${me.data?.pet?.food?.pct ?? 50}%`} />
            <Stat icon="flame" value={`${me.data?.streak ?? 0}`} />
          </Panel>

          <Section title={t('kiboHome.assistant')} items={assistant} />
          <Section title={t('kiboHome.play')} items={play} />
          <Txt v="tiny" color={C.muted} center>{t('kiboHome.note')}</Txt>
          <Attribution />
        </View>
      </ScrollView>
    </Screen>
  )
}

function Stat({ icon, value }: { icon: GameIconName; value: string }) {
  return (
    <View style={{ alignItems: 'center', minWidth: 42 }}>
      <GameIcon name={icon} size={24} />
      <Txt v="tiny" style={{ fontFamily: F.bodyBlack }}>{value}</Txt>
    </View>
  )
}

function Section({ title, items }: { title: string; items: Feature[] }) {
  const { t } = useTranslation()
  const dark = useDark()
  return (
    <View style={{ gap: 8 }}>
      <Txt v="h3" style={{ marginLeft: 4 }}>{title}</Txt>
      <Panel style={{ paddingVertical: 4, paddingHorizontal: 0 }}>
        {items.map((f, i) => (
          <Pressable
            key={f.key}
            onPress={f.go}
            disabled={!f.go}
            accessibilityRole="button"
            accessibilityLabel={`${f.title}. ${f.sub}${f.soon ? `. ${t('kiboHome.soon')}` : ''}`}
            style={({ pressed }) => ({ opacity: f.soon ? 0.6 : pressed ? 0.7 : 1 })}
          >
            <Row gap={12} style={{ paddingVertical: 11, paddingHorizontal: 14, borderBottomWidth: i === items.length - 1 ? 0 : 1, borderColor: C.line }}>
              <View style={{ width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: `${f.tint}${dark ? '33' : '22'}` }}>
                <GameIcon name={f.icon} size={32} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Row gap={6}>
                  <Txt v="body" numberOfLines={1} style={{ flexShrink: 1 }}>{f.title}</Txt>
                  {f.soon ? (
                    <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 8, backgroundColor: C.tintStrong }}>
                      <Txt style={{ fontFamily: F.bodyBlack, fontSize: 10, color: C.muted }}>{t('kiboHome.soon')}</Txt>
                    </View>
                  ) : null}
                </Row>
                <Txt v="small" color={C.muted} numberOfLines={2}>{f.sub}</Txt>
              </View>
              {f.go ? <Icon name="chev" size={18} color={C.muted} /> : null}
            </Row>
          </Pressable>
        ))}
      </Panel>
    </View>
  )
}

