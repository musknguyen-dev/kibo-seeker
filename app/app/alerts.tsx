import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Attribution, Btn, Empty, Header, Panel, Row, Screen, TokenLogo, Txt } from '@/components/ui/kit'
import { Icon } from '@/components/ui/icon'
import { C, F } from '@/constants/theme'
import { ensureNotifyPermission, MAX_ALERTS, PriceAlert, useAlerts } from '@/lib/alerts'
import { dialog } from '@/lib/dialog'
import { pct, price, timeAgo } from '@/lib/format'
import { useMarkets, usePortfolio } from '@/lib/hooks'
import { EXPLORE_IDS } from '@/lib/market'
import { goBack } from '@/lib/nav'

/** Price alerts: what you're watching, how close each one is, and a sheet to add a new one. */
export default function Alerts() {
  const { t } = useTranslation()
  const params = useLocalSearchParams<{ coin?: string }>()
  const alerts = useAlerts((s) => s.alerts)
  const p = usePortfolio()
  const ids = useMemo(() => [...new Set([...p.all.map((h) => h.coingeckoId).filter(Boolean) as string[], ...EXPLORE_IDS, ...alerts.map((a) => a.coinId)])], [p.all, alerts])
  const markets = useMarkets(ids)
  const byId = useMemo(() => new Map((markets.data ?? []).map((c) => [c.id, c])), [markets.data])
  const [adding, setAdding] = useState(!!params.coin)

  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header title={t('alerts.title')} onBack={goBack} right={alerts.length < MAX_ALERTS ? <Btn size="sm" icon="plus" label={t('alerts.add')} onPress={() => setAdding(true)} /> : undefined} />
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <Panel style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Icon name="bell" size={22} color={C.violet2} />
          <Txt v="small" color={C.muted} style={{ flex: 1 }}>{t('alerts.how')}</Txt>
        </Panel>
        {!alerts.length ? <Empty icon="bell" title={t('alerts.empty')} body={t('alerts.emptyBody')} action={<Btn size="sm" icon="plus" label={t('alerts.add')} onPress={() => setAdding(true)} />} /> : null}
        {alerts.map((a) => <AlertRow key={a.id} a={a} now={byId.get(a.coinId)?.current_price} />)}
        {alerts.length ? <Attribution /> : null}
      </ScrollView>
      <AddAlert visible={adding} onClose={() => setAdding(false)} coins={markets.data ?? []} initial={params.coin} />
    </Screen>
  )
}

function AlertRow({ a, now }: { a: PriceAlert; now?: number }) {
  const { t } = useTranslation()
  const { remove, rearm } = useAlerts()
  const dist = now ? ((a.price - now) / now) * 100 : null
  return (
    <Pressable onPress={() => router.push({ pathname: '/token/[id]', params: { id: a.coinId, cg: a.coinId } })} accessibilityRole="button">
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: a.firedAt ? 0.75 : 1 }}>
        <TokenLogo uri={a.logo} symbol={a.symbol} size={38} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt v="body">{t(a.kind === 'above' ? 'alerts.rowAbove' : 'alerts.rowBelow', { sym: a.symbol, price: price(a.price) })}</Txt>
          {a.firedAt ? (
            <Txt v="tiny" color={C.rise}>{t('alerts.fired', { when: timeAgo(a.firedAt), price: price(a.firedPrice ?? a.price) })}</Txt>
          ) : (
            <Txt v="tiny" color={C.muted}>{now ? t('alerts.now', { price: price(now), dist: pct(dist ?? 0, 1) }) : t('common.loading')}</Txt>
          )}
        </View>
        {a.firedAt ? <Btn size="sm" tone="glass" label={t('alerts.rearm')} onPress={() => rearm(a.id)} /> : null}
        <Pressable
          onPress={async () => { if (await dialog.confirm({ title: t('alerts.deleteTitle'), danger: true, confirmLabel: t('common.delete') })) remove(a.id) }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.delete')}
        >
          <Icon name="close" size={18} color={C.muted} />
        </Pressable>
      </Panel>
    </Pressable>
  )
}

type Coin = { id: string; symbol: string; image: string; current_price: number }
function AddAlert({ visible, onClose, coins, initial }: { visible: boolean; onClose: () => void; coins: Coin[]; initial?: string }) {
  const { t } = useTranslation()
  const add = useAlerts((s) => s.add)
  const [coinId, setCoinId] = useState<string | null>(initial ?? null)
  const coin = coins.find((c) => c.id === coinId) ?? coins[0]
  const [kind, setKind] = useState<'above' | 'below'>('above')
  const [text, setText] = useState('')
  const target = Number(text.replace(',', '.'))
  const valid = !!coin && Number.isFinite(target) && target > 0 && (kind === 'above' ? target > coin.current_price : target < coin.current_price)
  const setPct = (k: number) => coin && setText(String(+(coin.current_price * (1 + k / 100)).toPrecision(5)))

  async function save() {
    if (!coin || !valid) return
    const ok = await ensureNotifyPermission()
    add({ coinId: coin.id, symbol: coin.symbol.toUpperCase(), logo: coin.image, kind, price: target })
    if (!ok) dialog.alert(t('alerts.title'), t('alerts.noPermission'))
    setText('')
    onClose()
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={{ backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 18, gap: 12, paddingBottom: 30 }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
          <Txt style={{ fontFamily: F.displayBold, fontSize: 20 }}>{t('alerts.newTitle')}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {coins.map((c) => {
              const on = c.id === coin?.id
              return (
                <Pressable key={c.id} onPress={() => { setCoinId(c.id); setText('') }} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                  <View style={{ alignItems: 'center', gap: 3, padding: 8, borderRadius: 16, backgroundColor: on ? C.surface : 'transparent', borderWidth: on ? 2 : 1, borderColor: on ? C.violet2 : C.line, width: 70 }}>
                    <TokenLogo uri={c.image} symbol={c.symbol} size={30} />
                    <Txt v="tiny" style={{ fontFamily: F.bodyBlack }}>{c.symbol.toUpperCase()}</Txt>
                  </View>
                </Pressable>
              )
            })}
          </ScrollView>
          {coin ? <Txt v="small" color={C.muted}>{t('alerts.current', { sym: coin.symbol.toUpperCase(), price: price(coin.current_price) })}</Txt> : null}
          <Row style={{ backgroundColor: C.chip, borderRadius: 16, padding: 4 }} gap={4}>
            {(['above', 'below'] as const).map((k) => (
              <Pressable key={k} onPress={() => { setKind(k); setText('') }} style={{ flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center', backgroundColor: kind === k ? C.surface : 'transparent' }}>
                <Txt v="small" style={{ fontFamily: F.bodyBlack, color: kind === k ? (k === 'above' ? C.rise : C.fall) : C.muted }}>{t(k === 'above' ? 'alerts.above' : 'alerts.below')}</Txt>
              </Pressable>
            ))}
          </Row>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.surface, borderRadius: 16, paddingHorizontal: 14, borderWidth: 1, borderColor: text && !valid ? C.fall : C.line }}>
            <Txt style={{ fontFamily: F.display, fontSize: 22, color: C.muted }}>$</Txt>
            <TextInput value={text} onChangeText={setText} keyboardType="decimal-pad" placeholder={coin ? String(+(coin.current_price * (kind === 'above' ? 1.05 : 0.95)).toPrecision(5)) : '0'} placeholderTextColor={C.muted} style={{ flex: 1, fontFamily: F.display, fontSize: 22, color: C.ink, paddingVertical: 12 }} accessibilityLabel={t('alerts.targetA11y')} />
          </View>
          <Row gap={8}>
            {(kind === 'above' ? [3, 5, 10, 25] : [-3, -5, -10, -25]).map((k) => (
              <Pressable key={k} onPress={() => setPct(k)} style={{ flex: 1, paddingVertical: 8, borderRadius: 12, backgroundColor: C.chip, alignItems: 'center' }}>
                <Txt v="small" style={{ fontFamily: F.bodyBlack }}>{`${k > 0 ? '+' : ''}${k}%`}</Txt>
              </Pressable>
            ))}
          </Row>
          {text && !valid ? <Txt v="tiny" color={C.fall}>{t(kind === 'above' ? 'alerts.mustBeAbove' : 'alerts.mustBeBelow')}</Txt> : null}
          <Btn size="lg" full label={t('alerts.create')} disabled={!valid} onPress={save} />
          <Attribution />
        </View>
      </View>
    </Modal>
  )
}
