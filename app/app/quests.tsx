import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Icon, IconName } from '@/components/ui/icon'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Btn, Chip, Empty, Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { api, ApiError } from '@/lib/api'
import { notify } from '@/lib/notifications'
import { useMe } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { dialog } from '@/lib/dialog'

// Quest titles come from the worker in English; translated here by id (quests.items.<id>), falling back to the server text.
type Quest = { id: string; title: string; description?: string; xp?: number; bites?: number; progress?: number; target?: number; complete?: boolean; claimed?: boolean; period?: 'day' | 'week' }
const ICON: Record<string, GameIconName> = {
  visit: 'home', checkin: 'flame', guess: 'candle', candle: 'candle',
  trade: 'send', transfer: 'send', swap: 'swap', scan: 'scan', hold: 'shield',
}
const iconFor = (id: string): GameIconName => ICON[Object.keys(ICON).find((k) => id.includes(k)) ?? ''] ?? 'quests'

export default function Quests() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const me = useMe()
  const q = useQuery({ queryKey: ['quests'], queryFn: () => api<{ quests: Quest[] } | Quest[]>('/quests').then((r) => (Array.isArray(r) ? r : r.quests ?? [])) })
  const checkin = useMutation({
    mutationFn: () => api('/xp/checkin', { body: {} }),
    onSettled: () => { qc.invalidateQueries({ queryKey: ['quests'] }); qc.invalidateQueries({ queryKey: ['me'] }) },
  })
  const claim = useMutation({
    mutationFn: (id: string) => api(`/quests/${encodeURIComponent(id)}/claim`, { body: {} }),
    onSuccess: (_, id) => {
      const x = (q.data ?? []).find((y) => y.id === id)
      notify({ type: 'quest', title: { k: 'notifs.quest' }, body: { k: `quests.items.${id}.title`, p: { defaultValue: x?.title ?? id } } })
      qc.invalidateQueries({ queryKey: ['quests'] }); qc.invalidateQueries({ queryKey: ['me'] })
    },
    onError: (e) => dialog.alert(t('quests.title'), e instanceof ApiError ? e.message : t('errors.generic')),
  })
  const list = q.data ?? []
  const done = list.filter((x) => x.complete || x.claimed).length
  const streak = me.data?.streak ?? 0
  const mult = Math.min(2, 1 + streak * 0.1).toFixed(1)

  return (
    <Screen backdrop="candy" edges={['top', 'bottom']}>
      <Header title={t('quests.title')} onBack={goBack} right={<Chip tone="down" icon="flame">{streak > 0 ? t('quests.streak', { n: streak, m: mult }) : t('quests.startStreak')}</Chip>} />
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 20 }}>
        <Panel>
          <View style={{ height: 12, borderRadius: 99, backgroundColor: C.tintStrong, overflow: 'hidden', marginHorizontal: 18, marginTop: 6 }}>
            <View style={{ width: `${Math.min(100, (done / 5) * 100)}%`, height: '100%', backgroundColor: C.gold2 }} />
          </View>
          <Row style={{ justifyContent: 'space-between', marginTop: -24, paddingHorizontal: 4 }}>
            {[1, 3, 5].map((n) => (
              <View key={n} style={{ alignItems: 'center', gap: 2 }}>
                <View style={{ width: 40, height: 32, borderRadius: 9, backgroundColor: done >= n ? '#7fdcb1' : done + 1 >= n ? C.gold2 : C.tintStrong, borderWidth: 2, borderColor: C.surface }} />
                <Txt v="tiny" color={C.muted}>{n}</Txt>
              </View>
            ))}
          </Row>
          <Txt v="small" color={C.muted} center style={{ marginTop: 6 }}>{t('quests.chest', { n: Math.max(1, [1, 3, 5].find((n) => n > done) ?? 5) - done })}</Txt>
        </Panel>
        {q.isLoading && <Txt v="small" color={C.muted}>{t('common.loading')}</Txt>}
        {q.isError && <Empty title={t('quests.none')} action={<Btn size="sm" label={t('common.retry')} onPress={() => q.refetch()} />} />}
        {list.map((x) => {
          const icon = iconFor(x.id)
          const ready = x.complete && !x.claimed
          return (
            <Panel key={x.id} style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 }, ready && { borderColor: C.gold2, borderWidth: 2 }]}>
              <GameIcon name={icon} size={46} />
              <View style={{ flex: 1 }}>
                <Txt>{t(`quests.items.${x.id}.title`, { defaultValue: x.title })}</Txt>
                {x.target ? (
                  <View style={{ height: 7, borderRadius: 99, backgroundColor: C.tintStrong, marginVertical: 5, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.min(100, ((x.progress ?? 0) / x.target) * 100)}%`, height: '100%', backgroundColor: C.mint2 }} />
                  </View>
                ) : null}
                <Txt v="tiny" color={C.muted}>{x.claimed ? t('quests.done') : x.description != null ? t(`quests.items.${x.id}.description`, { defaultValue: x.description }) : (x.target ? `${x.progress ?? 0} / ${x.target}` : '')}</Txt>
              </View>
              {ready ? (
                <Btn size="sm" tone="gold" label={t('quests.claim')} loading={claim.isPending && claim.variables === x.id} onPress={() => claim.mutate(x.id)} />
              ) : (
                <Row gap={4} style={{ backgroundColor: C.chip, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 99 }}>
                  <Txt v="tiny" color={C.gold3}>XP</Txt>
                  <Txt style={{ fontFamily: F.display, fontSize: 15 }}>{x.xp ?? 0}</Txt>
                </Row>
              )}
            </Panel>
          )
        })}
        <Btn size="md" full tone="gold" icon="check" label={t('quests.checkin')} loading={checkin.isPending} onPress={() => checkin.mutate()} />
        <Row gap={10}>
          <Btn style={{ flex: 1 }} full tone="glass" img="candle" label={t('quests.candle')} onPress={() => router.push('/candle')} />
          <Btn style={{ flex: 1 }} full tone="glass" img="scan" label={t('quests.scan')} onPress={() => router.push('/scan')} />
        </Row>
      </ScrollView>
    </Screen>
  )
}
