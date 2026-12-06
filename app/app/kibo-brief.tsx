import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboSays, Spark } from '@/components/kibo-says'
import { Attribution, Header, Panel, Row, Screen, TokenLogo, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { pct, price } from '@/lib/format'
import { useMarkets } from '@/lib/hooks'
import { marketBrief, weekChange } from '@/lib/kibo-insights'
import { fetchTrendingPools } from '@/lib/market'
import { goBack } from '@/lib/nav'

/** Kibo's market brief: today's mood in a few plain sentences, then the board and trending pools. */
export default function KiboBrief() {
  const { t } = useTranslation()
  const markets = useMarkets()
  const pools = useQuery({ queryKey: ['trending-pools'], queryFn: fetchTrendingPools, staleTime: 120_000 })
  const b = marketBrief(markets.data ?? [])
  const sym = (s?: string) => (s ?? '').toUpperCase()

  const lines = !b
    ? [t('kiboHome.brief.loading')]
    : [
        t(`kiboHome.brief.mood.${b.mood}`, { up: b.up, total: b.total, pct: pct(b.avg, 1) }),
        b.sol ? t('kiboHome.brief.sol', { price: price(b.sol.current_price), pct: pct(b.sol.price_change_percentage_24h ?? 0, 1) }) : '',
        b.best && b.worst && b.best.id !== b.worst.id
          ? t('kiboHome.brief.movers', { best: sym(b.best.symbol), bestPct: pct(b.best.price_change_percentage_24h ?? 0, 1), worst: sym(b.worst.symbol), worstPct: pct(b.worst.price_change_percentage_24h ?? 0, 1) })
          : '',
        b.weekLeader ? t(b.weekLeader.pct >= 0 ? 'kiboHome.brief.weekUp' : 'kiboHome.brief.weekDown', { sym: sym(b.weekLeader.coin.symbol), pct: pct(b.weekLeader.pct, 1) }) : '',
        b.volatile ? t('kiboHome.brief.volatile') : t('kiboHome.brief.steady'),
      ]
  const sorted = [...(markets.data ?? [])].sort((a, z) => (z.price_change_percentage_24h ?? 0) - (a.price_change_percentage_24h ?? 0))

  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header title={t('kiboHome.f.brief')} onBack={goBack} />
      <ScrollView
        contentContainerStyle={{ gap: 14, paddingBottom: 30 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={markets.isRefetching} onRefresh={() => { markets.refetch(); pools.refetch() }} />}
      >
        <KiboSays lines={lines} face={b && b.avg > 2 ? 'cheer' : 'happy'} />
        <Txt v="tiny" color={C.muted} style={{ marginLeft: 68 }}>{t('kiboHome.notAdvice')}</Txt>

        <Txt v="h3" style={{ marginLeft: 4 }}>{t('kiboHome.brief.board')}</Txt>
        <Panel style={{ paddingVertical: 2, paddingHorizontal: 0 }}>
          {sorted.map((c, i) => {
            const d = c.price_change_percentage_24h ?? 0
            const w = weekChange(c)
            return (
              <Pressable key={c.id} onPress={() => router.push({ pathname: '/token/[id]', params: { id: c.id, cg: c.id } })} accessibilityRole="button" accessibilityLabel={`${c.name} ${price(c.current_price)} ${pct(d, 1)}`}>
                <Row gap={10} style={{ paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: i === sorted.length - 1 ? 0 : 1, borderColor: C.line }}>
                  <TokenLogo uri={c.image} symbol={c.symbol} size={32} />
                  <View style={{ flex: 1 }}>
                    <Txt v="body">{sym(c.symbol)}</Txt>
                    <Txt v="tiny" color={C.muted} numberOfLines={1}>{c.name}</Txt>
                  </View>
                  <Spark data={c.sparkline_in_7d?.price} up={(w ?? d) >= 0} />
                  <View style={{ alignItems: 'flex-end', minWidth: 78 }}>
                    <Txt v="small" style={{ fontFamily: F.bodyBlack }}>{price(c.current_price)}</Txt>
                    <Txt v="tiny" color={d >= 0 ? C.rise : C.fall} style={{ fontFamily: F.bodyBlack }}>{pct(d, 2)}</Txt>
                  </View>
                </Row>
              </Pressable>
            )
          })}
        </Panel>

        {pools.data?.length ? (
          <>
            <Txt v="h3" style={{ marginLeft: 4 }}>{t('kiboHome.brief.trending')}</Txt>
            <Panel style={{ paddingVertical: 2, paddingHorizontal: 0 }}>
              {pools.data.slice(0, 6).map((pl, i, arr) => {
                const a = pl.attributes ?? {}
                const ch = Number(a.price_change_percentage?.h24 ?? 0)
                return (
                  <Row key={pl.id} gap={10} style={{ paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: i === arr.length - 1 ? 0 : 1, borderColor: C.line }}>
                    <Txt v="small" color={C.muted} style={{ width: 18 }}>{i + 1}</Txt>
                    <Txt v="body" numberOfLines={1} style={{ flex: 1 }}>{a.name ?? '—'}</Txt>
                    <Txt v="small" color={ch >= 0 ? C.rise : C.fall} style={{ fontFamily: F.bodyBlack }}>{pct(ch, 1)}</Txt>
                  </Row>
                )
              })}
            </Panel>
            <Txt v="tiny" color={C.muted} style={{ marginLeft: 4 }}>{t('kiboHome.brief.trendingNote')}</Txt>
            <Attribution source="onchain" />
          </>
        ) : null}
        <Attribution />
      </ScrollView>
    </Screen>
  )
}
