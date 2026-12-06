import { useQueryClient } from '@tanstack/react-query'
import { Modal, Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Icon } from '@/components/ui/icon'
import { Row, Txt } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { usePrefs } from '@/lib/prefs'
import { clusterKind } from '@/lib/solana/tokens'
import { notify } from '@/lib/notifications'

// Titles / bodies are i18n keys (netSheet.<kind>Title / <kind>Body), resolved at render. Dots use fixed colours.
const INFO: Record<'devnet' | 'mainnet', { title: string; body: string; dot: string }> = {
  devnet: { title: 'netSheet.devnetTitle', body: 'netSheet.devnetBody', dot: C.gold2 },
  mainnet: { title: 'netSheet.mainnetTitle', body: 'netSheet.mainnetBody', dot: C.mint2 },
}

/** Small pill showing the current network; tap to open the picker. */
export function NetworkPill({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation()
  const netIndex = usePrefs((s) => s.netIndex)
  const kind = clusterKind(AppConfig.networks[netIndex]?.id ?? 'solana:devnet')
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('netSheet.pillA11y', { name: t(INFO[kind].title) })}>
      <Row gap={5} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, backgroundColor: 'rgba(88,68,200,0.1)' }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: INFO[kind].dot }} />
        <Txt v="tiny" color={C.violet3}>{kind === 'devnet' ? t('common.devnet') : t('common.mainnet')}</Txt>
        <Icon name="chevd" size={12} color={C.violet3} />
      </Row>
    </Pressable>
  )
}

/** Bottom sheet to switch between Devnet and Mainnet. */
export function NetworkSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const netIndex = usePrefs((s) => s.netIndex)
  const set = usePrefs((s) => s.set)
  function pick(i: number) {
    onClose()
    if (i === netIndex) return
    set({ netIndex: i })
    qc.invalidateQueries()
    const kind = clusterKind(AppConfig.networks[i].id)
    notify({ type: 'network', title: { k: 'netSheet.switched', p: { name: t(INFO[kind].title) } }, body: { k: kind === 'mainnet' ? 'netSheet.realFunds' : 'netSheet.testFunds' }, toast: 'info', icon: 'globe' })
  }
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 18, gap: 10 }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
          <Txt style={{ fontFamily: F.displayBold, fontSize: 20, color: C.ink }}>{t('common.network')}</Txt>
          {AppConfig.networks.map((n, i) => {
            const kind = clusterKind(n.id)
            const on = i === netIndex
            return (
              <Pressable key={n.id} onPress={() => pick(i)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
                <Row gap={12} style={{ padding: 14, borderRadius: 20, backgroundColor: C.surface, borderWidth: on ? 2 : 1, borderColor: on ? C.violet2 : C.line }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: INFO[kind].dot }} />
                  <View style={{ flex: 1 }}>
                    <Txt>{t(INFO[kind].title)}</Txt>
                    <Txt v="small" color={C.muted}>{t(INFO[kind].body)}</Txt>
                  </View>
                  <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? C.violet2 : C.line, alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: C.violet2 }} /> : null}
                  </View>
                </Row>
              </Pressable>
            )
          })}
          <Txt v="tiny" color={C.muted} center>{t('netSheet.same')}</Txt>
        </SafeAreaView>
      </View>
    </Modal>
  )
}
