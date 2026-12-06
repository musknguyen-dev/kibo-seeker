import { useScreenFocused } from '@/lib/use-screen-focused'
import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { PropsWithChildren, ReactNode, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboView } from '@/components/kibo/kibo-view'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Icon, IconName } from '@/components/ui/icon'
import { GameIcon, GameIconName } from '@/components/ui/game-icon'
import { NetworkSheet } from '@/components/network-sheet'
import { AppearanceSheet, LanguageSheet, useLangLabel } from '@/components/settings-sheets'
import { Btn, Header, Panel, Row, Screen, Toggle, Txt } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { short } from '@/lib/format'
import { useMe } from '@/lib/hooks'
import { usePrefs } from '@/lib/prefs'
import { dialog } from '@/lib/dialog'
import { bioLabel, useSecurity } from '@/lib/security'
import { useSession } from '@/lib/session'
import { clusterKind } from '@/lib/solana/tokens'

// Row accent groups (kept for readability of the list below; the game icons carry their own colours).
type Tint = 'violet' | 'mint' | 'gold' | 'sky' | 'pink' | 'gray'
const cycle = <T,>(list: T[], v: T) => list[(list.indexOf(v) + 1) % list.length]

export default function Profile() {
  const screenFocused = useScreenFocused() // pause the 3D Kibo while another screen is on top
  const { t } = useTranslation()
  const wallet = useSeekerWallet()
  const me = useMe()
  const p = usePrefs()
  const addr = wallet.account?.address ?? ''
  const sgt = me.data?.user?.sgtMint
  const sec = useSecurity()
  const [netSheet, setNetSheet] = useState(false)
  const [sheet, setSheet] = useState<null | 'lang' | 'theme'>(null)
  const langLabel = useLangLabel()
  const netLabel = t(`common.${clusterKind(wallet.chain)}`)

  async function toggleBio(v: boolean) {
    if (!v) return void sec.setBio(false)
    if (!sec.bioKind) return dialog.alert(t('profile.bioMissingTitle'), t('profile.bioMissingBody'), 'finger')
    if (!(await dialog.authorize(t('profile.bioAuthorize')))) return
    const ok = await sec.setBio(true)
    if (!ok) dialog.alert(t('profile.bioFailTitle'), t('profile.bioFailBody'), 'finger')
  }

  function switchNetwork() {
    setNetSheet(true)
  }

  async function disconnect() {
    const ok = await dialog.confirm({
      title: t('profile.disconnect') + '?',
      message: t('profile.disconnectBody'),
      icon: 'logout',
      confirmLabel: t('profile.disconnect'),
      danger: true,
    })
    if (!ok) return
    await wallet.disconnect().catch(() => {})
    await useSession.getState().clear()
    router.replace('/welcome')
  }

  return (
    <Screen backdrop="candy">
      <Header title={t('profile.title')} right={<Btn img="scan" tone="glass" a11y={t('profile.receiveA11y')} onPress={() => router.push('/receive')} />} />
      <ScrollView style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 130, gap: 10 }} showsVerticalScrollIndicator={false}>
        <Panel style={{ flexDirection: 'row', alignItems: 'center', padding: 4, paddingRight: 14, borderRadius: 26 }}>
          <KiboView mini mood="love" style={{ width: 118, height: 134 }} paused={!screenFocused} />
          <View style={{ flex: 1, gap: 6 }}>
            <Txt style={{ fontFamily: F.displayBold, fontSize: 24 }}>{me.data?.pet?.name?.replace(/^Kibo · /, '') ?? 'Kibo'}</Txt>
            <Pressable onPress={async () => { await Clipboard.setStringAsync(addr); dialog.alert(t('common.copied'), short(addr), 'wallet') }}>
              <Row gap={6} style={{ alignSelf: 'flex-start', backgroundColor: C.chip, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 }}>
                <Icon name="wallet" size={14} /><Txt v="small">{short(addr)}</Txt><Icon name="copy" size={14} />
              </Row>
            </Pressable>
            {sgt ? <Row gap={5}><Icon name="shield" size={14} color={C.violet3} /><Txt v="tiny" color={C.violet3}>{t('profile.seeker')}</Txt></Row> : null}
          </View>
        </Panel>
        <Row gap={8}>
          <StatBox v={String(me.data?.pet?.level ?? 1)} l={t('profile.level')} />
          <StatBox v={`${me.data?.rebateTier ?? 0}%`} l={t('profile.feeBack')} color={C.violet2} />
          <StatBox v={String(me.data?.streak ?? 0)} l={t('profile.streak')} />
        </Row>

        <Group title={t('profile.wallet')}>
          <Item icon="wallet" tint="violet" label={t('profile.connected')} sub={`${netLabel} · ${short(addr)}`} onPress={() => WebBrowser.openBrowserAsync(AppConfig.explorerAccount(addr, wallet.chain))} />
          <Item icon="book" tint="violet" label={t('profile.addressBook')} value={t('profile.contacts', { n: p.book.length })} onPress={() => router.push('/address-book')} />
          <Item icon="link" tint="violet" label={t('profile.permissions')} value={t('profile.viewOnly')} last />
        </Group>

        <Group title={t('profile.security')}>
          <Item icon="lock" tint="mint" label={t('profile.passcode')} value={sec.hasPin ? t('common.on') : t('common.off')} onPress={() => router.push({ pathname: '/secure', params: { mode: 'change' } })} />
          <Item icon={sec.bioKind === 'face' ? 'eye' : 'finger'} tint="mint" label={bioLabel(sec.bioKind)} sub={sec.bioKind ? t('profile.bioSub') : t('profile.bioNotOnPhone')} right={<Toggle on={sec.bioEnabled} onChange={toggleBio} />} />
          <Item icon="clock" tint="mint" label={t('profile.autoLock')} value={p.autoLockMin === 0 ? t('profile.immediately') : t('profile.afterMin', { n: p.autoLockMin })} onPress={() => p.set({ autoLockMin: cycle([0, 1, 5, 15], p.autoLockMin) })} />
          <Item icon="shield" tint="mint" label={t('profile.confirmEvery')} sub={t('profile.confirmEverySub')} right={<Toggle on={p.confirmEvery} onChange={async (v) => { if (!v && !(await dialog.authorize(t('profile.confirmOffAuthorize')))) return; p.set({ confirmEvery: v }) }} />} />
          <Item icon="key" tint="mint" label={t('profile.recovery')} sub={t('profile.recoveryBody')} last />
        </Group>

        <Group title={t('profile.trading')}>
          <Item icon="sliders" tint="gold" label={t('profile.slippage')} value={`${(p.slippageBps / 100).toFixed(1)}%`} onPress={() => p.set({ slippageBps: cycle([30, 50, 100, 200], p.slippageBps) })} />
          <Item icon="bolt" tint="gold" label={t('profile.priority')} value={t(`profile.${p.priority}`)} onPress={() => p.set({ priority: cycle(['auto', 'fast', 'none'] as const, p.priority) })} />
          <Item icon="shield" tint="gold" label={t('profile.warnRisky')} right={<Toggle on={p.warnRisky} onChange={(v) => p.set({ warnRisky: v })} />} />
          <Item icon="globe" tint="gold" label={t('profile.network')} value={netLabel} onPress={switchNetwork} last />
        </Group>

        <Group title={t('profile.preferences')}>
          <Item icon="coin" tint="sky" label={t('profile.currency')} value="USD" />
          <Item icon="globe" tint="sky" label={t('settings.language')} value={langLabel} onPress={() => setSheet('lang')} />
          <Item icon="moon" tint="sky" label={t('settings.appearance')} value={t(`settings.${p.theme}`)} onPress={() => setSheet('theme')} />
          <Item icon="eye" tint="sky" label={t('home.hideSmall')} right={<Toggle on={p.hideSmall} onChange={(v) => p.set({ hideSmall: v })} />} />
          <Item icon="sound" tint="sky" label={t('profile.sound')} right={<Toggle on={p.sound} onChange={(v) => p.set({ sound: v })} />} last />
        </Group>

        <Group title={t('profile.kibo')}>
          <Item icon="evolve" tint="pink" label={t('profile.evolution')} value={t('profile.evolutionValue', { n: 10, form: t(`profile.forms.${me.data?.pet?.form ?? 'baby'}`, { defaultValue: me.data?.pet?.form ?? 'baby' }) })} />
          <Item icon="heart" tint="pink" label={t('profile.rename')} value={me.data?.pet?.name?.replace(/^Kibo · /, '') ?? '—'} onPress={() => router.push('/rename')} />
          <Item icon="refund" tint="pink" label={t('profile.rebates')} value={t('profile.weekly')} last />
        </Group>

        <Group title={t('profile.support')}>
          <Item icon="help" tint="gray" label={t('profile.help')} onPress={() => WebBrowser.openBrowserAsync('https://docs.solanamobile.com')} />
          <Item icon="chat" tint="gray" label={t('profile.report')} onPress={() => WebBrowser.openBrowserAsync('https://github.com')} />
          <Item icon="doc" tint="gray" label={t('profile.terms')} />
          <Item icon="doc" tint="gray" label={t('profile.dataBy')} value="v1.0.0" onPress={() => WebBrowser.openBrowserAsync('https://www.coingecko.com/en/api')} last />
        </Group>

        <Btn size="lg" full tone="glass" img="logout" label={t('profile.disconnect')} onPress={disconnect} style={{ marginTop: 6 }} />
      </ScrollView>
      <NetworkSheet visible={netSheet} onClose={() => setNetSheet(false)} />
      <LanguageSheet visible={sheet === 'lang'} onClose={() => setSheet(null)} />
      <AppearanceSheet visible={sheet === 'theme'} onClose={() => setSheet(null)} />
    </Screen>
  )
}

function StatBox({ v, l, color }: { v: string; l: string; color?: string }) {
  return (
    <Panel style={{ flex: 1, alignItems: 'center', paddingVertical: 10 }}>
      <Txt style={{ fontFamily: F.display, fontSize: 22, color: color ?? C.ink }}>{v}</Txt>
      <Txt v="tiny" color={C.muted}>{l}</Txt>
    </Panel>
  )
}
function Group({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={{ gap: 6, marginTop: 6 }}>
      <Txt v="tiny" color={C.muted} style={{ letterSpacing: 1, marginLeft: 6 }}>{title.toUpperCase()}</Txt>
      <Panel style={{ paddingVertical: 2 }}>{children}</Panel>
    </View>
  )
}
function Item({ icon, label, sub, value, right, onPress, last }: { icon: GameIconName; tint: Tint; label: string; sub?: string; value?: string; right?: ReactNode; onPress?: () => void; last?: boolean }) {
  return (
    <Pressable disabled={!onPress} onPress={onPress}>
      <Row style={{ paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>
        <GameIcon name={icon} size={34} />
        <View style={{ flex: 1 }}>
          <Txt>{label}</Txt>
          {sub ? <Txt v="tiny" color={C.muted}>{sub}</Txt> : null}
        </View>
        {value ? <Txt v="small" color={C.muted}>{value}</Txt> : null}
        {right}
        {onPress && !right ? <Icon name="chev" size={16} color={C.muted} /> : null}
      </Row>
    </Pressable>
  )
}
