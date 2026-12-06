import { useScreenFocused } from '@/lib/use-screen-focused'
import { router } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboView } from '@/components/kibo/kibo-view'
import { Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { useMe } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { useDark } from '@/lib/theme-mode'

// Level-gated perks. Fee rebate tiers must match the server (worker/src/lib/game.ts rebateTier):
// Lv 5 → 25%, Lv 10 → 50%, Lv 15 → 75%, Lv 20 → 100%.
// Names and perk texts live in i18n (benefits.tiers.<key>, benefits.perks.<perk>.title/body).
type Perk = 'nft' | 'scanner' | 'quests' | 'alerts' | 'rebate25' | 'chest' | 'rebate50' | 'evolve' | 'rebate75' | 'closet' | 'refund' | 'crown'
type TierKey = 'hatchling' | 'explorer' | 'trader' | 'regular' | 'evolved' | 'elite' | 'legend'
const TIERS: { level: number; key: TierKey; color: [string, string]; perks: Perk[] }[] = [
  { level: 1, key: 'hatchling', color: ['#b9a8f5', '#6a52d8'], perks: ['nft', 'scanner', 'quests'] },
  { level: 3, key: 'explorer', color: ['#9fc8f0', '#4a82c4'], perks: ['alerts'] },
  { level: 5, key: 'trader', color: ['#8fd9b8', '#239c76'], perks: ['rebate25'] },
  { level: 7, key: 'regular', color: ['#f6c48f', '#e0862f'], perks: ['chest'] },
  { level: 10, key: 'evolved', color: ['#eca0bf', '#cf5d8d'], perks: ['rebate50', 'evolve'] },
  { level: 15, key: 'elite', color: ['#8fd0ff', '#3a8ad6'], perks: ['rebate75', 'closet'] },
  { level: 20, key: 'legend', color: ['#ffe39a', '#e9a432'], perks: ['refund', 'crown'] },
]
const LADDER: [number, number][] = [[5, 25], [10, 50], [15, 75], [20, 100]]

export default function Benefits() {
  const screenFocused = useScreenFocused() // pause the 3D Kibo while another screen is on top
  const { t } = useTranslation()
  const dark = useDark()
  const me = useMe()
  const level = me.data?.pet?.level ?? 1
  const xp = me.data?.pet?.xp ?? 0
  const xpNext = me.data?.pet?.xpForNext ?? 100
  const rebate = me.data?.rebateTier ?? 0
  const seeker = !!me.data?.user?.sgtMint
  const name = me.data?.pet?.name?.replace(/^Kibo · /, '') ?? 'Kibo'
  const current = [...TIERS].reverse().find((x) => x.level <= level) ?? TIERS[0]
  const next = TIERS.find((x) => x.level > level)
  const ladderPct = Math.min(1, Math.max(0, (level - 1) / 19))

  return (
    <Screen backdrop="candy" edges={['top', 'bottom']}>
      <Header title={t('benefits.title')} onBack={goBack} />
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        {/* hero: Kibo on a gold pedestal + level */}
        <View style={{ borderRadius: 30, overflow: 'hidden' }}>
          <LinearGradient colors={['#7a64e0', '#3a2b94']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <View style={{ height: 250 }}>
              <KiboView mood="love" pedestal="gold" style={{ flex: 1 }} paused={!screenFocused} />
              <View style={{ position: 'absolute', top: 14, left: 18 }}>
                <Txt v="tiny" color="rgba(255,255,255,0.7)" style={{ letterSpacing: 1.2 }}>{t(`benefits.tiers.${current.key}`).toUpperCase()}</Txt>
                <Txt style={{ fontFamily: F.displayBold, fontSize: 44, color: '#fff', lineHeight: 48 }}>{t('rewards.lv', { n: level })}</Txt>
                <Txt v="small" color="rgba(255,255,255,0.8)">{name}</Txt>
              </View>
              <View style={{ position: 'absolute', top: 14, right: 18, alignItems: 'flex-end' }}>
                <Txt v="tiny" color="rgba(255,255,255,0.7)" style={{ letterSpacing: 1.2 }}>{t('benefits.feeBack')}</Txt>
                <Txt style={{ fontFamily: F.displayBold, fontSize: 32, color: C.gold1, lineHeight: 36 }}>{`${rebate}%`}</Txt>
              </View>
            </View>
            <View style={{ paddingHorizontal: 18, paddingBottom: 18, gap: 8 }}>
              <View style={{ height: 10, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(Math.max(0.03, Math.min(1, xp / Math.max(1, xpNext))) * 100)}%`, height: '100%', borderRadius: 99, backgroundColor: C.gold2 }} />
              </View>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="small" color="rgba(255,255,255,0.85)">{`${xp} / ${xpNext} XP`}</Txt>
                <Txt v="small" color="rgba(255,255,255,0.85)">{next ? t('benefits.next', { name: t(`benefits.tiers.${next.key}`), n: next.level }) : t('benefits.maxLevel')}</Txt>
              </Row>
            </View>
          </LinearGradient>
        </View>

        {/* fee rebate track */}
        <Panel>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="h3">{t('benefits.rebates')}</Txt>
            <Txt v="small" color={C.violet2}>{t('benefits.now', { pct: rebate })}</Txt>
          </Row>
          <View style={{ marginTop: 16, marginHorizontal: 6 }}>
            <View style={{ height: 8, borderRadius: 99, backgroundColor: C.tint }}>
              <LinearGradient colors={[C.violet1, C.violet2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${ladderPct * 100}%`, height: '100%', borderRadius: 99 }} />
            </View>
            {LADDER.map(([lv]) => (
              <View key={lv} style={{ position: 'absolute', left: `${((lv - 1) / 19) * 100}%`, top: -5, marginLeft: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: level >= lv ? C.violet2 : C.surface, borderWidth: 3, borderColor: level >= lv ? C.surface : C.tintStrong }} />
            ))}
          </View>
          <View style={{ marginTop: 14, height: 34, marginHorizontal: 6 }}>
            {LADDER.map(([lv, pct]) => (
              <View key={lv} style={{ position: 'absolute', left: `${((lv - 1) / 19) * 100}%`, width: 60, marginLeft: lv === 20 ? -52 : -30, alignItems: lv === 20 ? 'flex-end' : 'center' }}>
                <Txt style={{ fontFamily: F.display, fontSize: 16, color: lv === 20 ? C.gold3 : level >= lv ? C.violet3 : C.ink }}>{`${pct}%`}</Txt>
                <Txt v="tiny" color={C.muted}>{t('rewards.lv', { n: lv })}</Txt>
              </View>
            ))}
          </View>
          <Txt v="tiny" color={C.muted} style={{ marginTop: 6 }}>{t('benefits.paidFrom')}</Txt>
        </Panel>

        {/* Seeker */}
        <View style={{ borderRadius: 22, overflow: 'hidden' }}>
          <LinearGradient colors={seeker ? (dark ? ['rgba(249,215,124,0.2)', 'rgba(141,122,232,0.2)'] : ['#fff3cf', '#efe6ff']) : [C.glassTop, C.glassBottom]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: seeker ? C.gold2 : C.tintStrong }} />
            <View style={{ flex: 1 }}>
              <Txt>{t('benefits.seeker')}</Txt>
              <Txt v="small" color={C.muted}>{seeker ? t('benefits.seekerOn') : t('benefits.seekerOff')}</Txt>
            </View>
            <Txt v="tiny" color={seeker ? C.mint3 : C.muted}>{seeker ? t('benefits.active') : t('benefits.locked')}</Txt>
          </LinearGradient>
        </View>

        {/* tiers */}
        <Txt v="h3" style={{ marginLeft: 4, marginTop: 4 }}>{t('benefits.all')}</Txt>
        {TIERS.map((tier) => {
          const on = level >= tier.level
          const isNext = next?.level === tier.level
          return (
            <Panel key={tier.level} style={[{ flexDirection: 'row', gap: 14, opacity: on || isNext ? 1 : 0.55 }, isNext && { borderColor: C.gold2, borderWidth: 2 }]}>
              <LinearGradient colors={on ? tier.color : dark ? ['#4a4370', '#3a335e'] : ['#d9d3e6', '#b9b2cc']} style={{ width: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingVertical: 10 }}>
                <Txt v="tiny" color="rgba(255,255,255,0.85)">{t('benefits.lvTag')}</Txt>
                <Txt style={{ fontFamily: F.displayBold, fontSize: 22, color: '#fff', lineHeight: 24 }}>{tier.level}</Txt>
              </LinearGradient>
              <View style={{ flex: 1, gap: 6 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Txt v="h3">{t(`benefits.tiers.${tier.key}`)}</Txt>
                  <Txt v="tiny" color={on ? C.mint3 : isNext ? C.gold3 : C.muted}>
                    {on ? t('benefits.unlocked') : isNext ? (tier.level === level + 1 ? t('benefits.toGo', { n: Math.max(0, xpNext - xp) }) : t('benefits.nextTag')) : t('benefits.locked')}
                  </Txt>
                </Row>
                {tier.perks.map((p) => (
                  <View key={p}>
                    <Txt>{t(`benefits.perks.${p}.title`)}</Txt>
                    <Txt v="small" color={C.muted}>{t(`benefits.perks.${p}.body`)}</Txt>
                  </View>
                ))}
              </View>
            </Panel>
          )
        })}
      </ScrollView>
    </Screen>
  )
}
