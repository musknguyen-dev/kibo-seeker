import { router, useLocalSearchParams } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Attribution, Btn, Change, Empty, Header, Panel, Row, Screen, Sparkline, TokenLogo, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { amount, price, usd } from '@/lib/format'
import { useMarkets, usePortfolio } from '@/lib/hooks'
import { goBack } from '@/lib/nav'

// id is either a CoinGecko coin id (from Explore) or a mint / "SOL" (from Home). `cg` carries the coin id when known.
export default function TokenDetail() {
  const { t } = useTranslation()
  const { id, cg } = useLocalSearchParams<{ id: string; cg?: string }>()
  const coinId = cg || id
  const m = useMarkets([coinId])
  const p = usePortfolio()
  const coin = m.data?.[0]
  const held = p.all.find((h) => h.mint === id || (coinId && h.coingeckoId === coinId))
  const spark = coin?.sparkline_in_7d?.price
  const up = (coin?.price_change_percentage_24h ?? 0) >= 0
  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header title={coin?.name ?? held?.name ?? '…'} onBack={goBack} />
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 20 }}>
        <Row gap={12}>
          <TokenLogo uri={coin?.image ?? held?.logo} symbol={coin?.symbol ?? held?.symbol ?? '?'} size={48} />
          <View style={{ flex: 1 }}>
            <Txt style={{ fontFamily: F.display, fontSize: 30 }}>{coin ? price(coin.current_price) : '—'}</Txt>
            <Change value={coin?.price_change_percentage_24h} />
          </View>
        </Row>
        {coin ? (
          <Panel style={{ alignItems: 'center' }}>
            <Sparkline data={spark} up={up} width={300} height={140} />
            <Txt v="tiny" color={C.muted} style={{ alignSelf: 'flex-end' }}>{t('token.d7')}</Txt>
          </Panel>
        ) : (
          !m.isLoading && <Empty icon="info" title={t('token.noData', { net: t('token.thisNetwork') })} />
        )}
        {held && (
          <Panel>
            <Txt v="small" color={C.muted}>{t('home.wallet')}</Txt>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="h3">{amount(held.ui, held.symbol)}</Txt>
              <Txt v="num">{held.price ? usd(held.usd) : '—'}</Txt>
            </Row>
          </Panel>
        )}
        {coin && (
          <Panel>
            <Txt v="h3">{t('token.stats')}</Txt>
            <Row style={{ justifyContent: 'space-between', marginTop: 8 }}><Txt color={C.muted}>{t('token.mcap')}</Txt><Txt v="small">{coin.market_cap ? usd(coin.market_cap) : '—'}</Txt></Row>
          </Panel>
        )}
        <Attribution />
      </ScrollView>
      <Row gap={10}>
        <Btn style={{ flex: 1 }} full tone="glass" icon="send" label={t('home.send')} disabled={!held} onPress={() => router.push({ pathname: '/send', params: { mint: held?.mint } })} />
        <Btn style={{ flex: 1 }} full tone="glass" icon="receive" label={t('home.receive')} onPress={() => router.push('/receive')} />
        <Btn style={{ flex: 1 }} full icon="swap" label={t('home.swap')} onPress={() => router.push('/swap')} />
      </Row>
      <Row gap={10} style={{ marginTop: 10 }}>
        <Btn style={{ flex: 1 }} full tone="glass" icon="bell" label={t('alerts.setAlert')} disabled={!cg} onPress={() => router.push({ pathname: '/alerts', params: { coin: cg } })} />
      </Row>
    </Screen>
  )
}
