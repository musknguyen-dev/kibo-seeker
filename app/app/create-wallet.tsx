import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useState } from 'react'
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { GuideStep, StepBar, Tip } from '@/components/onboarding'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Icon } from '@/components/ui/icon'
import { Btn, Header, Row, Screen, Txt } from '@/components/ui/kit'
import { C } from '@/constants/theme'
import { goBack } from '@/lib/nav'
import { dialog } from '@/lib/dialog'

// Logos from each wallet's official site. TODO before store release: bundle the official brand-kit files.
const WALLETS = [
  { id: 'seedvault', name: 'Seed Vault', logo: 'https://framerusercontent.com/images/9adTturzH0ZQJzW8k9kigGzkuw.png', pkg: null },
  { id: 'phantom', name: 'Phantom', logo: 'https://phantom.com/_web_platform_assets/apple-touch-icon.png', pkg: 'app.phantom' },
  { id: 'solflare', name: 'Solflare', logo: 'https://www.solflare.com/wp-content/themes/solflare-web-2024/static/ui/favicon/apple-touch-icon.png', pkg: 'com.solflare.mobile' },
] as const

/**
 * New to crypto: explain the three things that actually matter (get a wallet app, back up the recovery phrase,
 * come back and connect), let them pick a wallet, and send them to the store. Kibo never creates or sees keys.
 */
export default function CreateWallet() {
  const { t } = useTranslation()
  const wallet = useSeekerWallet()
  const onSeeker = Platform.constants && (Platform.constants as any).Model === 'Seeker'
  const [pick, setPick] = useState<(typeof WALLETS)[number]['id']>(onSeeker ? 'seedvault' : 'phantom')
  const [busy, setBusy] = useState(false)
  const chosen = WALLETS.find((w) => w.id === pick)!

  async function install() {
    if (!chosen.pkg) {
      dialog.alert(chosen.name, t('createWallet.seedVaultHint'))
      return
    }
    try {
      await Linking.openURL(`market://details?id=${chosen.pkg}`)
    } catch {
      await Linking.openURL(`https://play.google.com/store/apps/details?id=${chosen.pkg}`)
    }
  }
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
      <Header title={t('createWallet.header')} onBack={goBack} dark />
      <StepBar current={0} dark />
      <ScrollView contentContainerStyle={{ gap: 14, paddingTop: 10, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
        {/* the three steps */}
        <View style={{ padding: 14, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
          <GuideStep dark n={1} icon="phone-wallet" title={t('createWallet.step1')} body={t('createWallet.step1Body')} />
          <GuideStep dark n={2} icon="phrase" title={t('createWallet.step2')} body={t('createWallet.step2Body')} />
          <GuideStep dark n={3} icon="egg" title={t('createWallet.step3')} body={t('createWallet.step3Body')} last />
        </View>

        {/* wallet choice */}
        <Txt v="tiny" color={C.nightMuted} style={{ marginLeft: 4, letterSpacing: 1.2 }}>{t('createWallet.choose')}</Txt>
        {WALLETS.map((w) => {
          const on = w.id === pick
          return (
            <Pressable key={w.id} onPress={() => setPick(w.id)} accessibilityRole="radio" accessibilityState={{ selected: on }}>
              <Row style={{ padding: 12, borderRadius: 20, backgroundColor: on ? 'rgba(141,122,232,0.22)' : 'rgba(255,255,255,0.06)', borderWidth: on ? 1.5 : 1, borderColor: on ? 'rgba(190,172,250,0.9)' : 'rgba(255,255,255,0.08)' }}>
                <Image source={{ uri: w.logo }} style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: '#fff' }} />
                <View style={{ flex: 1 }}>
                  <Row gap={6}>
                    <Txt color="#fff">{w.name}</Txt>
                    {w.id === 'seedvault' ? <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: C.gold2 }}><Txt v="tiny" color={C.goldInk}>{onSeeker ? t('createWallet.bestOnSeeker') : t('createWallet.seekerOnly')}</Txt></View> : null}
                  </Row>
                  <Txt v="small" color={C.nightMuted}>{w.pkg ? t('createWallet.storeSub') : t('createWallet.seedVaultSub')}</Txt>
                </View>
                <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: on ? '#cbbcff' : 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: '#cbbcff' }} /> : null}
                </View>
              </Row>
            </Pressable>
          )
        })}

        {/* safety */}
        <Txt v="tiny" color={C.nightMuted} style={{ marginLeft: 4, marginTop: 4, letterSpacing: 1.2 }}>{t('createWallet.keepSafe')}</Txt>
        <Tip icon="key" tone="gold">{t('createWallet.tipNever')}</Tip>
        <Tip icon="shield" tone="mint">{t('createWallet.tipSafe')}</Tip>
        <Row gap={6} style={{ justifyContent: 'center', marginTop: 2 }}>
          <Icon name="info" size={14} color={C.nightMuted} />
          <Txt v="tiny" color={C.nightMuted}>{t('createWallet.lost')}</Txt>
        </Row>
      </ScrollView>

      <View style={{ gap: 10, paddingBottom: 6 }}>
        <Btn size="lg" full img={chosen.pkg ? 'receive' : 'key'} label={chosen.pkg ? t('createWallet.get', { name: chosen.name }) : t('createWallet.openSeedVault')} onPress={install} />
        <Btn size="lg" full tone="glassDark" img="wallet" label={t('createWallet.setUp')} loading={busy} onPress={connect} />
      </View>
    </Screen>
  )
}
