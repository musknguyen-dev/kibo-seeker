import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboView } from '@/components/kibo/kibo-view'
import { Btn, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F, TONES } from '@/constants/theme'
import { api, ApiError } from '@/lib/api'
import { useMe } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { notify } from '@/lib/notifications'
import { dialog } from '@/lib/dialog'

const LADDER: [number, number][] = [[5, 25], [10, 50], [15, 75], [20, 100]]

// Shown when Kibo has enough XP. The server writes the new level into the NFT's Attributes (devnet).
export default function LevelUp() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const me = useMe()
  const [busy, setBusy] = useState(false)
  const level = (me.data?.pet?.level ?? 1) + 1
  async function claim() {
    setBusy(true)
    try {
      await api('/kibo/level-up', { body: {}, timeoutMs: 45000 })
      notify({ type: 'levelup', title: { k: 'notifs.levelUp', p: { n: level } }, body: { k: 'notifs.levelUpBody' } })
      await qc.invalidateQueries({ queryKey: ['me'] })
      goBack()
    } catch (e) {
      dialog.alert(t('levelUp.title'), e instanceof ApiError ? e.message : t('errors.generic'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Screen backdrop="royal" edges={['top', 'bottom']}>
      <View style={{ flex: 1, marginHorizontal: -16 }}><KiboView mood="celebrate" pedestal="gold" style={{ flex: 1 }} /></View>
      <Row style={{ alignSelf: 'center', backgroundColor: C.gold2, paddingHorizontal: 24, paddingVertical: 8, borderRadius: 20, marginTop: -20 }} gap={10}>
        <Txt style={{ fontFamily: F.displayBold, fontSize: 22, color: C.goldInk, letterSpacing: 2 }}>{t('levelUp.title')}</Txt>
        <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ fontFamily: F.displayBold, fontSize: 30, color: TONES.violet.b }}>{level}</Txt></View>
      </Row>
      <Panel style={{ marginTop: 16 }}>
        <Row style={{ justifyContent: 'space-around' }}>
          {LADDER.map(([lv, pct]) => (
            <View key={lv} style={{ alignItems: 'center' }}>
              <Txt v="small" color={level >= lv ? C.violet3 : C.muted}>{t('rewards.lv', { n: lv })}</Txt>
              <Txt style={{ fontFamily: F.display, fontSize: 16, color: lv === 20 ? C.gold3 : level >= lv ? C.violet3 : C.ink }}>{`${pct}%`}</Txt>
            </View>
          ))}
        </Row>
        <Txt v="tiny" color={C.muted} center style={{ marginTop: 6 }}>{t('levelUp.full', { n: 20 })}</Txt>
      </Panel>
      <View style={{ gap: 10, marginTop: 14 }}>
        <Btn size="lg" full tone="gold" label={t('levelUp.claim')} loading={busy} onPress={claim} />
        <Btn size="md" full tone="glassDark" label={t('common.close')} onPress={() => goBack()} />
      </View>
    </Screen>
  )
}
