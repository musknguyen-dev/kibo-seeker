import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Row, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'

// The onboarding steps shown on every setup screen, so people always know where they are (i18n keys under onboarding.steps).
export const STEPS = ['wallet', 'signIn', 'secure', 'hatch', 'name'] as const

export function StepBar({ current, dark = false }: { current: number; dark?: boolean }) {
  const { t } = useTranslation()
  const ink = dark ? '#f4ecff' : C.ink
  const muted = dark ? C.nightMuted : C.muted
  return (
    <View style={{ alignSelf: 'stretch', marginTop: 6, marginBottom: 4 }}>
      <Row gap={0} style={{ alignItems: 'flex-start' }}>
        {STEPS.map((s, i) => {
          const done = i < current
          const on = i === current
          return (
            <View key={s} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
              <Row gap={0} style={{ alignSelf: 'stretch', alignItems: 'center' }}>
                <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i === 0 ? 'transparent' : i <= current ? C.gold2 : dark ? 'rgba(255,255,255,0.14)' : C.tintStrong }} />
                <View
                  style={{
                    width: on ? 30 : 24, height: on ? 30 : 24, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
                    backgroundColor: done ? C.mint2 : on ? C.gold2 : dark ? 'rgba(255,255,255,0.1)' : C.surface,
                    borderWidth: on ? 3 : 0, borderColor: dark ? 'rgba(255,233,170,0.35)' : 'rgba(233,164,50,0.3)',
                  }}
                >
                  {done ? <Icon name="check" size={13} color="#fff" stroke={3} /> : <Txt v="tiny" color={on ? C.goldInk : muted}>{i + 1}</Txt>}
                </View>
                <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i === STEPS.length - 1 ? 'transparent' : i < current ? C.gold2 : dark ? 'rgba(255,255,255,0.14)' : C.tintStrong }} />
              </Row>
              <Txt v="tiny" color={on || done ? ink : muted}>{t(`onboarding.steps.${s}`)}</Txt>
            </View>
          )
        })}
      </Row>
    </View>
  )
}

/** A numbered guide card with painted art: used for "how to set up a wallet". */
export function GuideStep({ n, icon, title, body, dark = false, last = false }: { n: number; icon: GameIconName; title: string; body: string; dark?: boolean; last?: boolean }) {
  const { t } = useTranslation()
  return (
    <Row gap={12} style={{ alignItems: 'stretch' }}>
      <View style={{ alignItems: 'center', width: 54 }}>
        <View style={{ width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: dark ? 'rgba(255,255,255,0.08)' : C.surface }}>
          <GameIcon name={icon} size={44} />
        </View>
        {!last ? <View style={{ width: 2, flex: 1, minHeight: 10, marginVertical: 4, borderRadius: 1, backgroundColor: dark ? 'rgba(255,255,255,0.14)' : C.line }} /> : null}
      </View>
      <View style={{ flex: 1, paddingTop: 4, paddingBottom: last ? 0 : 12 }}>
        <Row gap={6}>
          <Txt v="tiny" color={C.gold2}>{t('onboarding.step', { n })}</Txt>
        </Row>
        <Txt style={{ fontFamily: F.display, fontSize: 17, color: dark ? '#fff' : C.ink }}>{title}</Txt>
        <Txt v="small" color={dark ? C.nightMuted : C.muted}>{body}</Txt>
      </View>
    </Row>
  )
}

export function Tip({ icon, children, tone = 'mint' }: { icon: GameIconName; children: ReactNode; tone?: 'mint' | 'gold' | 'coral' }) {
  const bg = tone === 'mint' ? 'rgba(35,156,118,0.16)' : tone === 'gold' ? 'rgba(233,164,50,0.16)' : 'rgba(217,95,80,0.16)'
  const fg = tone === 'mint' ? '#8fe0bf' : tone === 'gold' ? '#f3cf86' : '#f3a99d'
  return (
    <Row gap={10} style={{ padding: 10, borderRadius: 16, backgroundColor: bg }}>
      <GameIcon name={icon} size={30} />
      <Txt v="small" color={fg} style={{ flex: 1 }}>{children}</Txt>
    </Row>
  )
}
