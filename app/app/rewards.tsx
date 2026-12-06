import { useScreenFocused } from '@/lib/use-screen-focused'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import * as WebBrowser from 'expo-web-browser'
import { useState } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { KiboView } from '@/components/kibo/kibo-view'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Btn, Header, Panel, Row, Screen, TokenLogo, Txt } from '@/components/ui/kit'
import { GameIcon } from '@/components/ui/game-icon'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { api, ApiError } from '@/lib/api'
import { notify } from '@/lib/notifications'
import { usd } from '@/lib/format'
import { useMarkets } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { POPULAR } from '@/lib/trade'
import { useDark } from '@/lib/theme-mode'

type State = 'available' | 'locked' | 'limit' | 'claimed' | 'launch' | 'unavailable'
type Reward = {
  id: string; section: 'boost' | 'token' | 'drop'; kind: 'xp' | 'food' | 'box' | 'sol' | 'kibo' | 'mainnet'
  title: string; subtitle: string; cost: number; minLevel: number; limit: number; per: 'day' | 'week' | 'once'
  amount: number; symbol?: string; coingeckoId?: string; used: number; left: number; state: State
}
type Hist = { id: number; reward_id: string; title: string; cost: number; status: string; result: { type: string; amount: number; symbol?: string } | null; signature: string | null; created_at: number }
type Catalog = { balance: number; level: number; cluster: string; kiboMint: string | null; items: Reward[]; history: Hist[] }
type Redeemed = { result: { type: string; amount: number; symbol?: string }; signature: string | null; balance: number; reward: { id?: string; title: string } }

const LOGO: Record<string, string | null | undefined> = Object.fromEntries(POPULAR.map((t) => [t.symbol, t.icon]))
const TABS = ['boost', 'token', 'drop'] as const
const BOOST_TINT: Record<string, [string, string]> = {
  'xp-snack': ['#fff1cf', '#ffe1a1'],
  'xp-feast': ['#ffe3d2', '#ffc6a8'],
  'xp-mega': ['#ead9ff', '#cdb4ff'],
  'food-full': ['#dcf5e8', '#b9e9d0'],
}
// Dark-theme versions of the pastel boost cards: translucent tints that sit on the dark panel.
const BOOST_TINT_DARK: Record<string, [string, string]> = {
  'xp-snack': ['rgba(249,215,124,0.24)', 'rgba(233,164,50,0.18)'],
  'xp-feast': ['rgba(241,160,141,0.24)', 'rgba(217,95,80,0.18)'],
  'xp-mega': ['rgba(184,160,255,0.26)', 'rgba(141,122,232,0.2)'],
  'food-full': ['rgba(115,214,173,0.24)', 'rgba(35,156,118,0.18)'],
}
/** Reward names/descriptions come from the server in English; translate by id, fall back to the server text. */
const rName = (t: TFunction, id: string, fallback: string) => t(`rewards.items.${id}.name`, { defaultValue: fallback })
const rDesc = (t: TFunction, id: string, fallback: string) => t(`rewards.items.${id}.desc`, { defaultValue: fallback })

export default function Rewards() {
  const screenFocused = useScreenFocused() // pause the 3D Kibo while another screen is on top
  const { t, i18n } = useTranslation()
  const dark = useDark()
  const qc = useQueryClient()
  const { chain } = useSeekerWallet()
  const [tab, setTab] = useState<(typeof TABS)[number]>('boost')
  const [pick, setPick] = useState<Reward | null>(null)
  const [done, setDone] = useState<Redeemed | null>(null)
  const [error, setError] = useState<string | null>(null)
  const q = useQuery({ queryKey: ['rewards'], queryFn: () => api<Catalog>('/rewards'), staleTime: 15_000 })
  const markets = useMarkets(['solana', 'bonk', 'jupiter-exchange-solana', 'usd-coin'])
  const price = (id?: string) => markets.data?.find((m) => m.id === id)?.current_price ?? 0
  const redeem = useMutation({
    mutationFn: (id: string) => api<Redeemed>('/rewards/redeem', { body: { id }, timeoutMs: 60_000 }),
    onSuccess: (r) => {
      setDone(r)
      notify({ type: 'reward', title: { k: 'notifs.reward' }, body: r.reward.id ? { k: `rewards.items.${r.reward.id}.name`, p: { defaultValue: r.reward.title } } : { raw: r.reward.title }, sig: r.signature ?? undefined, chain: data?.cluster ? `solana:${data.cluster}` : undefined })
      setPick(null)
      qc.invalidateQueries({ queryKey: ['rewards'] })
      qc.invalidateQueries({ queryKey: ['me'] })
      qc.invalidateQueries({ queryKey: ['holdings'] })
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : t('errors.generic')),
  })

  const data = q.data
  const balance = data?.balance ?? 0
  const level = data?.level ?? 1
  const items = data?.items ?? []
  const of = (s: string) => items.filter((i) => i.section === s)
  const nextDrop = of('drop').find((d) => d.state === 'locked')
  const readyDrops = of('drop').filter((d) => d.state === 'available').length
  const box = items.find((i) => i.id === 'lucky-box')
  const open = (r: Reward) => { setError(null); setPick(r) }
  const n = (v: number) => v.toLocaleString('en-US')

  return (
    <Screen backdrop="candy" edges={['top', 'bottom']}>
      <Header title={t('rewards.title')} onBack={goBack} />
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        {/* hero: Bites wallet */}
        <View style={{ borderRadius: 28, overflow: 'hidden' }}>
          <LinearGradient colors={['#6f58d9', '#33267f']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18, minHeight: 170 }}>
            <View style={{ position: 'absolute', right: -6, bottom: -4, width: 150, height: 170 }}>
              <KiboView mini mood="joy" style={{ flex: 1 }} paused={!screenFocused} />
            </View>
            <Txt v="tiny" color="rgba(255,255,255,0.7)" style={{ letterSpacing: 1.3 }}>{t('rewards.yourBites')}</Txt>
            <Row gap={8} style={{ marginTop: 2 }}>
              <BiteCoin size={30} />
              <Txt style={{ fontFamily: F.displayBold, fontSize: 40, color: '#fff', lineHeight: 46 }}>{q.isLoading ? '…' : n(balance)}</Txt>
            </Row>
            <Txt v="small" color="rgba(255,255,255,0.8)" style={{ marginTop: 4, maxWidth: '60%' }}>
              {nextDrop ? t('rewards.nextDrop', { n: nextDrop.minLevel, title: rName(t, nextDrop.id, nextDrop.title) }) : t('rewards.allDrops')}
            </Txt>
            <Row gap={8} style={{ marginTop: 12 }}>
              <Btn size="sm" tone="gold" label={t('rewards.earn')} onPress={() => router.push('/quests')} />
              {readyDrops ? <Btn size="sm" tone="glass" label={t('rewards.dropsReady', { count: readyDrops })} onPress={() => setTab('drop')} /> : null}
            </Row>
          </LinearGradient>
        </View>

        {/* tabs */}
        <Row style={{ backgroundColor: C.chip, borderRadius: 18, padding: 5 }} gap={4}>
          {TABS.map((k) => (
            <Pressable key={k} onPress={() => setTab(k)} style={{ flex: 1, paddingVertical: 10, borderRadius: 14, backgroundColor: tab === k ? C.surface : 'transparent', alignItems: 'center', boxShadow: tab === k ? '0 3px 10px -4px rgba(58,43,148,0.35)' : undefined }}>
              <Txt v="body" color={tab === k ? C.ink : C.muted}>{t(`rewards.tabs.${k}`)}</Txt>
            </Pressable>
          ))}
        </Row>

        {q.error ? <Txt v="small" color={C.coral3} center>{q.error instanceof Error ? q.error.message : t('rewards.loadFail')}</Txt> : null}

        {tab === 'boost' && (
          <>
            {box && (
              <Pressable onPress={() => open(box)}>
                <View style={{ borderRadius: 24, overflow: 'hidden' }}>
                  <LinearGradient colors={['#ffd877', '#f0a53a']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <GiftBox />
                    <View style={{ flex: 1 }}>
                      <Txt v="tiny" color="rgba(80,45,0,0.65)" style={{ letterSpacing: 1.2 }}>{t('rewards.daily')}</Txt>
                      <Txt style={{ fontFamily: F.displayBold, fontSize: 22, color: '#4a2c00' }}>{rName(t, box.id, box.title)}</Txt>
                      <Txt v="small" color="rgba(74,44,0,0.8)">{t('rewards.luckyUpTo')}</Txt>
                    </View>
                    <CostPill r={box} balance={balance} dark />
                  </LinearGradient>
                </View>
              </Pressable>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {of('boost').filter((r) => r.id !== 'lucky-box').map((r) => (
                <Pressable key={r.id} onPress={() => open(r)} style={{ width: '48.4%' }}>
                  <Panel style={{ padding: 12, gap: 8, opacity: r.state === 'locked' ? 0.65 : 1 }}>
                    <LinearGradient colors={(dark ? BOOST_TINT_DARK : BOOST_TINT)[r.id] ?? [C.tint, C.tintStrong]} style={{ borderRadius: 16, height: 74, alignItems: 'center', justifyContent: 'center' }}>
                      <Txt style={{ fontFamily: F.displayBold, fontSize: r.kind === 'xp' ? 26 : 20, color: C.ink }}>{r.kind === 'xp' ? `+${r.amount}` : t('rewards.yum')}</Txt>
                      <Txt v="tiny" color={C.muted}>{r.kind === 'xp' ? 'XP' : t('rewards.food100')}</Txt>
                    </LinearGradient>
                    <View>
                      <Txt>{rName(t, r.id, r.title)}</Txt>
                      <Txt v="tiny" color={C.muted}>{limitText(t, r)}</Txt>
                    </View>
                    <CostPill r={r} balance={balance} />
                  </Panel>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {tab === 'token' && (
          <Panel style={{ gap: 2, paddingVertical: 6 }}>
            {of('token').map((r, i) => {
              const usdVal = r.coingeckoId ? price(r.coingeckoId) * (r.kind === 'sol' ? r.amount / 1e9 : r.amount) : 0
              return (
                <Pressable key={r.id} onPress={() => open(r)}>
                  <Row gap={12} style={{ paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: r.state === 'launch' || r.state === 'locked' ? 0.7 : 1 }}>
                    {r.symbol === 'KIBO' ? <KiboCoin size={40} /> : <TokenLogo uri={LOGO[r.symbol ?? '']} symbol={r.symbol ?? '?'} size={40} />}
                    <View style={{ flex: 1 }}>
                      <Row gap={6}>
                        <Txt>{rName(t, r.id, r.title)}</Txt>
                        {r.kind === 'sol' || r.kind === 'kibo' ? <Tag label={t('rewards.devnet')} /> : null}
                      </Row>
                      <Txt v="tiny" color={C.muted}>{[usdVal ? `≈ ${usd(usdVal)}` : rDesc(t, r.id, r.subtitle), r.state === 'launch' ? t('rewards.atLaunch') : limitText(t, r)].join(' · ')}</Txt>
                    </View>
                    <CostPill r={r} balance={balance} />
                  </Row>
                </Pressable>
              )
            })}
            <Txt v="tiny" color={C.muted} style={{ paddingTop: 6, paddingBottom: 4 }}>{t('rewards.valuesNote')}</Txt>
          </Panel>
        )}

        {tab === 'drop' && (
          <Panel style={{ paddingVertical: 8 }}>
            {of('drop').map((r, i, arr) => {
              const reached = level >= r.minLevel
              const dot = r.state === 'claimed' ? C.mint2 : r.state === 'available' ? C.gold2 : C.tintStrong
              return (
                <Row key={r.id} gap={12} style={{ alignItems: 'stretch' }}>
                  <View style={{ alignItems: 'center', width: 44 }}>
                    <View style={{ width: 2, flex: 1, backgroundColor: i ? (reached ? C.gold2 : C.line) : 'transparent' }} />
                    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: dot, alignItems: 'center', justifyContent: 'center' }}>
                      <Txt style={{ fontFamily: F.displayBold, fontSize: 15, color: reached ? '#fff' : C.muted }}>{`${r.minLevel}`}</Txt>
                    </View>
                    <View style={{ width: 2, flex: 1, backgroundColor: i < arr.length - 1 ? (level >= arr[i + 1].minLevel ? C.gold2 : C.line) : 'transparent' }} />
                  </View>
                  <Row gap={10} style={{ flex: 1, paddingVertical: 12 }}>
                    {r.symbol === 'KIBO' ? <KiboCoin size={34} /> : <TokenLogo uri={LOGO[r.symbol ?? '']} symbol={r.symbol ?? '?'} size={34} />}
                    <View style={{ flex: 1 }}>
                      <Txt>{rName(t, r.id, r.title)}</Txt>
                      <Txt v="tiny" color={C.muted}>{r.state === 'launch' ? t('rewards.levelLaunch', { n: r.minLevel }) : t('rewards.level', { n: r.minLevel })}</Txt>
                    </View>
                    {r.state === 'available' ? (
                      <Btn size="sm" tone="gold" label={t('rewards.claim')} onPress={() => open(r)} />
                    ) : (
                      <Txt v="small" color={r.state === 'claimed' ? C.mint3 : C.muted}>{r.state === 'claimed' ? t('rewards.claimed') : r.state === 'launch' ? t('rewards.soon') : t('rewards.lv', { n: r.minLevel })}</Txt>
                    )}
                  </Row>
                </Row>
              )
            })}
          </Panel>
        )}

        {/* history */}
        {data?.history?.length ? (
          <>
            <Txt v="tiny" color={C.muted} style={{ marginLeft: 4, marginTop: 4, letterSpacing: 1.2 }}>{t('rewards.recent')}</Txt>
            <Panel style={{ paddingVertical: 4 }}>
              {data.history.slice(0, 6).map((h, i) => (
                <Row key={h.id} gap={10} style={{ paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                  <View style={{ flex: 1 }}>
                    <Txt v="small">{rName(t, h.reward_id, h.title)}</Txt>
                    <Txt v="tiny" color={C.muted}>{new Date(h.created_at).toLocaleString(i18n.language, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</Txt>
                  </View>
                  <Txt v="small" color={h.status === 'refunded' ? C.muted : C.mint3}>{h.status === 'refunded' ? t('rewards.refunded') : resultText(t, h.result)}</Txt>
                  {h.signature ? <Pressable onPress={() => WebBrowser.openBrowserAsync(AppConfig.explorer(h.signature!, chain))}><Txt v="tiny" color={C.violet3}>{t('common.view')}</Txt></Pressable> : null}
                </Row>
              ))}
            </Panel>
          </>
        ) : null}
      </ScrollView>

      {/* confirm sheet */}
      <Modal visible={!!pick} transparent animationType="slide" onRequestClose={() => setPick(null)}>
        <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
          <Pressable style={{ flex: 1 }} onPress={() => !redeem.isPending && setPick(null)} />
          {pick && (
            <View style={{ backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 20, gap: 12 }}>
              <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
              <Row gap={12}>
                {pick.symbol === 'KIBO' ? <KiboCoin size={48} /> : pick.symbol ? <TokenLogo uri={LOGO[pick.symbol]} symbol={pick.symbol} size={48} /> : pick.kind === 'box' ? <GiftBox size={48} /> : <BiteCoin size={48} />}
                <View style={{ flex: 1 }}>
                  <Txt v="h2">{rName(t, pick.id, pick.title)}</Txt>
                  <Txt v="small" color={C.muted}>{rDesc(t, pick.id, pick.subtitle)}</Txt>
                </View>
              </Row>
              <Panel style={{ gap: 8 }}>
                <Line l={t('rewards.cost')} r={pick.cost ? t('rewards.bitesN', { n: n(pick.cost) }) : t('rewards.free')} />
                {pick.cost ? <Line l={t('rewards.balanceAfter')} r={t('rewards.bitesN', { n: n(Math.max(0, balance - pick.cost)) })} color={balance < pick.cost ? C.coral3 : undefined} /> : null}
                <Line l={t('rewards.limit')} r={pick.per === 'once' ? t('rewards.once') : t(pick.per === 'day' ? 'rewards.perDay' : 'rewards.perWeek', { n: pick.limit })} />
                {pick.kind === 'sol' || pick.kind === 'kibo' ? <Line l={t('rewards.delivery')} r={t('rewards.deliveryValue')} /> : null}
              </Panel>
              {error ? <Txt v="small" color={C.coral3}>{error}</Txt> : null}
              <Btn size="lg" full tone={pick.cost ? 'violet' : 'gold'} label={blockReason(t, pick, balance) ?? (pick.cost ? t('rewards.redeemFor', { n: n(pick.cost) }) : t('rewards.claimReward'))} disabled={!!blockReason(t, pick, balance)} loading={redeem.isPending} onPress={() => redeem.mutate(pick.id)} />
            </View>
          )}
        </View>
      </Modal>

      {/* result sheet */}
      <Modal visible={!!done} transparent animationType="fade" onRequestClose={() => setDone(null)}>
        <View style={{ flex: 1, backgroundColor: C.scrim, alignItems: 'center', justifyContent: 'center', padding: 28 }}>
          {done && (
            <View style={{ width: '100%', borderRadius: 30, overflow: 'hidden' }}>
              <LinearGradient colors={['#7a64e0', '#3a2b94']} style={{ padding: 22, alignItems: 'center', gap: 6 }}>
                <Txt v="tiny" color="rgba(255,255,255,0.7)" style={{ letterSpacing: 1.4 }}>{(done.reward.id ? rName(t, done.reward.id, done.reward.title) : done.reward.title).toUpperCase()}</Txt>
                <Txt style={{ fontFamily: F.displayBold, fontSize: 44, color: C.gold1, lineHeight: 52 }} center>{resultText(t, done.result)}</Txt>
                <Txt v="small" color="rgba(255,255,255,0.85)" center>
                  {done.result.type === 'token' || done.result.type === 'kibo' ? t('rewards.sentDevnet') : done.result.type === 'food' ? t('rewards.fullHappy') : done.result.type === 'xp' ? t('rewards.stronger') : t('rewards.addedBites')}
                </Txt>
                <Txt v="tiny" color="rgba(255,255,255,0.6)">{t('rewards.bitesLeft', { n: n(done.balance) })}</Txt>
                <Row gap={8} style={{ marginTop: 10 }}>
                  {done.signature ? <Btn size="sm" tone="glass" label={t('rewards.viewTx')} onPress={() => WebBrowser.openBrowserAsync(AppConfig.explorer(done.signature!, chain))} /> : null}
                  <Btn size="sm" tone="gold" label={t('rewards.nice')} onPress={() => setDone(null)} />
                </Row>
              </LinearGradient>
            </View>
          )}
        </View>
      </Modal>
    </Screen>
  )
}

/* ------------------------------ helpers ------------------------------ */
function limitText(t: TFunction, r: Reward) {
  if (r.state === 'locked') return t('rewards.unlocksAt', { n: r.minLevel })
  if (r.state === 'unavailable') return t('rewards.unavailable')
  if (r.per === 'once') return r.state === 'claimed' ? t('rewards.claimed') : t('rewards.oneTime')
  return t(r.per === 'day' ? 'rewards.leftToday' : 'rewards.leftWeek', { left: r.left, limit: r.limit })
}
function blockReason(t: TFunction, r: Reward, balance: number): string | null {
  if (r.state === 'locked') return t('rewards.reach', { n: r.minLevel })
  if (r.state === 'launch') return t('rewards.opensLaunch')
  if (r.state === 'claimed') return t('rewards.already')
  if (r.state === 'limit') return r.per === 'day' ? t('rewards.tomorrow') : t('rewards.nextWeek')
  if (r.state === 'unavailable') return t('rewards.unavailable')
  if (r.cost > balance) return t('rewards.need', { n: (r.cost - balance).toLocaleString('en-US') })
  return null
}
function resultText(t: TFunction, r: Hist['result']) {
  if (!r) return '—'
  if (r.type === 'xp') return t('rewards.plusXp', { n: r.amount })
  if (r.type === 'bites') return t('rewards.plusBites', { n: r.amount })
  if (r.type === 'food') return t('rewards.fullBelly')
  return `+${r.amount.toLocaleString('en-US')} ${r.symbol ?? ''}`.trim()
}
function CostPill({ r, balance, dark }: { r: Reward; balance: number; dark?: boolean }) {
  const { t } = useTranslation()
  const blocked = r.state !== 'available'
  const short = r.cost > balance
  const label = r.state === 'locked' ? t('rewards.lv', { n: r.minLevel }) : r.state === 'launch' ? t('rewards.soon') : r.state === 'limit' ? t('rewards.done') : r.state === 'claimed' ? t('rewards.claimed') : r.cost ? r.cost.toLocaleString('en-US') : t('rewards.free')
  return (
    <Row gap={5} style={{ alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 99, backgroundColor: dark ? 'rgba(255,255,255,0.85)' : blocked ? C.tint : short ? 'rgba(217,95,80,0.12)' : 'rgba(88,68,200,0.12)' }}>
      {!blocked && r.cost ? <BiteCoin size={15} /> : null}
      <Txt v="small" color={blocked ? C.muted : short ? C.coral3 : dark ? '#4a2c00' : C.violet3}>{label}</Txt>
    </Row>
  )
}
function Line({ l, r, color }: { l: string; r: string; color?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Txt v="small" color={C.muted}>{l}</Txt>
      <Txt v="small" color={color ?? C.ink}>{r}</Txt>
    </Row>
  )
}
function Tag({ label }: { label: string }) {
  return <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, backgroundColor: 'rgba(88,68,200,0.12)' }}><Txt v="tiny" color={C.violet3}>{label}</Txt></View>
}
function BiteCoin({ size = 20 }: { size?: number }) {
  return <GameIcon name="bites" size={size * 1.15} />
}
/** KIBO token mark. */
function KiboCoin({ size = 36 }: { size?: number }) {
  return (
    <LinearGradient colors={['#9d86ff', '#5a3fd0']} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#efe9ff' }}>
      <Txt style={{ fontFamily: F.displayBold, fontSize: size * 0.46, color: '#fff', lineHeight: size * 0.56 }}>K</Txt>
    </LinearGradient>
  )
}
function GiftBox({ size = 58 }: { size?: number }) {
  return <GameIcon name="rewards" size={size * 1.1} />
}
