import { useScreenFocused } from '@/lib/use-screen-focused'
import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboView } from '@/components/kibo/kibo-view'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { Btn, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { dialog } from '@/lib/dialog'

// i18n keys under welcome.*, resolved at render
const PERKS: { icon: GameIconName; title: string; body: string }[] = [
  { icon: 'xp', title: 'perkGrow', body: 'perkGrowBody' },
  { icon: 'refund', title: 'perkFees', body: 'perkFeesBody' },
  { icon: 'shield', title: 'perkSafe', body: 'perkSafeBody' },
]

export default function Welcome() {
  const screenFocused = useScreenFocused() // pause the 3D Kibo while another screen is on top
  const { t } = useTranslation()
  const wallet = useSeekerWallet()
  const [busy, setBusy] = useState(false)

  async function connect() {
    setBusy(true)
    try {
      await wallet.connect()
      router.replace('/connecting')
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (!/cancel|declin|reject/i.test(msg)) dialog.alert(t('connecting.failed'), msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen backdrop="deep" edges={['top', 'bottom']}>
      <View style={{ alignItems: 'center', marginTop: 14 }}>
        <Txt style={{ fontFamily: F.displayBold, fontSize: 60, color: '#f4ecff', letterSpacing: -1.5, lineHeight: 66, textShadowColor: 'rgba(141,122,232,0.6)', textShadowRadius: 18 }}>kibo</Txt>
        <Txt v="small" color={C.nightMuted} center>{t('welcome.tagline')}</Txt>
      </View>

      <View style={{ flex: 1, marginHorizontal: -16, minHeight: 240 }}>
        <KiboView mood="happy" pedestal="night" style={{ flex: 1 }} paused={!screenFocused} />
      </View>

      {/* what you get */}
      <Row gap={8} style={{ marginBottom: 14 }}>
        {PERKS.map((p) => (
          <View key={p.title} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 6, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', gap: 2 }}>
            <GameIcon name={p.icon} size={38} />
            <Txt v="small" color="#fff" center numberOfLines={1}>{t(`welcome.${p.title}`)}</Txt>
            <Txt v="tiny" color={C.nightMuted} center numberOfLines={2}>{t(`welcome.${p.body}`)}</Txt>
          </View>
        ))}
      </Row>

      <View style={{ gap: 10, paddingBottom: 6 }}>
        <Btn size="lg" full img="wallet" label={t('welcome.haveWallet')} onPress={connect} loading={busy} />
        <Btn size="lg" full tone="glassDark" img="phone-wallet" label={t('welcome.newHere')} onPress={() => router.push('/create-wallet')} />
        <Row style={{ justifyContent: 'center', gap: 16, marginTop: 4 }}>
          <Row gap={5}><GameIcon name="lock" size={18} /><Txt v="tiny" color={C.nightMuted}>{t('welcome.keysStay')}</Txt></Row>
          <Row gap={5}><GameIcon name="signature" size={18} /><Txt v="tiny" color={C.nightMuted}>{t('welcome.youSign')}</Txt></Row>
        </Row>
      </View>
    </Screen>
  )
}
