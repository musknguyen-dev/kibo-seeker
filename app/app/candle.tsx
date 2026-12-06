import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import Svg, { G, Line, Rect } from 'react-native-svg'
import { Attribution, Btn, Change, Header, Panel, Row, Screen, TokenLogo, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { api, ApiError } from '@/lib/api'
import { notify } from '@/lib/notifications'
import { price } from '@/lib/format'
import { useMarkets } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { dialog } from '@/lib/dialog'

// BONK on mainnet; the most liquid pool is looked up from CoinGecko onchain data. Played for points only.
const TOKEN = { network: 'solana', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', coin: 'bonk' }

export default function Candle() {
  const { t } = useTranslation()
  const m = useMarkets([TOKEN.coin])
  const coin = m.data?.[0]
  const pool = useQuery({
    queryKey: ['top-pool', TOKEN.mint],
    queryFn: () => api<any>(`/cg/token/${TOKEN.network}/${TOKEN.mint}`).then((r) => String(r?.data?.relationships?.top_pools?.data?.[0]?.id ?? '').replace(/^solana_/, '')),
    staleTime: 3600_000,
  })
  const ohlcv = useQuery({
    enabled: !!pool.data,
    queryKey: ['ohlcv', pool.data],
    queryFn: () => api<any>(`/cg/ohlcv/${TOKEN.network}/${pool.data}?timeframe=minute&aggregate=15&limit=24`).then((r) => (r?.data?.attributes?.ohlcv_list ?? []) as number[][]),
    retry: 1,
  })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function guess(direction: 'up' | 'down') {
    setBusy(true)
    try {
      if (!pool.data) throw new Error(t('candle.loading'))
      await api('/guess', { body: { network: TOKEN.network, pool: pool.data, symbol: TOKEN.symbol, direction } })
      setDone(true)
      notify({ type: 'quest', title: { k: direction === 'up' ? 'notifs.guessUp' : 'notifs.guessDown', p: { sym: TOKEN.symbol } }, body: { k: 'notifs.guessBody' } })
    } catch (e) {
      dialog.alert(t('candle.title'), e instanceof Error ? e.message : t('errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  const candles = [...(ohlcv.data ?? [])].reverse()
  const hi = Math.max(...candles.map((c) => c[2]), 0)
  const lo = Math.min(...candles.map((c) => c[3]), Infinity)
  const W = 300, H = 160, w = candles.length ? W / candles.length : 10
  const y = (v: number) => 10 + (1 - (v - lo) / (hi - lo || 1)) * (H - 20)
  return (
    <Screen backdrop="night" edges={['top', 'bottom']}>
      <Header title={t('candle.title')} onBack={goBack} dark />
      <Panel dark style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TokenLogo uri={coin?.image} symbol="BONK" size={42} />
        <View style={{ flex: 1 }}><Txt v="h3" color="#fff">BONK</Txt><Txt v="tiny" color={C.nightMuted}>Solana</Txt></View>
        <View style={{ alignItems: 'flex-end', gap: 3 }}><Txt v="num" color="#fff">{coin ? price(coin.current_price) : '—'}</Txt><Change value={coin?.price_change_percentage_24h} /></View>
      </Panel>
      <Panel dark style={{ marginTop: 10, alignItems: 'center' }}>
        <Svg width={W} height={H}>
          {candles.map((c, i) => {
            const [, o, h, l, cl] = c
            const x = i * w + w / 2
            const col = cl >= o ? '#4ff0b0' : '#ff7a6b'
            return (
              <G key={i}>
                <Line x1={x} x2={x} y1={y(h)} y2={y(l)} stroke={col} strokeWidth={1.6} />
                <Rect x={x - w * 0.3} y={y(Math.max(o, cl))} width={w * 0.6} height={Math.max(2, Math.abs(y(o) - y(cl)))} rx={2} fill={col} />
              </G>
            )
          })}
        </Svg>
        <Attribution dark source="onchain" />
      </Panel>
      <Txt style={{ fontFamily: F.display, fontSize: 19, color: '#fff', textAlign: 'center', marginVertical: 16 }}>{t('candle.in1h', { s: 'BONK' })}</Txt>
      {done ? (
        <Txt color="#8fe0bf" center>{t('candle.played')}</Txt>
      ) : (
        <Row gap={12}>
          <Btn style={{ flex: 1 }} full column tone="mint" icon="up" label={t('candle.higher')} loading={busy} onPress={() => guess('up')} />
          <Btn style={{ flex: 1 }} full column tone="coral" icon="down" label={t('candle.lower')} loading={busy} onPress={() => guess('down')} />
        </Row>
      )}
      <Txt v="tiny" color={C.nightMuted} center style={{ marginTop: 10 }}>{t('candle.points')}</Txt>
    </Screen>
  )
}
