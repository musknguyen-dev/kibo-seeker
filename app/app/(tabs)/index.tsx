import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboAction, KiboMood, KiboView } from '@/components/kibo/kibo-view'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { FOOD_COLOR, FoodSheet, XpSheet } from '@/components/stat-sheets'
import { Icon, IconName } from '@/components/ui/icon'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Attribution, Badge, Btn, Change, Panel, Row, Screen, SectionHead, Toggle, TokenLogo, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { amount, pct, usd } from '@/lib/format'
import { PricedHolding, useMe, usePortfolio } from '@/lib/hooks'
import { usePrefs } from '@/lib/prefs'
import { useDark } from '@/lib/theme-mode'
import { clusterKind } from '@/lib/solana/tokens'
import { saveWidgetSnapshot } from '@/widgets/kibo-widget'
import { NetworkPill, NetworkSheet } from '@/components/network-sheet'
import { PortfolioChart } from '@/components/portfolio-chart'
import { useUnread } from '@/lib/notifications'

const COLORS = ['#8a5cf0', '#3d7fd0', '#2aa38c', '#e5a33a', '#b08a64', '#6fb79a', '#d06f9a']

function moodFrom(change: number, total: number): KiboMood {
  if (total === 0) return 'sleepy'
  if (change > 3) return 'celebrate'
  if (change > 0) return 'happy'
  if (change < -8) return 'sad'
  return 'happy'
}

export default function Home() {
  const { t } = useTranslation()
  const dark = useDark()
  const { chain } = useSeekerWallet()
  const p = usePortfolio()
  const me = useMe()
  const prefs = usePrefs()
  const scroll = useRef<any>(null)
  const [tokensY, setTokensY] = useState(0)
  const net = clusterKind(chain)
  const level = me.data?.pet?.level ?? 1
  const xp = me.data?.pet?.xp ?? 0
  const xpNext = me.data?.pet?.xpForNext ?? 100
  const foodPct = me.data?.pet?.food?.pct ?? 50
  const foodState = me.data?.pet?.food?.state ?? 'ok'
  const [sheet, setSheet] = useState<'food' | 'xp' | null>(null)
  const [netSheet, setNetSheet] = useState(false)
  const rebate = me.data?.rebateTier ?? 0
  const mood = moodFrom(p.change, p.total)
  const showChart = p.total > 0 && p.all.some((h) => (h.spark?.length ?? 0) > 1) // the chart header carries the % change
  const speechPct = p.total > 0 && Math.abs(p.change) > 0.05 ? pct(p.change, 1) : null // highlighted in green (up) / red (down)
  const speech = p.total === 0 ? t('home.empty', { net: net === 'devnet' ? t('common.devnet') : t('common.mainnet') }) : p.change > 0.05 ? t('home.up', { pct: pct(p.change, 1) }) : p.change < -0.05 ? t('home.down', { pct: pct(p.change, 1) }) : t('home.flat')
  // Playing with Kibo: its answer replaces the bubble for a moment
  const [say, setSay] = useState<string | null>(null)
  const sayTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onKibo = useCallback(
    (a: KiboAction) => {
      setSay(t(`kibo.${a}.${'abc'[Math.floor(Math.random() * 3)]}`))
      if (sayTimer.current) clearTimeout(sayTimer.current)
      sayTimer.current = setTimeout(() => setSay(null), a === 'pet' ? 4000 : 2800)
      if (!usePrefs.getState().kiboPlayed) usePrefs.getState().set({ kiboPlayed: true })
    },
    [t],
  )
  useEffect(() => () => { if (sayTimer.current) clearTimeout(sayTimer.current) }, [])
  // Kibo only renders while you can see it: Home focused and the stage not scrolled away
  const [focused, setFocused] = useState(true)
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false) }, []))
  const [stageHidden, setStageHidden] = useState(false)

  useEffect(() => {
    if (p.loading) return
    saveWidgetSnapshot({ total: usd(p.total), change: p.change, level, name: me.data?.pet?.name?.replace(/^Kibo · /, '') ?? 'Kibo', at: Date.now() }).catch(() => {})
  }, [p.loading, p.total, p.change, level, me.data?.pet?.name])

  return (
    <Screen backdrop="sky">
      {/* HUD */}
      <Row style={{ marginTop: 6 }} gap={8}>
        <Panel style={{ padding: 5, paddingRight: 12, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 8 }} onPress={() => router.push('/(tabs)/profile')}>
          <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: C.gold2 }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.violet2, alignItems: 'center', justifyContent: 'center' }}>
              <Txt style={{ fontFamily: F.display, color: '#fff', fontSize: 14 }}>{level}</Txt>
            </View>
          </View>
          <Txt v="body">{me.data?.pet?.name?.replace(/^Kibo · /, '') ?? 'Kibo'}</Txt>
        </Panel>
        <Panel style={{ paddingVertical: 9, paddingHorizontal: 13, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <GameIcon name="bites" size={22} />
          <Txt v="num">{(me.data?.bites ?? 0).toLocaleString('en-US')}</Txt>
        </Panel>
        <View style={{ flex: 1 }} />
        <Btn img="scan" tone="glass" a11y={t('home.scan')} onPress={() => router.push('/scan')} />
        <BellBtn />
      </Row>

      <ScrollView
        ref={scroll}
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 140, gap: 12 }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={64}
        onScroll={(e) => {
          const hidden = e.nativeEvent.contentOffset.y > 330
          if (hidden !== stageHidden) setStageHidden(hidden)
        }}
        refreshControl={<RefreshControl refreshing={p.isRefetching} onRefresh={() => { p.refetch(); me.refetch() }} />}
      >
        {/* Kibo stage */}
        <View style={{ height: 330, marginHorizontal: -16 }}>
          <View style={{ position: 'absolute', top: 8, alignSelf: 'center', zIndex: 3, backgroundColor: dark ? C.surface : 'rgba(255,255,255,0.9)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, maxWidth: '62%' }}>
            {say ? <Txt v="small" center>{say}</Txt> : <SpeechLine text={speech} hl={speechPct} color={p.change > 0 ? C.rise : C.fall} />}
          </View>
          <View style={{ position: 'absolute', left: 16, top: 64, zIndex: 3, gap: 26 }}>
            <SideBtn icon="quests" label={t('home.quests')} onPress={() => router.push('/quests')} />
            <SideBtn icon="rewards" label={t('home.rewards')} onPress={() => router.push('/rewards')} />
          </View>
          <View style={{ position: 'absolute', right: 16, top: 64, zIndex: 3, gap: 26 }}>
            <SideBtn icon="outfit" label={t('outfit.homeLabel')} onPress={() => router.push('/outfit')} />
            <SideBtn icon="benefits" label={t('home.benefits')} onPress={() => router.push('/benefits')} />
          </View>
          <KiboView mood={mood} pedestal={dark ? 'night' : 'light'} style={{ flex: 1 }} onAction={onKibo} paused={!focused || stageHidden} a11yLabel={t('kibo.a11y')} />
          {!prefs.kiboPlayed && (
            <View pointerEvents="none" style={{ position: 'absolute', bottom: 6, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 99, backgroundColor: dark ? C.surface : 'rgba(255,255,255,0.85)' }}>
              <Icon name="heart" size={13} color="#ff6f9f" fill="#ff8fb5" stroke={1.6} />
              <Txt v="tiny" color={C.muted}>{t('kibo.hint')}</Txt>
            </View>
          )}
        </View>

        {/* stats: tap either bar to learn how it grows and what it does */}
        <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 }}>
          <Pressable style={{ flex: 1 }} onPress={() => setSheet('food')} accessibilityRole="button" accessibilityLabel={t('home.foodA11y')} hitSlop={6}>
            <Row gap={6}>
              <GameIcon name="food" size={32} />
              <View style={{ flex: 1, height: 12, borderRadius: 99, backgroundColor: C.tintStrong, overflow: 'hidden' }}>
                <View style={{ width: `${Math.max(4, foodPct)}%`, height: '100%', borderRadius: 99, backgroundColor: foodState === 'hungry' ? C.coral2 : FOOD_COLOR }} />
              </View>
              <Txt v="tiny" color={foodState === 'hungry' ? C.coral3 : C.muted}>{`${foodPct}%`}</Txt>
            </Row>
          </Pressable>
          <Pressable style={{ flex: 1 }} onPress={() => setSheet('xp')} accessibilityRole="button" accessibilityLabel={t('home.xpA11y')} hitSlop={6}>
            <Row gap={6}>
              <GameIcon name="xp" size={32} />
              <View style={{ flex: 1, height: 12, borderRadius: 99, backgroundColor: C.tintStrong, overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(Math.max(0.04, Math.min(1, xp / Math.max(1, xpNext))) * 100)}%`, height: '100%', borderRadius: 99, backgroundColor: C.gold2 }} />
              </View>
              <Txt v="tiny" color={C.muted}>{`${xp}/${xpNext}`}</Txt>
            </Row>
          </Pressable>
        </Panel>
        <FoodSheet me={me.data} visible={sheet === 'food'} onClose={() => setSheet(null)} />
        <XpSheet me={me.data} visible={sheet === 'xp'} onClose={() => setSheet(null)} />

        {me.data?.pet?.canLevelUp && <Btn size="lg" full tone="gold" img="xp" label={t('home.levelUpReady')} onPress={() => router.push('/level-up')} />}
        {me.data && !me.data.pet?.hatched && <Btn size="md" full tone="glass" img="evolve" label={t('home.hatchNft')} onPress={() => router.push('/hatch')} />}

        {/* wallet card */}
        <Panel>
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Row gap={8}>
                <Txt v="small" color={C.muted}>{t('home.wallet')}</Txt>
                <NetworkPill onPress={() => setNetSheet(true)} />
              </Row>
              <Txt style={{ fontFamily: F.display, fontSize: 26 }}>{p.loading ? '…' : usd(p.total)}</Txt>
            </View>
            {showChart ? null : <Change value={p.total ? p.change : null} />}
          </Row>
          {showChart ? <><PortfolioChart holdings={p.all} change24h={p.change} /><Attribution align="left" /></> : null}
          <Pressable onPress={() => scroll.current?.scrollTo({ y: tokensY - 8, animated: true })} accessibilityRole="button" accessibilityLabel={t('home.yourTokens')}>
          <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
            <Row gap={0}>
              {p.visible.slice(0, 4).map((h, i) => (
                <View key={h.mint} style={{ marginLeft: i ? -6 : 0, borderRadius: 12, borderWidth: 1.5, borderColor: C.surface }}><TokenLogo uri={h.logo} symbol={h.symbol} size={22} /></View>
              ))}
              <Txt v="small" color={C.muted} style={{ marginLeft: 6 }}>{t('home.tokens', { count: p.all.length })}</Txt>
            </Row>
            <Row gap={2}><Txt v="small" color={C.violet2}>{t('home.yourTokens')}</Txt><Icon name="chevd" size={15} color={C.violet2} /></Row>
          </Row>
          </Pressable>
        </Panel>

        {/* quick actions */}
        <Row gap={10}>
          <Btn style={{ flex: 1 }} full tone="glass" img="send" label={t('home.send')} onPress={() => router.push('/send')} />
          <Btn style={{ flex: 1 }} full tone="glass" img="receive" label={t('home.receive')} onPress={() => router.push('/receive')} />
          <Btn style={{ flex: 1 }} full tone="glass" img="swap" label={t('home.swap')} onPress={() => router.push('/swap')} />
        </Row>

        {/* tokens */}
        <View onLayout={(e) => setTokensY(e.nativeEvent.layout.y)} style={{ gap: 10 }}>
          <SectionHead title={t('home.yourTokens')} />
          {p.total > 0 && (
            <Panel>
              <View style={{ flexDirection: 'row', height: 12, borderRadius: 99, overflow: 'hidden', gap: 2 }}>
                {p.visible.filter((h) => h.usd > 0).map((h, i) => <View key={h.mint} style={{ flex: h.usd, backgroundColor: COLORS[i % COLORS.length] }} />)}
              </View>
              <Row style={{ flexWrap: 'wrap', marginTop: 9 }} gap={12}>
                {p.visible.filter((h) => h.usd > 0).map((h, i) => (
                  <Row key={h.mint} gap={5}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS[i % COLORS.length] }} /><Txt v="small" color={C.muted}>{`${h.symbol} ${((h.usd / p.total) * 100).toFixed(0)}%`}</Txt></Row>
                ))}
              </Row>
            </Panel>
          )}
          <Panel style={{ paddingVertical: 2 }}>
            {p.visible.map((h, i) => <HoldingRow key={h.mint} h={h} last={i === p.visible.length - 1} />)}
            {p.loading && <Txt v="small" color={C.muted} style={{ padding: 12 }}>{t('common.loading')}</Txt>}
          </Panel>
          <Panel style={{ paddingVertical: 10 }}>
            <Row>
              <Icon name="eye" size={19} color={C.violet2} />
              <Txt style={{ flex: 1 }}>{t('home.hideSmall')}</Txt>
              {p.hidden > 0 && <Txt v="small" color={C.muted}>{t('home.hidden', { n: p.hidden })}</Txt>}
              <Toggle on={prefs.hideSmall} onChange={(v) => prefs.set({ hideSmall: v })} />
            </Row>
          </Panel>
          {net === 'devnet' && <Txt v="tiny" color={C.muted} center>{t('home.pricedAs')}</Txt>}
          <Attribution />
        </View>
      </ScrollView>
      <NetworkSheet visible={netSheet} onClose={() => setNetSheet(false)} />
    </Screen>
  )
}

function SideBtn({ icon, label, onPress, badge = 0 }: { icon: GameIconName; label: string; onPress: () => void; badge?: number }) {
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <View><Btn img={icon} tone="glass" size="lg" a11y={label} onPress={onPress} /><Badge n={badge} /></View>
      <Pressable onPress={onPress} hitSlop={8} importantForAccessibility="no"><Txt v="tiny">{label}</Txt></Pressable>
    </View>
  )
}

function HoldingRow({ h, last }: { h: PricedHolding; last: boolean }) {
  const { t } = useTranslation()
  return (
    <Pressable onPress={() => router.push({ pathname: '/token/[id]', params: { id: h.mint, cg: h.coingeckoId ?? '' } })}>
      <Row style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }} gap={12}>
        <TokenLogo uri={h.logo} symbol={h.symbol} size={38} chain />
        <View style={{ flex: 1 }}>
          <Txt numberOfLines={1}>{h.name}</Txt>
          <Txt v="small" color={C.muted}>{amount(h.ui, h.symbol)}{h.verified ? '' : ` · ${t('home.unverified')}`}</Txt>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 3 }}>
          <Txt v="num">{h.price ? usd(h.usd) : '—'}</Txt>
          <Change value={h.change24h} />
        </View>
      </Row>
    </Pressable>
  )
}

/** Bell in the HUD: opens the notification inbox, red count for unread items (capped at 9+). */
function BellBtn() {
  const { t } = useTranslation()
  const unread = useUnread()
  return (
    <View>
      <Btn img="bell" tone="glass" a11y={unread ? t('notifs.bellA11y', { count: unread }) : t('home.notifications')} onPress={() => router.push('/notifications')} />
      {unread ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: -5, right: -5, minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: '#e05545', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.surface }}>
          <Txt style={{ color: '#fff', fontFamily: F.bodyBlack, fontSize: 11, lineHeight: 14 }}>{unread > 9 ? '9+' : String(unread)}</Txt>
        </View>
      ) : null}
    </View>
  )
}

/** Kibo's speech line with the % change picked out in colour (green when up, red when down). */
function SpeechLine({ text, hl, color }: { text: string; hl: string | null; color: string }) {
  const at = hl ? text.indexOf(hl) : -1
  if (!hl || at < 0) return <Txt v="small" center>{text}</Txt>
  return (
    <Txt v="small" center>
      {text.slice(0, at)}
      <Txt v="small" color={color} style={{ fontFamily: F.bodyBlack }}>{hl}</Txt>
      {text.slice(at + hl.length)}
    </Txt>
  )
}
