import { useQueryClient } from '@tanstack/react-query'
import { Address } from '@solana/kit'
import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { OUTFIT_THUMBS } from '@/assets/outfits'
import { PACK_ART } from '@/assets/gacha'
import { PackPrice } from '@/components/gacha/gacha-section'
import { PackPhase, PackView } from '@/components/gacha/pack-view'
import { Reveal } from '@/components/gacha/reveal'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { GameIcon } from '@/components/ui/game-icon'
import { Btn, Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { ApiError } from '@/lib/api'
import { dialog } from '@/lib/dialog'
import { GachaPack, OpenResult, openPack, PACK_STYLE, PackId, Tier, TIER_COLOR, TIER_GLOW, TIERS, useGacha } from '@/lib/gacha'
import { usePortfolio } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { notify } from '@/lib/notifications'
import { equipItem } from '@/lib/shop'
import { clusterKind } from '@/lib/solana/tokens'
import { confirm } from '@/lib/solana/tx'
import { useDark } from '@/lib/theme-mode'
import { isRejection, prepareTransfer } from '@/lib/transfer'

const ORDER: PackId[] = ['pouch', 'chest', 'vault']
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const pctOf = (x: number) => `${(x * 100).toFixed(x < 0.01 ? 1 : x < 0.1 ? 1 : 0)}%`

export default function GachaScreen() {
  const { t } = useTranslation()
  const dark = useDark()
  const qc = useQueryClient()
  const params = useLocalSearchParams<{ pack?: string }>()
  const g = useGacha()
  const p = usePortfolio()
  const wallet = useSeekerWallet()
  const [packId, setPackId] = useState<PackId>((ORDER.includes(params.pack as PackId) ? params.pack : 'pouch') as PackId)
  const [phase, setPhase] = useState<PackPhase>('idle')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<OpenResult | null>(null)
  const [shown, setShown] = useState<OpenResult | null>(null)
  const [odds, setOdds] = useState(false)

  const pack = g.data?.packs.find((x) => x.id === packId)
  const st = PACK_STYLE[packId]
  const bites = g.data?.bites ?? 0
  const kibo = g.data?.pay.mint ? p.all.find((h) => h.mint === g.data!.pay.mint) : undefined
  const sol = p.all.find((h) => h.mint === 'SOL')
  const kiboBal = kibo ? Number(kibo.amount) / 10 ** kibo.decimals : 0
  const solBal = sol?.ui ?? 0
  const onDevnet = clusterKind(wallet.chain) === 'devnet'
  const glow = result ? TIER_GLOW[result.tier] : '#ffd36b'

  const blocker = (pk?: GachaPack): string | null => {
    if (!pk) return t('common.loading')
    if (!pk.available) return t('gacha.unavailable')
    if ((g.data?.level ?? 1) < pk.minLevel) return t('gacha.needLevel', { n: pk.minLevel })
    if (pk.today >= pk.perDay) return t('gacha.limitReached')
    if (pk.currency !== 'bites' && !onDevnet) return t('outfit.switchDevnet')
    if (pk.currency === 'bites' && bites < pk.price) return t('outfit.needBites', { n: pk.price - bites })
    if (pk.currency === 'kibo' && kiboBal < pk.price) return t('outfit.needKibo', { n: Math.ceil(pk.price - kiboBal) })
    if (pk.currency === 'sol' && solBal < pk.price + 0.002) return t('gacha.needSol', { n: (pk.price + 0.002 - solBal).toFixed(3) })
    return null
  }
  const block = blocker(pack)

  async function open() {
    if (!pack || block || busy) return
    if (pack.currency !== 'bites') {
      const ok = await dialog.confirm({
        title: t('gacha.confirmTitle', { pack: t(`gacha.pack.${pack.id}`) }),
        icon: pack.currency === 'kibo' ? 'coin' : 'wallet',
        rows: [
          { label: t('outfit.price'), value: `${pack.price} ${pack.currency.toUpperCase()}` },
          { label: t('common.network'), value: 'Devnet' },
          { label: t('gacha.legendaryLabel'), value: pctOf(pack.odds.legendary) },
        ],
        warning: t('gacha.confirmWarning'),
        confirmLabel: t('gacha.open'),
        tone: 'gold',
      })
      if (!ok) return
      if (!(await dialog.authorize(t('gacha.authorize', { n: pack.price, cur: pack.currency.toUpperCase(), pack: t(`gacha.pack.${pack.id}`) })))) return
    }
    setBusy(true)
    setResult(null)
    setPhase('shake')
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    try {
      let sig: string | undefined
      if (pack.currency !== 'bites') {
        const token = pack.currency === 'kibo' ? kibo : sol
        if (!token || !wallet.account || !g.data?.pay.treasury) throw new Error(t('gacha.unavailable'))
        const raw = pack.currency === 'kibo' ? BigInt(Math.round(pack.price * 10 ** token.decimals)) : BigInt(Math.round(pack.price * 1e9))
        const prep = await prepareTransfer(wallet.client.rpc, { owner: wallet.account.address as Address, to: g.data.pay.treasury as Address, token, raw, priority: 'auto' })
        if (!prep.sim.ok) throw new Error(t('outfit.simFailed'))
        sig = await wallet.signAndSend(await prep.rebuild().catch(() => prep.wire))
        if ((await confirm(wallet.client.rpc, sig)) === 'failed') throw new Error(t('outfit.payFailed'))
      }
      let r: OpenResult | null = null
      for (let k = 0; k < 4 && !r; k++) {
        try {
          r = await openPack(pack.id, sig)
        } catch (e) {
          if (!(sig && e instanceof ApiError && e.code === 'PAYMENT_INVALID' && k < 3)) throw e
          await sleep(2500)
        }
      }
      setResult(r)
      setPhase('open')
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
      if (r && (r.tier === 'epic' || r.tier === 'legendary')) {
        notify({ type: 'reward', title: { k: `gacha.notif.${r.tier}` }, body: r.prize.type === 'outfit' ? { k: `outfit.items.${r.prize.itemId}` } : { k: r.prize.type === 'bites' ? 'gacha.win.bites' : 'gacha.win.kibo', p: { n: r.prize.amount } } })
      }
    } catch (e) {
      setPhase('idle')
      const msg = e instanceof Error ? e.message : String(e)
      if (!isRejection(msg)) dialog.alert(t('gacha.failed'), e instanceof ApiError ? t(`gacha.err.${e.code}`, { defaultValue: e.message }) : msg)
    } finally {
      setBusy(false)
      qc.invalidateQueries({ queryKey: ['gacha'] })
      qc.invalidateQueries({ queryKey: ['me'] })
      qc.invalidateQueries({ queryKey: ['shop'] })
      qc.invalidateQueries({ queryKey: ['holdings'] })
    }
  }

  function closeReveal() {
    setShown(null)
    setResult(null)
    setPhase('idle')
  }
  async function wear() {
    if (shown?.prize.type !== 'outfit') return
    const { itemId } = shown.prize
    const slot = itemId === 'bunny-ears' || itemId === 'galaxy-crown' ? 'head' : itemId === 'star-shades' ? 'face' : itemId === 'gold-medal' ? 'neck' : 'back'
    await equipItem(slot, itemId).catch(() => {})
    qc.invalidateQueries({ queryKey: ['me'] })
    closeReveal()
    router.push('/outfit')
  }

  const tierPrize = (pk: GachaPack, tier: Tier) => {
    const z = pk.prizes
    if (tier === 'common') return t('gacha.prize.common', { b0: z.common.bites[0], b1: z.common.bites[1], k0: z.common.kibo[0], k1: z.common.kibo[1] })
    if (tier === 'rare') return t('gacha.prize.rare', { k0: z.rare.kibo[0], k1: z.rare.kibo[1] })
    if (tier === 'epic') return t('gacha.prize.epic', { b: z.epic.bites.toLocaleString('en-US') })
    return t('gacha.prize.legendary', { k: z.legendary.kibo })
  }

  return (
    <Screen backdrop="dusk" edges={['top', 'bottom']}>
      <Header
        title={t('gacha.title')}
        onBack={goBack}
        right={
          <Row gap={6}>
            <View style={{ backgroundColor: C.chip, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14 }}><PackPrice currency="bites" price={bites} /></View>
            <View style={{ backgroundColor: C.chip, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14 }}><PackPrice currency="kibo" price={Math.floor(kiboBal)} /></View>
          </Row>
        }
      />
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
        {/* pack picker */}
        <Row gap={8}>
          {ORDER.map((id) => {
            const on = id === packId
            return (
              <Pressable key={id} disabled={busy} onPress={() => { Haptics.selectionAsync().catch(() => {}); setPackId(id); setPhase('idle') }} style={{ flex: 1 }} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <View style={{ alignItems: 'center', paddingVertical: 6, borderRadius: 18, backgroundColor: on ? C.surface : C.chip, borderWidth: on ? 2 : 1, borderColor: on ? PACK_STYLE[id].accent : C.line }}>
                  <Image source={PACK_ART[id]} style={{ width: 40, height: 40 }} contentFit="contain" cachePolicy="memory" />
                  <Txt v="tiny" style={{ fontFamily: on ? F.bodyBlack : undefined }} numberOfLines={1}>{t(`gacha.pack.${id}`)}</Txt>
                </View>
              </Pressable>
            )
          })}
        </Row>

        {/* stage */}
        <View style={{ height: 300, borderRadius: 28, overflow: 'hidden' }}>
          <LinearGradient colors={dark ? st.gradDark : st.grad} style={{ position: 'absolute', inset: 0 }} />
          <PackView key={packId} pack={packId} phase={phase} glow={glow} style={{ flex: 1 }} onOpened={() => setShown(result)} paused={!!shown} />
          {pack ? (
            <View style={{ position: 'absolute', left: 14, top: 12, right: 14, flexDirection: 'row', justifyContent: 'space-between' }}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                <Txt v="tiny" color="#2a1f4a" style={{ fontFamily: F.bodyBlack }}>{t('gacha.todayLeft', { n: Math.max(0, pack.perDay - pack.today), total: pack.perDay })}</Txt>
              </View>
              <Pressable onPress={() => setOdds(true)} hitSlop={8} accessibilityRole="button" style={{ backgroundColor: 'rgba(255,255,255,0.85)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                <Txt v="tiny" color="#2a1f4a" style={{ fontFamily: F.bodyBlack }}>{t('gacha.seeOdds')}</Txt>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* pity */}
        {pack ? (
          <Panel style={{ gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="small">{t('gacha.pity', { tier: t(`outfit.rarity.${pack.pity.tier}`), n: Math.max(1, pack.pity.every - pack.sincePity) })}</Txt>
              <Txt v="tiny" color={C.muted}>{`${pack.sincePity}/${pack.pity.every}`}</Txt>
            </Row>
            <View style={{ height: 10, borderRadius: 99, backgroundColor: C.tintStrong, overflow: 'hidden' }}>
              <LinearGradient colors={[TIER_COLOR[pack.pity.tier], TIER_GLOW[pack.pity.tier]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.min(100, (pack.sincePity / pack.pity.every) * 100)}%`, height: '100%', borderRadius: 99 }} />
            </View>
          </Panel>
        ) : null}

        {/* open */}
        <Btn
          size="lg"
          full
          tone={block ? 'glass' : 'gold'}
          disabled={!!block || busy}
          loading={busy}
          label={block ?? (pack ? t('gacha.openFor', { price: `${pack.price.toLocaleString('en-US')} ${pack.currency === 'bites' ? 'Bites' : pack.currency.toUpperCase()}` }) : '')}
          onPress={open}
        />

        {/* what's inside */}
        {g.data && pack ? (
          <Panel style={{ gap: 10 }}>
            <Txt v="h3">{t('gacha.inside')}</Txt>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {(['legendary', 'epic', 'rare'] as const).flatMap((tier) =>
                g.data!.items[tier].map((id) => (
                  <View key={id} style={{ width: 64, alignItems: 'center', gap: 2 }}>
                    <View style={{ width: 58, height: 58, borderRadius: 16, backgroundColor: `${TIER_COLOR[tier]}26`, borderWidth: 1.5, borderColor: TIER_COLOR[tier], alignItems: 'center', justifyContent: 'center' }}>
                      {OUTFIT_THUMBS[id] ? <Image source={OUTFIT_THUMBS[id]} style={{ width: 48, height: 48 }} contentFit="contain" cachePolicy="memory" /> : null}
                    </View>
                    <Txt style={{ fontSize: 9, fontFamily: F.bodyBlack, color: TIER_COLOR[tier] }}>{t(`outfit.rarity.${tier}`)}</Txt>
                  </View>
                )),
              )}
              <View style={{ width: 64, alignItems: 'center', gap: 2 }}>
                <View style={{ width: 58, height: 58, borderRadius: 16, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}><GameIcon name="bites" size={40} /></View>
                <Txt style={{ fontSize: 9, fontFamily: F.bodyBlack, color: C.muted }}>Bites</Txt>
              </View>
              <View style={{ width: 64, alignItems: 'center', gap: 2 }}>
                <View style={{ width: 58, height: 58, borderRadius: 16, backgroundColor: C.tint, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#7c5cf0', alignItems: 'center', justifyContent: 'center' }}><Txt style={{ color: '#fff', fontFamily: F.displayBold, fontSize: 18 }}>K</Txt></View>
                </View>
                <Txt style={{ fontSize: 9, fontFamily: F.bodyBlack, color: C.muted }}>KIBO</Txt>
              </View>
            </Row>
            <Txt v="tiny" color={C.muted}>{t('gacha.dupNote', { r: g.data.duplicateBites.rare, e: g.data.duplicateBites.epic, l: g.data.duplicateBites.legendary })}</Txt>
          </Panel>
        ) : null}

        {/* recent pulls */}
        {g.data?.recent.length ? (
          <Panel style={{ gap: 6 }}>
            <Txt v="h3">{t('gacha.recent')}</Txt>
            {g.data.recent.slice(0, 6).map((r, i) => (
              <Row key={i} gap={10}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: TIER_COLOR[r.tier] }} />
                <Txt v="small" style={{ flex: 1 }} numberOfLines={1}>
                  {r.prize.type === 'outfit' ? t(`outfit.items.${r.prize.itemId}`, { defaultValue: r.prize.itemId }) : r.prize.type === 'bites' ? t('gacha.win.bites', { n: r.prize.amount }) : t('gacha.win.kibo', { n: r.prize.amount })}
                </Txt>
                <Txt v="tiny" color={TIER_COLOR[r.tier]} style={{ fontFamily: F.bodyBlack }}>{t(`outfit.rarity.${r.tier}`)}</Txt>
              </Row>
            ))}
          </Panel>
        ) : null}
        <Txt v="tiny" color={C.muted} center>{t('gacha.footnote')}</Txt>
      </ScrollView>

      {/* odds sheet: every number the server uses */}
      <Modal visible={odds} transparent animationType="slide" onRequestClose={() => setOdds(false)}>
        <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 1 }} onPress={() => setOdds(false)} />
          <View style={{ backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 18, gap: 10, paddingBottom: 34 }}>
            <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
            <Txt style={{ fontFamily: F.displayBold, fontSize: 20 }}>{t('gacha.oddsTitle', { pack: t(`gacha.pack.${packId}`) })}</Txt>
            {pack
              ? [...TIERS].reverse().map((tier) => (
                  <Row key={tier} gap={10} style={{ padding: 12, borderRadius: 16, backgroundColor: C.surface }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: TIER_COLOR[tier] }} />
                    <View style={{ flex: 1 }}>
                      <Txt v="body" style={{ color: TIER_COLOR[tier] }}>{t(`outfit.rarity.${tier}`)}</Txt>
                      <Txt v="tiny" color={C.muted}>{tierPrize(pack, tier)}</Txt>
                    </View>
                    <Txt style={{ fontFamily: F.bodyBlack, fontSize: 16 }}>{pctOf(pack.odds[tier])}</Txt>
                  </Row>
                ))
              : null}
            {pack ? <Txt v="small" color={C.muted}>{t('gacha.oddsPity', { tier: t(`outfit.rarity.${pack.pity.tier}`), n: pack.pity.every, d: pack.perDay })}</Txt> : null}
          </View>
        </View>
      </Modal>

      <Reveal
        result={shown}
        onClose={closeReveal}
        onAgain={() => { closeReveal(); setTimeout(open, 250) }}
        onWear={shown?.prize.type === 'outfit' && !shown.duplicate ? wear : undefined}
        againLabel={pack ? t('gacha.again', { price: `${pack.price} ${pack.currency === 'bites' ? 'Bites' : pack.currency.toUpperCase()}` }) : ''}
        canAgain={!blocker(pack ? { ...pack, today: pack.today } : undefined)}
      />
    </Screen>
  )
}
