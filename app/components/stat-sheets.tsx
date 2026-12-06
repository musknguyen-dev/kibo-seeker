import { router } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Btn, Row, Txt } from '@/components/ui/kit'
import { GameIcon } from '@/components/ui/game-icon'
import { C, F } from '@/constants/theme'
import type { Me } from '@/lib/hooks'

// Defaults mirror worker/src/lib/game.ts; the live numbers come from /me `rules` when available.
const FOOD_DEFAULT = { hours: 24, visit: 20, visitEveryHours: 4, action: 10, fullAt: 70, hungryBelow: 25, fullBonusPct: 10, hungryPenaltyPct: -25 }
const XP_DEFAULT = { checkin: 20, scan: 10, skip: 25, transfer: 20, swap: 20, guessWin: 30, caps: { scanPerDay: 5, transferPerDay: 10, swapPerDay: 10, guessesPerDay: 3 } }
const REBATES = [{ level: 5, pct: 25 }, { level: 10, pct: 50 }, { level: 15, pct: 75 }, { level: 20, pct: 100 }]

export const FOOD_COLOR = '#e98d3a'

function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <SafeAreaView edges={['bottom']} style={{ maxHeight: '86%', backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30 }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center', marginTop: 10 }} />
          <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }} showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  )
}

function Way({ title, body, value, color }: { title: string; body?: string; value: string; color?: string }) {
  return (
    <Row gap={12} style={{ paddingVertical: 9, borderTopWidth: 1, borderTopColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Txt>{title}</Txt>
        {body ? <Txt v="tiny" color={C.muted}>{body}</Txt> : null}
      </View>
      <Txt style={{ fontFamily: F.display, fontSize: 15, color: color ?? C.violet3 }}>{value}</Txt>
    </Row>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ backgroundColor: C.surface, borderRadius: 20, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
      <Txt v="tiny" color={C.muted} style={{ letterSpacing: 1.2, marginBottom: 4 }}>{title}</Txt>
      {children}
    </View>
  )
}

/* ------------------------------------------------------------------ FOOD */
export function FoodSheet({ me, visible, onClose }: { me?: Me; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const r = { ...FOOD_DEFAULT, ...(me?.rules?.food ?? {}) }
  const food = me?.pet?.food
  const pct = food?.pct ?? 50
  const state = food?.state ?? 'ok'
  const go = (path: '/quests' | '/rewards' | '/scan' | '/swap' | '/send') => { onClose(); router.push(path) }
  const headline = state === 'full' ? t('stats.full') : state === 'hungry' ? t('stats.hungry') : t('stats.peckish')
  const effect = state === 'full' ? t('stats.effectFull', { n: r.fullBonusPct }) : state === 'hungry' ? t('stats.effectHungry', { n: r.hungryPenaltyPct }) : t('stats.effectOk')
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ borderRadius: 24, overflow: 'hidden' }}>
        <LinearGradient colors={state === 'hungry' ? ['#f3b08a', '#d9644a'] : ['#ffc98a', '#e98d3a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16, gap: 8 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Row gap={6}><GameIcon name="food" size={26} /><Txt v="tiny" color="rgba(60,25,0,0.6)" style={{ letterSpacing: 1.2 }}>{t('stats.food')}</Txt></Row>
              <Txt style={{ fontFamily: F.displayBold, fontSize: 24, color: '#3c1900' }}>{headline}</Txt>
            </View>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 34, color: '#3c1900' }}>{`${pct}%`}</Txt>
          </Row>
          <View style={{ height: 12, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.45)', overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(3, pct)}%`, height: '100%', borderRadius: 99, backgroundColor: '#fff' }} />
          </View>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="small" color="#3c1900">{effect}</Txt>
            <Txt v="small" color="rgba(60,25,0,0.7)">{food ? t('stats.emptyIn', { h: Math.max(0, Math.round(food.hoursToEmpty)) }) : ''}</Txt>
          </Row>
        </LinearGradient>
      </View>

      <Section title={t('stats.whatFood')}>
        <Way title={t('stats.fullTitle', { n: r.fullAt })} body={t('stats.fullBody')} value={t('stats.pctXp', { n: `+${r.fullBonusPct}` })} color={C.mint3} />
        <Way title={t('stats.okTitle', { lo: r.hungryBelow, hi: r.fullAt - 1 })} body={t('stats.okBody')} value={t('stats.normal')} color={C.muted} />
        <Way title={t('stats.hungryTitle', { n: r.hungryBelow })} body={t('stats.hungryBody')} value={t('stats.pctXp', { n: r.hungryPenaltyPct })} color={C.coral3} />
        <Txt v="tiny" color={C.muted} style={{ paddingVertical: 8 }}>{t('stats.foodDrops', { n: r.hours })}</Txt>
      </Section>

      <Section title={t('stats.howFeed')}>
        <Way title={t('stats.openKibo')} body={t('stats.openKiboBody', { n: r.visitEveryHours })} value={`+${r.visit}%`} />
        <Way title={t('stats.earnAny')} body={t('stats.earnAnyBody')} value={`+${r.action}%`} />
        <Way title={t('stats.treat')} body={t('stats.boostsBody')} value="100%" />
      </Section>

      <Row gap={8}>
        <Btn style={{ flex: 1 }} full tone="gold" label={t('stats.feedNow')} onPress={() => go('/rewards')} />
        <Btn style={{ flex: 1 }} full tone="glass" label={t('stats.doQuest')} onPress={() => go('/quests')} />
      </Row>
    </Sheet>
  )
}

/* -------------------------------------------------------------------- XP */
export function XpSheet({ me, visible, onClose }: { me?: Me; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const x = { ...XP_DEFAULT, ...(me?.rules?.xp ?? {}), caps: { ...XP_DEFAULT.caps, ...(me?.rules?.xp?.caps ?? {}) } }
  const rebates = me?.rules?.rebates ?? REBATES
  const pet = me?.pet
  const level = pet?.level ?? 1
  const xp = pet?.xp ?? 0
  const next = pet?.xpForNext ?? 100
  const bonus = pet?.food?.xpBonusPct ?? 0
  const streak = me?.streak ?? 0
  const nextRebate = rebates.find((b) => b.level > level)
  const current = [...rebates].reverse().find((b) => b.level <= level)
  const go = (path: '/quests' | '/rewards' | '/scan' | '/swap' | '/send' | '/candle' | '/level-up' | '/benefits') => { onClose(); router.push(path) }
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ borderRadius: 24, overflow: 'hidden' }}>
        <LinearGradient colors={['#7a64e0', '#3a2b94']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16, gap: 8 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Row gap={6}><GameIcon name="xp" size={26} /><Txt v="tiny" color="rgba(255,255,255,0.7)" style={{ letterSpacing: 1.2 }}>{t('stats.experience')}</Txt></Row>
              <Txt style={{ fontFamily: F.displayBold, fontSize: 30, color: '#fff' }}>{t('stats.level', { n: level })}</Txt>
            </View>
            <Txt style={{ fontFamily: F.display, fontSize: 16, color: C.gold1 }}>{t('stats.xpOf', { xp, next })}</Txt>
          </Row>
          <View style={{ height: 12, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(3, Math.min(100, (xp / Math.max(1, next)) * 100))}%`, height: '100%', borderRadius: 99, backgroundColor: C.gold2 }} />
          </View>
          <Txt v="small" color="rgba(255,255,255,0.85)">
            {pet?.canLevelUp ? t('stats.ready') : t('stats.toLevel', { n: Math.max(0, next - xp), level: level + 1 })}
            {bonus ? t('stats.foodBonus', { n: `${bonus > 0 ? '+' : ''}${bonus}` }) : ''}
          </Txt>
        </LinearGradient>
      </View>
      {pet?.canLevelUp ? <Btn size="lg" full tone="gold" label={t('stats.levelUpNow')} onPress={() => go('/level-up')} /> : null}

      <Section title={t('stats.why')}>
        <Way title={t('stats.feesBack')} body={nextRebate ? t('stats.nextRebate', { pct: nextRebate.pct, level: nextRebate.level }) : t('stats.allFees')} value={t('stats.pctNow', { pct: current?.pct ?? 0 })} color={C.mint3} />
        <Way title={t('stats.evolves')} body={t('stats.evolvesBody')} value={t('stats.lv10')} />
        <Way title={t('stats.drops')} body={t('stats.dropsBody')} value={t('stats.free')} color={C.gold3} />
        <Way title={t('stats.better')} body={t('stats.betterBody')} value={t('stats.more')} />
      </Section>

      <Section title={t('stats.howEarn')}>
        <Way title={t('stats.checkin')} body={streak ? t('stats.streak', { count: streak }) : t('stats.streakNone')} value={`+${x.checkin}`} />
        <Way title={t('stats.quests')} body={t('stats.questsBody')} value="+10–100" />
        <Way title={t('stats.sendTokens')} body={t('stats.sendBody', { n: x.caps.transferPerDay })} value={`+${x.transfer}`} />
        <Way title={t('stats.swap')} body={t('stats.swapBody', { n: x.caps.swapPerDay })} value={`+${x.swap}`} />
        <Way title={t('stats.scan')} body={t('stats.scanBody', { n: x.caps.scanPerDay })} value={`+${x.scan}`} />
        <Way title={t('stats.skip')} body={t('stats.skipBody')} value={`+${x.skip}`} />
        <Way title={t('stats.candle')} body={t('stats.candleBody', { n: x.caps.guessesPerDay })} value={`+${x.guessWin}`} />
        <Way title={t('stats.packs')} body={t('stats.boostsBody')} value="+50–600" />
        <Txt v="tiny" color={C.muted} style={{ paddingVertical: 8 }}>{t('stats.keepFull')}</Txt>
      </Section>

      <Row gap={8}>
        <Btn style={{ flex: 1 }} full label={t('stats.quests')} onPress={() => go('/quests')} />
        <Btn style={{ flex: 1 }} full tone="glass" label={t('stats.allBenefits')} onPress={() => go('/benefits')} />
      </Row>
    </Sheet>
  )
}
