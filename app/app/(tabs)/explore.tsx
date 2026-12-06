import { useQuery } from '@tanstack/react-query'
import { isAddress } from '@solana/kit'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/icon'
import { Attribution, Btn, Change, Chip, Header, Panel, Row, Screen, SectionHead, Sparkline, TokenLogo, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { price, timeAgo, usd } from '@/lib/format'
import { useMarkets } from '@/lib/hooks'
import i18n from '@/i18n'
import { Coin, fetchNewPools, fetchTrendingPools, Pool } from '@/lib/market'
import { GachaSection } from '@/components/gacha/gacha-section'

export default function Explore() {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  const markets = useMarkets()
  const trending = useQuery({ queryKey: ['trending'], queryFn: fetchTrendingPools, staleTime: 120_000 })
  const fresh = useQuery({ queryKey: ['new-pools'], queryFn: fetchNewPools, staleTime: 120_000 })

  const list = useMemo(() => {
    const data = markets.data ?? []
    const s = q.trim().toLowerCase()
    return s ? data.filter((c) => c.name.toLowerCase().includes(s) || c.symbol.toLowerCase().includes(s)) : data
  }, [markets.data, q])

  function submitSearch() {
    const s = q.trim()
    if (isAddress(s)) router.push({ pathname: '/scan', params: { mint: s } })
  }

  return (
    <Screen backdrop="sky">
      <Header title={t('explore.title')} right={<Btn icon="star" tone="glass" a11y={t('explore.showAll')} onPress={() => setAll((v) => !v)} />} />
      <Panel style={{ paddingVertical: 4, paddingHorizontal: 12, borderRadius: 18 }}>
        <Row>
          <Icon name="search" size={18} color={C.muted} />
          <TextInput value={q} onChangeText={setQ} onSubmitEditing={submitSearch} placeholder={t('explore.search')} placeholderTextColor={C.muted} autoCapitalize="none" autoCorrect={false} style={{ flex: 1, fontFamily: F.body, fontSize: 14, color: C.ink, paddingVertical: 10 }} />
        </Row>
      </Panel>
      <ScrollView
        style={{ marginHorizontal: -16, marginTop: 12 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120, gap: 14 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={markets.isRefetching} onRefresh={() => { markets.refetch(); trending.refetch(); fresh.refetch() }} />}
      >
        <GachaSection />
        <View style={{ gap: 10 }}>
          <SectionHead title={t('explore.market')} action={all ? undefined : t('common.seeAll')} onAction={() => setAll(true)} />
          <Panel style={{ paddingVertical: 2 }}>
            {markets.isLoading && <Txt v="small" color={C.muted} style={{ padding: 12 }}>{t('common.loading')}</Txt>}
            {(all || q ? list : list.slice(0, 4)).map((c, i, arr) => <CoinRow key={c.id} c={c} last={i === arr.length - 1} />)}
          </Panel>
          <Attribution />
        </View>

        {!q && (
          <View style={{ gap: 10 }}>
            <SectionHead title={t('explore.trending')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginRight: -16 }} contentContainerStyle={{ gap: 10, paddingRight: 16 }}>
              {(trending.data ?? []).slice(0, 8).map((p, i) => <TrendCard key={p.id} p={p} rank={i + 1} />)}
              {trending.isLoading && <Txt v="small" color={C.muted}>{t('common.loading')}</Txt>}
            </ScrollView>
          </View>
        )}

        {!q && (
          <View style={{ gap: 10 }}>
            <SectionHead title={t('explore.newPools')} />
            <Panel style={{ paddingVertical: 2 }}>
              {(fresh.data ?? []).slice(0, 5).map((p, i, arr) => <NewPoolRow key={p.id} p={p} last={i === arr.length - 1} />)}
              {fresh.isLoading && <Txt v="small" color={C.muted} style={{ padding: 12 }}>{t('common.loading')}</Txt>}
            </Panel>
            <Attribution source="onchain" />
          </View>
        )}

        {!q && (
          <View style={{ gap: 10 }}>
            <SectionHead title={t('explore.soon')} />
            <Row gap={8}>{[t('explore.stocks'), t('explore.learn'), t('explore.leaderboard')].map((s) => <Chip key={s}>{s}</Chip>)}</Row>
          </View>
        )}
      </ScrollView>
    </Screen>
  )
}

function CoinRow({ c, last }: { c: Coin; last: boolean }) {
  const up = (c.price_change_percentage_24h ?? 0) >= 0
  const spark = c.sparkline_in_7d?.price?.filter((_, i) => i % 8 === 0)
  return (
    <Pressable onPress={() => router.push({ pathname: '/token/[id]', params: { id: c.id, cg: c.id } })}>
      <Row style={{ paddingVertical: 9, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }} gap={10}>
        <TokenLogo uri={c.image} symbol={c.symbol} size={34} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt numberOfLines={1}>{c.name}</Txt>
          <Txt v="tiny" color={C.muted}>{c.symbol.toUpperCase()}</Txt>
        </View>
        <Sparkline data={spark} up={up} />
        <View style={{ alignItems: 'flex-end', gap: 3, width: 92 }}>
          <Txt v="num">{price(c.current_price)}</Txt>
          <Change value={c.price_change_percentage_24h} />
        </View>
      </Row>
    </Pressable>
  )
}

function poolInfo(p: Pool) {
  const a = p.attributes ?? {}
  const ch = Number(a.price_change_percentage?.h24 ?? 0)
  const liq = Number(a.reserve_in_usd ?? 0)
  const created = a.pool_created_at ? Date.parse(a.pool_created_at) : 0
  const baseMint = String(p.relationships?.base_token?.data?.id ?? '').replace(/^solana_/, '')
  return { name: String(a.name ?? i18n.t('explore.pool')), ch, liq, created, baseMint, price: Number(a.base_token_price_usd ?? 0) }
}

function TrendCard({ p, rank }: { p: Pool; rank: number }) {
  const i = poolInfo(p)
  return (
    <Panel style={{ width: 130, borderRadius: 20, gap: 4 }} onPress={() => i.baseMint && router.push({ pathname: '/scan', params: { mint: i.baseMint } })}>
      <Txt v="tiny" color={C.muted} style={{ position: 'absolute', right: 10, top: 8 }}>{`#${rank}`}</Txt>
      <Txt v="h3" numberOfLines={1} style={{ marginRight: 18 }}>{i.name.split(' / ')[0]}</Txt>
      <Txt v="small" color={C.muted}>{price(i.price)}</Txt>
      <Change value={i.ch} />
    </Panel>
  )
}

function NewPoolRow({ p, last }: { p: Pool; last: boolean }) {
  const { t } = useTranslation()
  const i = poolInfo(p)
  const risky = i.liq < 20000
  return (
    <Pressable onPress={() => i.baseMint && router.push({ pathname: '/scan', params: { mint: i.baseMint } })}>
      <Row style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }} gap={10}>
        <TokenLogo symbol={i.name} size={34} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Txt numberOfLines={1}>{i.name}</Txt>
          <Txt v="tiny" color={C.muted}>{t('explore.created', { ago: i.created ? timeAgo(i.created) : '—', liq: usd(i.liq) })}</Txt>
        </View>
        <Chip tone={risky ? 'gold' : 'up'}>{risky ? t('explore.caution') : t('explore.check')}</Chip>
      </Row>
    </Pressable>
  )
}
