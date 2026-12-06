import { useScreenFocused } from '@/lib/use-screen-focused'
import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { Address } from '@solana/kit'
import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { OUTFIT_THUMBS } from '@/assets/outfits'
import { KiboMood, KiboView } from '@/components/kibo/kibo-view'
import { OUTFIT_IDS, type Outfit, type OutfitSlot } from '@/components/kibo/outfit-3d'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { GameIcon } from '@/components/ui/game-icon'
import { Icon } from '@/components/ui/icon'
import { Btn, Empty, Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { ApiError } from '@/lib/api'
import { dialog } from '@/lib/dialog'
import { usePortfolio } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { notify } from '@/lib/notifications'
import { useOutfit } from '@/lib/outfit'
import { buyItem, equipItem, RARITY_COLOR, ShopItem, SLOT_ORDER, useShop } from '@/lib/shop'
import { clusterKind } from '@/lib/solana/tokens'
import { confirm } from '@/lib/solana/tx'
import { useDark } from '@/lib/theme-mode'
import { isRejection, prepareTransfer } from '@/lib/transfer'

const SUPPORTED = new Set(OUTFIT_IDS) // pieces this app version can draw; newer server items show "update the app"
// Filter for the grid: everything, what you own, one product category, or one wearing slot (tapped around Kibo).
type Filter = 'all' | 'owned' | `cat:${string}` | `slot:${OutfitSlot}`
const KIBO_LOGO = '#7c5cf0'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Price chip: Bites (cookie icon) or $KIBO (violet coin). */
function Price({ item, small }: { item: ShopItem; small?: boolean }) {
  const size = small ? 16 : 20
  if (item.currency === 'gacha') {
    return (
      <Row gap={4} style={{ alignItems: 'center' }}>
        <Icon name="sparkle" size={size - 4} color="#c2479a" />
        <Txt style={{ fontFamily: F.bodyBlack, fontSize: small ? 12 : 14, color: '#c2479a' }}>Gacha</Txt>
      </Row>
    )
  }
  return (
    <Row gap={4} style={{ alignItems: 'center' }}>
      {item.currency === 'bites' ? (
        <GameIcon name="bites" size={size} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: KIBO_LOGO, alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ color: '#fff', fontFamily: F.bodyBlack, fontSize: size * 0.55, lineHeight: size * 0.7 }}>K</Txt>
        </View>
      )}
      <Txt style={{ fontFamily: F.bodyBlack, fontSize: small ? 13 : 15 }}>{item.price.toLocaleString('en-US')}</Txt>
      {item.currency === 'kibo' && !small ? <Txt v="tiny" color={C.muted}>KIBO</Txt> : null}
    </Row>
  )
}

export default function OutfitScreen() {
  const screenFocused = useScreenFocused() // pause the 3D Kibo while another screen is on top
  const { t } = useTranslation()
  const dark = useDark()
  const qc = useQueryClient()
  const shop = useShop()
  const p = usePortfolio()
  const wallet = useSeekerWallet()
  const equipped = useOutfit((s) => s.equipped)
  const [filter, setFilter] = useState<Filter>('all')
  const [pick, setPick] = useState<string | null>(null) // item being tried on
  const [busy, setBusy] = useState<string | null>(null)
  const [cheer, setCheer] = useState(false)
  const [gridW, setGridW] = useState(0) // 3 equal columns whatever the screen width

  const all = useMemo(() => shop.data?.items ?? [], [shop.data])
  const slots = shop.data?.slots?.length ? shop.data.slots : SLOT_ORDER
  // categories come from the server (new ones appear without an app update); keep only those with items
  const cats = useMemo(() => (shop.data?.categories ?? []).filter((c) => all.some((i) => i.category === c.id)), [shop.data, all])
  const matches = (i: ShopItem, f: Filter) => f === 'all' || (f === 'owned' ? i.owned : f.startsWith('cat:') ? i.category === f.slice(4) : i.slot === f.slice(5))
  const items = useMemo(() => all.filter((i) => matches(i, filter)), [all, filter])
  const ownedCount = all.filter((i) => i.owned).length
  const picked = shop.data?.items.find((i) => i.id === pick) ?? null
  const preview: Outfit = useMemo(() => (picked ? { ...equipped, [picked.slot]: picked.id } : equipped), [equipped, picked])
  const bites = shop.data?.bites ?? 0
  const level = shop.data?.level ?? 1
  const kiboPay = shop.data?.kiboPay ?? null
  const kibo = kiboPay ? p.all.find((h) => h.mint === kiboPay.mint) : undefined
  const kiboBal = kibo ? Number(kibo.amount) / 10 ** kibo.decimals : 0
  const onDevnet = clusterKind(wallet.chain) === 'devnet'
  const mood: KiboMood = cheer ? 'celebrate' : picked && !picked.owned ? 'wow' : 'happy'
  const name = (i: ShopItem) => t(`outfit.items.${i.id}`, { defaultValue: i.name })
  const catName = (c: { id: string; name: string }) => t(`outfit.cat.${c.id}`, { defaultValue: c.name })
  const focusSlot: OutfitSlot | null = picked ? picked.slot : filter.startsWith('slot:') ? (filter.slice(5) as OutfitSlot) : null
  // show Kibo's back when what you're looking at is worn on the back
  const showBack = focusSlot === 'back' || (filter.startsWith('cat:') && items.length > 0 && items.every((i) => i.slot === 'back'))
  const left = slots.slice(0, Math.ceil(slots.length / 2))
  const right = slots.slice(Math.ceil(slots.length / 2))
  function pickFilter(f: Filter) {
    Haptics.selectionAsync().catch(() => {})
    setFilter(f)
    if (picked && !matches(picked, f)) setPick(null)
  }

  function choose(i: ShopItem) {
    if (!SUPPORTED.has(i.id)) return
    Haptics.selectionAsync().catch(() => {})
    setPick(pick === i.id ? null : i.id)
  }
  function celebrate() {
    setCheer(true)
    setTimeout(() => setCheer(false), 2200)
  }
  async function wear(i: ShopItem, on: boolean) {
    setBusy(i.id)
    try {
      await equipItem(i.slot, on ? i.id : null)
      qc.invalidateQueries({ queryKey: ['me'] })
      if (on) celebrate()
      setPick(null)
    } catch (e) {
      dialog.alert(t('outfit.title'), e instanceof ApiError ? e.message : t('errors.generic'))
    } finally {
      setBusy(null)
    }
  }

  async function buy(i: ShopItem) {
    const after = i.currency === 'bites' ? bites - i.price : kiboBal - i.price
    const ok = await dialog.confirm({
      title: t('outfit.buyTitle', { name: name(i) }),
      icon: i.currency === 'bites' ? 'bites' : 'coin',
      rows: [
        { label: t('outfit.price'), value: `${i.price.toLocaleString('en-US')} ${i.currency === 'bites' ? 'Bites' : 'KIBO'}` },
        { label: t('outfit.after'), value: `${Math.max(0, Math.round(after * 100) / 100).toLocaleString('en-US')} ${i.currency === 'bites' ? 'Bites' : 'KIBO'}` },
        ...(i.currency === 'kibo' ? [{ label: t('common.network'), value: 'Devnet' }] : []),
      ],
      warning: i.currency === 'kibo' ? t('outfit.kiboWarning') : undefined,
      confirmLabel: t('outfit.buy'),
      tone: 'gold',
    })
    if (!ok) return
    setBusy(i.id)
    try {
      let sig: string | undefined
      if (i.currency === 'kibo') {
        if (!kiboPay || !kibo || !wallet.account) throw new Error(t('outfit.noKibo'))
        const raw = BigInt(i.price) * 10n ** BigInt(kiboPay.decimals)
        const prep = await prepareTransfer(wallet.client.rpc, { owner: wallet.account.address as Address, to: kiboPay.treasury as Address, token: kibo, raw, priority: 'auto' })
        if (!prep.sim.ok) throw new Error(t('outfit.simFailed'))
        if (!(await dialog.authorize(t('outfit.authorize', { n: i.price, name: name(i) })))) return
        sig = await wallet.signAndSend(await prep.rebuild().catch(() => prep.wire))
        const st = await confirm(wallet.client.rpc, sig)
        if (st === 'failed') throw new Error(t('outfit.payFailed'))
      }
      // the server reads the payment from devnet; give a slow RPC a couple of retries
      let done = false
      for (let k = 0; k < 4 && !done; k++) {
        try {
          await buyItem(i.id, sig)
          done = true
        } catch (e) {
          if (!(sig && e instanceof ApiError && e.code === 'PAYMENT_INVALID' && k < 3)) throw e
          await sleep(2500)
        }
      }
      await equipItem(i.slot, i.id).catch(() => {})
      await Promise.all([qc.invalidateQueries({ queryKey: ['shop'] }), qc.invalidateQueries({ queryKey: ['me'] }), qc.invalidateQueries({ queryKey: ['holdings'] })])
      setPick(null)
      celebrate()
      notify({ type: 'reward', title: { k: 'outfit.bought', p: { name: name(i) } }, body: { k: 'outfit.boughtBody' }, sig, chain: sig ? 'solana:devnet' : undefined, toast: 'success', icon: 'outfit' })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (!isRejection(msg)) dialog.alert(t('outfit.buyFailed'), e instanceof ApiError ? t(`outfit.err.${e.code}`, { defaultValue: e.message }) : msg)
    } finally {
      setBusy(null)
    }
  }

  /** A wearing slot beside Kibo: shows what's worn (or being tried on); tap to filter, x to take it off. */
  function SlotBox({ slot }: { slot: OutfitSlot }) {
    const tryId = picked?.slot === slot ? picked.id : null
    const wornId = equipped[slot]
    const showId = tryId ?? wornId
    const worn = wornId ? all.find((i) => i.id === wornId) : undefined
    const on = focusSlot === slot
    return (
      <View style={{ alignItems: 'center', gap: 3, width: 70 }}>
        <Pressable
          onPress={() => pickFilter(filter === `slot:${slot}` ? 'all' : `slot:${slot}`)}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
          accessibilityLabel={t('outfit.slotA11y', { slot: t(`outfit.slot.${slot}`), item: worn ? name(worn) : t('outfit.slotEmpty') })}
        >
          <View
            style={{
              width: 62, height: 62, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
              backgroundColor: on ? (dark ? 'rgba(139,120,238,0.28)' : 'rgba(88,68,200,0.12)') : C.chip,
              borderWidth: on || tryId ? 2 : 1, borderStyle: tryId ? 'dashed' : 'solid',
              borderColor: on || tryId ? C.violet2 : dark ? C.line : 'rgba(255,255,255,0.9)',
            }}
          >
            {showId && OUTFIT_THUMBS[showId] ? <Image source={OUTFIT_THUMBS[showId]} style={{ width: 50, height: 50 }} contentFit="contain" cachePolicy="memory" /> : <Icon name="plus" size={20} color={C.muted} />}
          </View>
        </Pressable>
        {worn && !tryId ? (
          <Pressable
            onPress={() => wear(worn, false)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('outfit.takeOffA11y', { name: name(worn) })}
            style={{ position: 'absolute', top: -5, right: 0, width: 20, height: 20, borderRadius: 10, backgroundColor: dark ? '#3a3266' : '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line }}
          >
            <Icon name="close" size={11} color={C.muted} stroke={3} />
          </Pressable>
        ) : null}
        <Txt v="tiny" color={on ? C.ink : C.muted} style={{ fontFamily: on ? F.bodyBlack : undefined }}>{t(`outfit.slot.${slot}`)}</Txt>
      </View>
    )
  }

  // what the main button does for the item being tried on
  const action = (() => {
    if (!picked) return null
    if (!SUPPORTED.has(picked.id)) return { label: t('outfit.updateApp'), tone: 'glass' as const, disabled: true }
    if (picked.owned) return equipped[picked.slot] === picked.id ? { label: t('outfit.takeOff'), tone: 'glass' as const, run: () => wear(picked, false) } : { label: t('outfit.wear'), tone: 'violet' as const, run: () => wear(picked, true) }
    if (picked.currency === 'gacha') return { label: t('outfit.toGacha'), tone: 'violet' as const, run: () => router.push('/gacha') }
    if (level < picked.minLevel) return { label: t('outfit.needLevel', { n: picked.minLevel }), tone: 'glass' as const, disabled: true }
    if (picked.currency === 'kibo') {
      if (!kiboPay) return { label: t('outfit.kiboOff'), tone: 'glass' as const, disabled: true }
      if (!onDevnet) return { label: t('outfit.switchDevnet'), tone: 'glass' as const, disabled: true }
      if (kiboBal < picked.price) return { label: t('outfit.needKibo', { n: Math.ceil(picked.price - kiboBal) }), tone: 'glass' as const, disabled: true }
    } else if (bites < picked.price) return { label: t('outfit.needBites', { n: picked.price - bites }), tone: 'glass' as const, disabled: true }
    return { label: t('outfit.buyFor', { n: picked.price.toLocaleString('en-US'), cur: picked.currency === 'bites' ? 'Bites' : 'KIBO' }), tone: 'gold' as const, run: () => buy(picked) }
  })()

  return (
    <Screen backdrop="candy" edges={['top', 'bottom']}>
      <Header
        title={t('outfit.title')}
        onBack={goBack}
        right={
          <Row gap={6}>
            <Row gap={4} style={{ backgroundColor: C.chip, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, alignItems: 'center' }}>
              <GameIcon name="bites" size={18} />
              <Txt style={{ fontFamily: F.bodyBlack, fontSize: 13 }}>{bites.toLocaleString('en-US')}</Txt>
            </Row>
            {kiboPay ? (
              <Row gap={4} style={{ backgroundColor: C.chip, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14, alignItems: 'center' }}>
                <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: KIBO_LOGO, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt style={{ color: '#fff', fontFamily: F.bodyBlack, fontSize: 9, lineHeight: 11 }}>K</Txt>
                </View>
                <Txt style={{ fontFamily: F.bodyBlack, fontSize: 13 }}>{kiboBal.toLocaleString('en-US', { maximumFractionDigits: 2 })}</Txt>
              </Row>
            ) : null}
          </Row>
        }
      />

      {/* stage: Kibo in the middle, wearing slots on both sides (tap a slot to see what fits there) */}
      <View style={{ height: 312, flexDirection: 'row', alignItems: 'center', marginHorizontal: -8, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
        <View style={{ gap: 14 }}>
          {left.map((s) => <SlotBox key={s} slot={s} />)}
        </View>
        <View style={{ flex: 1, height: '100%' }}>
          <KiboView mood={mood} pedestal="gold" outfit={preview} turn={showBack ? Math.PI * 0.82 : 0} style={{ flex: 1 }} a11yLabel={t('outfit.previewA11y')} paused={!screenFocused} />
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 2, alignItems: 'center' }}>
            {picked ? (
              <Row gap={6} style={{ backgroundColor: dark ? C.surface : 'rgba(255,255,255,0.92)', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14, alignItems: 'center', maxWidth: '100%' }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: RARITY_COLOR[picked.rarity] }} />
                <Txt v="tiny" numberOfLines={1} style={{ fontFamily: F.bodyBlack, flexShrink: 1 }}>{name(picked)}</Txt>
                <Txt v="tiny" color={RARITY_COLOR[picked.rarity]} style={{ fontFamily: F.bodyBlack }}>{t(`outfit.rarity.${picked.rarity}`)}</Txt>
              </Row>
            ) : (
              <Txt v="tiny" color={C.muted} center>{t('outfit.hint')}</Txt>
            )}
          </View>
        </View>
        <View style={{ gap: 14 }}>
          {right.map((s) => <SlotBox key={s} slot={s} />)}
        </View>
      </View>

      {/* product categories: horizontally scrollable, so more types can be added any time */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, marginTop: 8, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {focusSlot && filter.startsWith('slot:') ? <Chip on label={t(`outfit.slot.${focusSlot}`)} onPress={() => pickFilter('all')} closable /> : null}
        <Chip on={filter === 'all'} label={t('outfit.all')} icon="sparkle" onPress={() => pickFilter('all')} />
        <Chip on={filter === 'owned'} label={t('outfit.mine')} icon="check" count={ownedCount} onPress={() => pickFilter('owned')} />
        {cats.map((c) => {
          const sample = all.find((i) => i.category === c.id && OUTFIT_THUMBS[i.id])
          return <Chip key={c.id} on={filter === `cat:${c.id}`} label={catName(c)} thumb={sample ? OUTFIT_THUMBS[sample.id] : undefined} onPress={() => pickFilter(`cat:${c.id}`)} />
        })}
      </ScrollView>

      <ScrollView style={{ marginHorizontal: -16, marginTop: 10, flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        {shop.isLoading ? <ActivityIndicator color={C.violet2} style={{ marginTop: 30 }} /> : null}
        {shop.isError ? <Empty icon="gift" title={t('outfit.loadFailed')} action={<Btn size="sm" label={t('common.retry')} onPress={() => shop.refetch()} />} /> : null}
        {shop.data && !items.length ? <Empty icon="gift" title={filter === 'owned' ? t('outfit.emptyMine') : t('outfit.emptyHere')} body={filter === 'owned' ? t('outfit.emptyMineBody') : undefined} /> : null}
        <View onLayout={(e) => setGridW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {items.map((i) => {
            const on = pick === i.id
            const worn = equipped[i.slot] === i.id
            const locked = !i.owned && level < i.minLevel
            const rc = RARITY_COLOR[i.rarity]
            return (
              <Pressable
                key={i.id}
                onPress={() => choose(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${name(i)}, ${t(`outfit.rarity.${i.rarity}`)}, ${i.owned ? (worn ? t('outfit.wearing') : t('outfit.owned')) : (i.currency === 'gacha' ? t('outfit.gachaOnly') : `${i.price} ${i.currency === 'bites' ? 'Bites' : 'KIBO'}`)}`}
                style={{ width: gridW ? Math.floor((gridW - 20) / 3) : '31%' }}
              >
                <Panel style={{ padding: 8, alignItems: 'center', borderWidth: on ? 2 : 1, borderColor: on ? C.violet2 : i.rarity === 'legendary' ? 'rgba(240,168,30,0.55)' : C.line, gap: 4 }}>
                  {/* rarity glow behind the item */}
                  <View style={{ width: '100%', aspectRatio: 1, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: `${rc}${dark ? '2e' : '1c'}` }}>
                    <View style={{ position: 'absolute', width: '70%', height: '70%', borderRadius: 999, backgroundColor: `${rc}${dark ? '33' : '26'}` }} />
                    {OUTFIT_THUMBS[i.id] ? <Image source={OUTFIT_THUMBS[i.id]} style={{ width: '88%', height: '88%', opacity: locked ? 0.45 : 1 }} contentFit="contain" cachePolicy="memory" /> : <Icon name="gift" size={34} color={rc} />}
                    {i.currency === 'kibo' || i.currency === 'gacha' ? (
                      <View style={{ position: 'absolute', top: 5, left: 5, backgroundColor: i.currency === 'kibo' ? KIBO_LOGO : '#c2479a', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 }}>
                        <Txt style={{ color: '#fff', fontFamily: F.bodyBlack, fontSize: 9 }}>{i.currency === 'kibo' ? 'KIBO' : 'GACHA'}</Txt>
                      </View>
                    ) : null}
                    {worn ? (
                      <View style={{ position: 'absolute', top: 5, right: 5, width: 20, height: 20, borderRadius: 10, backgroundColor: C.rise, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon name="check" size={13} color="#fff" stroke={3} />
                      </View>
                    ) : locked ? (
                      <View style={{ position: 'absolute', top: 5, right: 5, flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: 'rgba(20,14,40,0.6)', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 }}>
                        <Icon name="lock" size={10} color="#fff" />
                        <Txt style={{ color: '#fff', fontFamily: F.bodyBlack, fontSize: 9 }}>{`Lv ${i.minLevel}`}</Txt>
                      </View>
                    ) : null}
                  </View>
                  <Txt v="tiny" numberOfLines={1} center style={{ fontFamily: F.bodyBlack, width: '100%' }}>{name(i)}</Txt>
                  {!SUPPORTED.has(i.id) ? (
                    <Txt v="tiny" color={C.muted} numberOfLines={1}>{t('outfit.updateApp')}</Txt>
                  ) : i.owned ? (
                    <Txt v="tiny" color={worn ? C.rise : C.muted}>{worn ? t('outfit.wearing') : t('outfit.owned')}</Txt>
                  ) : (
                    <Price item={i} small />
                  )}
                </Panel>
              </Pressable>
            )
          })}
        </View>
        <Txt v="tiny" color={C.muted} center style={{ marginTop: 14 }}>{t('outfit.footnote')}</Txt>
      </ScrollView>

      {/* action bar */}
      {action ? (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 18 }}>
          <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 }}>
            {picked && OUTFIT_THUMBS[picked.id] ? <Image source={OUTFIT_THUMBS[picked.id]} style={{ width: 44, height: 44 }} contentFit="contain" cachePolicy="memory" /> : null}
            <View style={{ flex: 1 }}>
              <Txt v="small" numberOfLines={1} style={{ fontFamily: F.bodyBlack }}>{picked ? name(picked) : ''}</Txt>
              {picked && !picked.owned ? <Price item={picked} small /> : <Txt v="tiny" color={C.muted}>{t('outfit.owned')}</Txt>}
            </View>
            <Btn size="md" tone={action.tone} label={action.label} disabled={!!action.disabled || !!busy} loading={busy === picked?.id} onPress={action.run} />
          </Panel>
        </View>
      ) : null}
    </Screen>
  )
}

/** Category / filter pill under the stage. */
function Chip({ label, on, onPress, icon, thumb, count, closable }: { label: string; on: boolean; onPress: () => void; icon?: 'sparkle' | 'check'; thumb?: number; count?: number; closable?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: thumb ? 6 : 12, paddingRight: 12, height: 38, borderRadius: 19, backgroundColor: on ? C.violet2 : C.chip, borderWidth: on ? 0 : 1, borderColor: C.line }}
    >
      {thumb ? (
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: on ? 'rgba(255,255,255,0.22)' : C.tint, alignItems: 'center', justifyContent: 'center' }}>
          <Image source={thumb} style={{ width: 24, height: 24 }} contentFit="contain" />
        </View>
      ) : icon ? (
        <Icon name={icon} size={15} color={on ? '#fff' : C.muted} stroke={2.6} />
      ) : null}
      <Txt v="small" color={on ? '#fff' : C.ink} style={{ fontFamily: F.bodyBlack }}>{label}</Txt>
      {count ? (
        <View style={{ minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: on ? 'rgba(255,255,255,0.25)' : C.tintStrong, alignItems: 'center', justifyContent: 'center' }}>
          <Txt style={{ fontFamily: F.bodyBlack, fontSize: 10, color: on ? '#fff' : C.ink }}>{count}</Txt>
        </View>
      ) : null}
      {closable ? <Icon name="close" size={13} color="#fff" stroke={3} /> : null}
    </Pressable>
  )
}
