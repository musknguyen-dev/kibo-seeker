import * as WebBrowser from 'expo-web-browser'
import { useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Icon, IconName } from '@/components/ui/icon'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Empty, Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { amount, short } from '@/lib/format'
import { useActivity } from '@/lib/hooks'
import { Activity } from '@/lib/solana/history'
import { shortMint } from '@/lib/solana/tokens'

type Filter = 'all' | 'swap' | 'transfer' | 'reward'

const GAME: Record<string, GameIconName> = { send: 'send', receive: 'receive', swap: 'swap', reward: 'rewards', other: 'link' }

export default function History() {
  const { t, i18n } = useTranslation()
  const { chain } = useSeekerWallet()
  const q = useActivity()
  const [f, setF] = useState<Filter>('all')
  const items = useMemo(() => {
    const all = q.data ?? []
    return all.filter((a) => f === 'all' || (f === 'swap' && a.kind === 'swap') || (f === 'transfer' && (a.kind === 'send' || a.kind === 'receive')) || (f === 'reward' && a.kind === 'reward'))
  }, [q.data, f])
  const month = useMemo(() => {
    const since = Date.now() - 30 * 86400_000
    const recent = (q.data ?? []).filter((a) => a.time >= since)
    return { n: recent.length, inSol: recent.reduce((s, a) => s + Math.max(0, a.sol), 0), outSol: recent.reduce((s, a) => s + Math.min(0, a.sol), 0) }
  }, [q.data])
  const groups = useMemo(() => {
    const g = new Map<string, Activity[]>()
    for (const a of items) {
      const k = dayLabel(a.time, t, i18n.language)
      g.set(k, [...(g.get(k) ?? []), a])
    }
    return [...g]
  }, [items, t, i18n.language])

  return (
    <Screen backdrop="sky">
      <Header title={t('history.title')} />
      <ScrollView
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120, gap: 12 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { q.refetch() }} />}
      >
        <Panel>
          <Txt v="tiny" color={C.muted}>{t('history.month')}</Txt>
          <Row style={{ marginTop: 6, justifyContent: 'space-between' }}>
            <Stat v={String(month.n)} l={t('history.txs')} />
            <Stat v={`+${amount(month.inSol)}`} l={`SOL ${t('history.received')}`} color={C.up} />
            <Stat v={amount(month.outSol)} l={`SOL ${t('history.sent')}`} color={C.violet2} />
          </Row>
        </Panel>
        <Row style={{ backgroundColor: C.chip, borderRadius: 18, padding: 5 }} gap={4}>
          {(['all', 'swap', 'transfer', 'reward'] as Filter[]).map((k) => (
            <Pressable key={k} onPress={() => setF(k)} style={{ flex: 1, paddingVertical: 9, borderRadius: 14, backgroundColor: f === k ? C.surface : 'transparent', alignItems: 'center' }}>
              <Txt v="small" color={f === k ? C.ink : C.muted}>{t(`history.${k === 'all' ? 'all' : k === 'swap' ? 'swaps' : k === 'transfer' ? 'transfers' : 'rewards'}`)}</Txt>
            </Pressable>
          ))}
        </Row>
        {q.isLoading && <Txt v="small" color={C.muted}>{t('common.loading')}</Txt>}
        {!q.isLoading && !items.length && <Empty icon="history" title={t('history.empty')} body={t('history.emptyBody')} />}
        {groups.map(([day, list]) => (
          <View key={day} style={{ gap: 8 }}>
            <Txt v="small" color={C.muted} style={{ marginLeft: 4 }}>{day}</Txt>
            <Panel style={{ paddingVertical: 2 }}>
              {list.map((a, i) => <ActivityRow key={a.signature} a={a} chain={chain} last={i === list.length - 1} />)}
            </Panel>
          </View>
        ))}
      </ScrollView>
    </Screen>
  )
}

function Stat({ v, l, color }: { v: string; l: string; color?: string }) {
  return (
    <View>
      <Txt style={{ fontFamily: F.display, fontSize: 20, color: color ?? C.ink }}>{v}</Txt>
      <Txt v="tiny" color={C.muted}>{l}</Txt>
    </View>
  )
}

function dayLabel(ms: number, t: (k: string) => string, lang: string) {
  if (!ms) return '—'
  const d = new Date(ms)
  const today = new Date()
  const y = new Date(Date.now() - 86400_000)
  if (d.toDateString() === today.toDateString()) return t('history.today')
  if (d.toDateString() === y.toDateString()) return t('history.yesterday')
  return d.toLocaleDateString(lang, { month: 'short', day: 'numeric' })
}

function ActivityRow({ a, chain, last }: { a: Activity; chain: string; last: boolean }) {
  const { t, i18n } = useTranslation()
  const meta: Record<Activity['kind'], [IconName, string, string]> = {
    send: ['send', t('history.sentTo'), C.violet2],
    receive: ['receive', t('history.receivedFrom'), C.mint2],
    swap: ['swap', t('history.swapped'), '#4a82c4'],
    reward: ['gift', t('history.receivedFrom'), C.gold2],
    other: ['link', t('history.other'), '#77708f'],
    failed: ['close', t('history.failed'), C.coral2],
  }
  const [, label, color] = meta[a.kind]
  const main = a.tokens[0]
  const right = main ? `${main.delta > 0 ? '+' : ''}${amount(main.delta)} ${shortMint(main.mint)}` : a.sol ? `${a.sol > 0 ? '+' : ''}${amount(a.sol)} SOL` : ''
  const time = a.time ? new Date(a.time).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }) : ''
  return (
    <Pressable onPress={() => WebBrowser.openBrowserAsync(AppConfig.explorer(a.signature, chain))}>
      <Row style={{ paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
        {a.kind === 'failed' ? <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={18} color="#fff" /></View> : <GameIcon name={GAME[a.kind] ?? 'link'} size={38} />}
        <View style={{ flex: 1 }}>
          <Txt>{a.counterparty && a.kind !== 'swap' ? `${label} · ${short(a.counterparty)}` : label}</Txt>
          <Txt v="tiny" color={C.muted}>{`${time}${a.fee ? ' · ' + t('history.fee', { fee: a.fee.toFixed(6) }) : ''}`}</Txt>
        </View>
        <Txt v="num" color={a.kind === 'failed' ? C.coral3 : (a.tokens[0]?.delta ?? a.sol) > 0 ? C.up : C.ink}>{right}</Txt>
      </Row>
    </Pressable>
  )
}
