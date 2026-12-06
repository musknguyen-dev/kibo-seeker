import * as WebBrowser from 'expo-web-browser'
import { router } from 'expo-router'
import { Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboSays } from '@/components/kibo-says'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { amount, timeAgo } from '@/lib/format'
import { useActivity, useMe } from '@/lib/hooks'
import { weeklyDigest } from '@/lib/kibo-insights'
import { goBack } from '@/lib/nav'

/** Kibo's 7-day digest: what happened in your wallet this week, in a few lines and numbers. */
export default function KiboDigest() {
  const { t, i18n } = useTranslation()
  const { chain } = useSeekerWallet()
  const activity = useActivity()
  const me = useMe()
  const d = weeklyDigest(activity.data ?? [])
  const dayName = (n: number) => {
    const ref = new Date(2026, 0, 4 + n) // Jan 4 2026 is a Sunday
    return ref.toLocaleDateString(i18n.language, { weekday: 'long' })
  }

  const lines = activity.isLoading
    ? [t('kiboHome.digest.loading')]
    : d.quiet
      ? [t('kiboHome.digest.quiet'), t('kiboHome.digest.quietTip')]
      : [
          t('kiboHome.digest.summary', { count: d.count, days: d.activeDays }),
          d.solIn || d.solOut ? t('kiboHome.digest.flow', { inSol: amount(d.solIn), outSol: amount(d.solOut) }) : '',
          d.busiestDay ? t('kiboHome.digest.busiest', { day: dayName(d.busiestDay.day) }) : '',
          (me.data?.streak ?? 0) > 1 ? t('kiboHome.digest.streak', { n: me.data?.streak }) : '',
        ]

  const stats: [GameIconName, string, number][] = [
    ['send', t('kiboHome.digest.sends'), d.sends],
    ['receive', t('kiboHome.digest.receives'), d.receives],
    ['swap', t('kiboHome.digest.swaps'), d.swaps],
    ['clock', t('kiboHome.digest.activeDays'), d.activeDays],
  ]

  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header title={t('kiboHome.f.digest')} onBack={goBack} />
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <KiboSays lines={lines} face={d.quiet ? 'wave' : 'happy'} />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {stats.map(([icon, label, n]) => (
            <Panel key={label} style={{ width: '48%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <GameIcon name={icon} size={32} />
              <View>
                <Txt style={{ fontFamily: F.displayBold, fontSize: 22 }}>{n}</Txt>
                <Txt v="tiny" color={C.muted}>{label}</Txt>
              </View>
            </Panel>
          ))}
        </View>

        {!d.quiet ? (
          <Panel style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="small" color={C.muted}>{t('kiboHome.digest.in')}</Txt>
              <Txt style={{ fontFamily: F.bodyBlack, color: C.rise }}>{`${d.solIn ? "+" : ""}${amount(d.solIn)} SOL`}</Txt>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="small" color={C.muted}>{t('kiboHome.digest.out')}</Txt>
              <Txt style={{ fontFamily: F.bodyBlack }}>{`${d.solOut ? "−" : ""}${amount(d.solOut)} SOL`}</Txt>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="small" color={C.muted}>{t('kiboHome.digest.fees')}</Txt>
              <Txt style={{ fontFamily: F.bodyBlack }}>{`${amount(d.fees)} SOL`}</Txt>
            </Row>
          </Panel>
        ) : null}

        {d.biggest ? (
          <Pressable onPress={() => WebBrowser.openBrowserAsync(AppConfig.explorer(d.biggest!.signature, chain))} accessibilityRole="link">
            <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <GameIcon name="xp" size={32} />
              <View style={{ flex: 1 }}>
                <Txt v="body">{t('kiboHome.digest.biggest')}</Txt>
                <Txt v="small" color={C.muted}>{`${d.biggest.sol > 0 ? '+' : '−'}${amount(Math.abs(d.biggest.sol))} SOL · ${timeAgo(d.biggest.time)}`}</Txt>
              </View>
              <Txt v="tiny" color={C.violet3}>{t('common.viewExplorer')}</Txt>
            </Panel>
          </Pressable>
        ) : null}

        <Pressable onPress={() => router.push('/(tabs)/history')} style={{ alignSelf: 'center', padding: 8 }} accessibilityRole="link">
          <Txt v="small" color={C.violet3}>{t('kiboHome.digest.history')}</Txt>
        </Pressable>
      </ScrollView>
    </Screen>
  )
}
