import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import Svg, { Circle } from 'react-native-svg'
import { KiboSays } from '@/components/kibo-says'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Attribution, Btn, Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { pct, usd } from '@/lib/format'
import { usePortfolio } from '@/lib/hooks'
import { TipKey, walletCheckup } from '@/lib/kibo-insights'
import { goBack } from '@/lib/nav'

const COLORS = ['#8a5cf0', '#3d7fd0', '#2aa38c', '#e5a33a', '#b08a64', '#6fb79a', '#d06f9a']
const TIP: Record<TipKey, { icon: GameIconName; go?: string }> = {
  concentrated: { icon: 'sliders', go: '/swap' },
  noStable: { icon: 'shield', go: '/swap' },
  tooMuchStable: { icon: 'bolt' },
  unverified: { icon: 'scan', go: '/scan' },
  dust: { icon: 'eye' },
  dropToday: { icon: 'heart' },
  feesLow: { icon: 'coin', go: '/receive' },
  diversified: { icon: 'benefits' },
  empty: { icon: 'receive', go: '/receive' },
}
const GRADE_COLOR = { great: '#1b9468', good: '#2aa38c', fair: '#e5a33a', risky: '#d4453a', empty: '#8e9bb5' }

/** Kibo's wallet check-up: a health score for how your money is spread out, with plain tips. */
export default function KiboCheckup() {
  const { t } = useTranslation()
  const p = usePortfolio()
  const sol = p.all.find((h) => h.mint === 'SOL')
  const c = walletCheckup(p.all.map((h) => ({ symbol: h.symbol, usd: h.usd, verified: h.verified, mint: h.mint, change24h: h.change24h })), p.change, sol?.ui)
  const color = GRADE_COLOR[c.grade]
  const R = 46
  const L = 2 * Math.PI * R
  const parts = p.all.filter((h) => h.usd > 0)

  const lines =
    c.grade === 'empty'
      ? [t('kiboHome.check.emptySay')]
      : [
          t(`kiboHome.check.say.${c.grade}`, { n: c.score }),
          c.top ? t('kiboHome.check.top', { sym: c.top.symbol, pct: c.top.pct.toFixed(0) }) : '',
          t('kiboHome.check.stable', { pct: c.stablePct.toFixed(0) }),
        ]

  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header title={t('kiboHome.f.checkup')} onBack={goBack} />
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ width: 112, height: 112, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={112} height={112} style={{ position: 'absolute' }}>
              <Circle cx={56} cy={56} r={R} stroke={C.tintStrong} strokeWidth={11} fill="none" />
              <Circle cx={56} cy={56} r={R} stroke={color} strokeWidth={11} fill="none" strokeLinecap="round" strokeDasharray={`${(L * c.score) / 100} ${L}`} transform="rotate(-90 56 56)" />
            </Svg>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 32, color }}>{c.score}</Txt>
            <Txt v="tiny" color={C.muted}>/100</Txt>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 20, color }}>{t(`kiboHome.grade.${c.grade}`)}</Txt>
            <Txt v="small" color={C.muted}>{t('kiboHome.check.scoreHelp')}</Txt>
          </View>
        </Panel>

        <KiboSays lines={lines} face={c.grade === 'great' ? 'cheer' : c.grade === 'risky' ? 'wave' : 'happy'} />

        {c.grade !== 'empty' ? (
          <Panel style={{ gap: 10 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="small" color={C.muted}>{t('kiboHome.check.total')}</Txt>
              <Txt style={{ fontFamily: F.bodyBlack }}>{usd(c.total)}</Txt>
            </Row>
            <View style={{ flexDirection: 'row', height: 12, borderRadius: 99, overflow: 'hidden', gap: 2 }}>
              {parts.map((h, i) => <View key={h.mint} style={{ flex: h.usd, backgroundColor: COLORS[i % COLORS.length] }} />)}
            </View>
            <Row style={{ flexWrap: 'wrap' }} gap={12}>
              {parts.map((h, i) => (
                <Row key={h.mint} gap={5}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS[i % COLORS.length] }} />
                  <Txt v="small" color={C.muted}>{`${h.symbol} ${((h.usd / c.total) * 100).toFixed(0)}%`}</Txt>
                </Row>
              ))}
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="small" color={C.muted}>{t('kiboHome.check.change')}</Txt>
              <Txt style={{ fontFamily: F.bodyBlack, color: p.change >= 0 ? C.rise : C.fall }}>{pct(p.change, 2)}</Txt>
            </Row>
            <Attribution align="left" />
          </Panel>
        ) : null}

        <Txt v="h3" style={{ marginLeft: 4 }}>{t('kiboHome.check.tips')}</Txt>
        {c.tips.map((k) => (
          <Panel key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <GameIcon name={TIP[k].icon} size={34} />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt v="body">{t(`kiboHome.check.tip.${k}.title`)}</Txt>
              <Txt v="small" color={C.muted}>{t(`kiboHome.check.tip.${k}.body`, { sym: c.top?.symbol ?? '', n: c.unverified || c.dust })}</Txt>
            </View>
            {TIP[k].go ? <Btn size="sm" tone="glass" label={t(`kiboHome.check.tip.${k}.cta`)} onPress={() => router.push(TIP[k].go as any)} /> : null}
          </Panel>
        ))}
        <Txt v="tiny" color={C.muted} center>{t('kiboHome.notAdvice')}</Txt>
      </ScrollView>
    </Screen>
  )
}
