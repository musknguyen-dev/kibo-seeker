import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Address } from '@solana/kit'
import { Image } from 'expo-image'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { ChainTokenPicker, TokenPicker } from '@/components/token-picker'
import { NetworkSheet } from '@/components/network-sheet'
import { Icon } from '@/components/ui/icon'
import { Btn, Chip, Header, Panel, Row, Screen, TokenLogo, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { ApiError } from '@/lib/api'
import { pasteBlocked, readClipboard } from '@/lib/clipboard'
import { amount as fmtAmt, toRawUnits, usd } from '@/lib/format'
import { useMarkets, useMe, usePortfolio } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { dialog } from '@/lib/dialog'
import { usePrefs } from '@/lib/prefs'
import { useDark } from '@/lib/theme-mode'
import { executeSigned, getOrder, verifyOrder, verifyTransaction } from '@/lib/swap'
import { clusterKind } from '@/lib/solana/tokens'
import { confirm } from '@/lib/solana/tx'
import { Chain, ChainToken, getBridgeQuote, getChains, getChainTokens, getQuote, isEvmAddress, POPULAR, TradeToken, WSOL } from '@/lib/trade'
import { toast } from '@/lib/toast'
import { notify } from '@/lib/notifications'
import * as WebBrowser from 'expo-web-browser'
import { AppConfig } from '@/constants/app-config'

const SOL_CHAIN: Chain = { key: 'sol', id: 1151111081099710, name: 'Solana', type: 'SVM', logo: 'https://coin-images.coingecko.com/coins/images/4128/large/solana.png' }
const CHAIN_ORDER = ['sol', 'eth', 'arb', 'bas', 'bsc', 'opt', 'pol']
const NATIVE = ['ETH', 'BNB', 'POL', 'MATIC']

function useDebounced<T>(v: T, ms = 450) {
  const [d, setD] = useState(v)
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms)
    return () => clearTimeout(t)
  }, [v, ms])
  return d
}

/**
 * One screen for swapping and bridging, like most wallets: pick the destination chain right under "You get".
 * Solana → Solana uses Jupiter; Solana → another chain uses LI.FI. The wallet signs only Solana transactions.
 */
export default function SwapScreen() {
  const { t } = useTranslation()
  const dark = useDark()
  const wallet = useSeekerWallet()
  const qc = useQueryClient()
  const devnet = clusterKind(wallet.chain) === 'devnet'
  const prefs = usePrefs()
  const slippageBps = prefs.slippageBps
  const steps = [30, 50, 100, 200]
  const p = usePortfolio()
  const me = useMe()

  const [from, setFrom] = useState<TradeToken>(POPULAR[0])
  const [toChain, setToChain] = useState('sol')
  const [to, setTo] = useState<TradeToken>(POPULAR[1])
  const [toX, setToX] = useState<ChainToken | null>(null)
  const [amt, setAmt] = useState('0.1')
  const [toAddr, setToAddr] = useState('')
  const [pasteErr, setPasteErr] = useState<string | null>(null)
  const [picker, setPicker] = useState<'from' | 'to' | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [netSheet, setNetSheet] = useState(false)
  const cross = toChain !== 'sol'

  const chainsQ = useQuery({ queryKey: ['bridge-chains'], queryFn: getChains, staleTime: 3600_000 })
  const chains = useMemo(() => {
    const list = chainsQ.data?.length ? chainsQ.data : [SOL_CHAIN]
    return [...list].sort((a, b) => CHAIN_ORDER.indexOf(a.key) - CHAIN_ORDER.indexOf(b.key))
  }, [chainsQ.data])
  const chainOf = (k: string) => chains.find((c) => c.key === k) ?? (k === 'sol' ? SOL_CHAIN : undefined)
  const dest = chainOf(toChain)
  const solLogo = chainOf('sol')?.logo ?? SOL_CHAIN.logo

  const tokensQ = useQuery({ enabled: cross, queryKey: ['bridge-tokens', toChain], queryFn: () => getChainTokens(toChain), staleTime: 3600_000 })
  useEffect(() => {
    if (!cross || !tokensQ.data?.length) return
    const l = tokensQ.data
    const stable = ['USDC', 'USDT'].includes(from.symbol.toUpperCase())
    setToX((stable ? l.find((t) => t.symbol.toUpperCase() === from.symbol.toUpperCase()) : undefined) ?? l.find((t) => NATIVE.includes(t.symbol.toUpperCase())) ?? l[0])
  }, [tokensQ.data, cross, from.symbol])

  const markets = useMarkets([from.coingeckoId, to.coingeckoId].filter(Boolean) as string[])
  const priceOf = (t: TradeToken) => markets.data?.find((c) => c.id === t.coingeckoId)?.current_price ?? 0
  const balances = useMemo(() => Object.fromEntries(p.all.map((h) => [h.mint === 'SOL' ? WSOL : h.mint, h.ui])), [p.all])
  const raw = toRawUnits(amt, from.decimals)
  const bal = balances[from.mint] ?? 0
  const tooMuch = raw !== null && Number(amt) > bal
  const addrOk = isEvmAddress(toAddr)

  // Solana → Solana (Jupiter)
  const dAmt = useDebounced(raw?.toString() ?? '')
  const swapQ = useQuery({
    enabled: !cross && !!dAmt && dAmt !== '0',
    queryKey: ['quote', from.mint, to.mint, dAmt, slippageBps],
    queryFn: () => getQuote({ inputMint: from.mint, outputMint: to.mint, amount: BigInt(dAmt), slippageBps }),
    refetchInterval: 20_000,
    retry: 0,
  })
  // Solana → other chain (LI.FI)
  const dKey = useDebounced(`${from.mint}|${raw}|${toChain}|${toX?.address}|${toAddr}|${slippageBps}`)
  const bridgeQ = useQuery({
    enabled: cross && !!raw && raw > 0n && !!toX && addrOk,
    queryKey: ['bridge-quote', dKey],
    queryFn: () => getBridgeQuote({ fromToken: from.mint, toChain, toToken: toX!.address, amount: raw!, toAddress: toAddr.trim(), slippage: slippageBps / 10_000 }),
    retry: 0,
    refetchInterval: 30_000,
  })

  const sq = !cross ? swapQ.data : undefined
  const bq = cross ? bridgeQ.data : undefined
  const active = cross ? bridgeQ : swapQ
  const outDec = cross ? bq?.toToken.decimals ?? toX?.decimals ?? 18 : to.decimals
  const outSym = cross ? toX?.symbol ?? '' : to.symbol
  const out = sq ? Number(sq.outAmount) / 10 ** to.decimals : bq ? Number(bq.toAmount) / 10 ** outDec : 0
  const minOut = sq ? Number(sq.otherAmountThreshold) / 10 ** to.decimals : bq ? Number(bq.toAmountMin) / 10 ** outDec : 0
  const outPrice = cross ? Number(toX?.priceUSD ?? 0) : priceOf(to)
  const impact = sq ? Math.abs(sq.priceImpactPct) * 100 : 0
  const fees = bq ? bq.fees.reduce((s, f) => s + f.usd, 0) : 0
  const valueIn = Number(amt || 0) * priceOf(from)
  const rebate = me.data?.rebateTier ?? 0
  const back = (valueIn * 0.004 * rebate) / 100
  const hasQuote = !!(sq || bq)

  function setPct(f: number) {
    const keep = from.mint === WSOL && f === 1 ? 0.003 : 0 // leave SOL for fees
    const v = Math.max(0, bal * f - keep)
    setAmt(v ? String(Number(v.toFixed(Math.min(6, from.decimals)))) : '0')
  }
  function pickChain(k: string) {
    setToChain(k)
    setStatus(null)
    if (k === 'sol' && to.mint === from.mint) setTo(from.mint === WSOL ? POPULAR[1] : POPULAR[0])
  }
  function flip() {
    if (cross) return
    setFrom(to)
    setTo(from)
    setAmt(out ? String(Number(out.toFixed(6))) : amt)
  }
  async function paste() {
    const v = await readClipboard()
    setPasteErr(v ? null : pasteBlocked())
    if (v) setToAddr(v)
  }

  async function reviewSwap() {
    if (!wallet.account || !raw) return
    const order = await getOrder({ inputMint: from.mint, outputMint: to.mint, amount: raw, taker: wallet.account.address, slippageBps })
    const check = await verifyOrder(wallet.client.rpc, order, wallet.account.address as Address)
    if (!check.ok) return void dialog.alert(t('swap.blocked'), check.reason, 'shield')
    const outN = Number(order.outAmount) / 10 ** to.decimals
    const ok = await dialog.confirm({
      title: t('swap.confirmTitle'),
      icon: 'swap',
      rows: [
        { label: t('swap.pay'), value: `${amt} ${from.symbol}` },
        { label: t('swap.getEst'), value: `${fmtAmt(outN)} ${to.symbol}` },
        { label: t('swap.impact'), value: `${impact < 0.01 ? '<0.01' : impact.toFixed(2)}%`, tone: impact > 1 ? 'warn' : 'good' },
        { label: t('swap.slippage'), value: `${(slippageBps / 100).toFixed(1)}%` },
        { label: t('swap.testRun'), value: t('swap.passed'), tone: 'good' },
      ],
      confirmLabel: t('swap.title'),
    })
    if (!ok || !(await dialog.authorize(t('swap.authorize', { amt, sym: from.symbol })))) return
    try {
      const signed = await wallet.signOnly(check.wire)
      const res = await executeSigned(order, signed)
      const view = res.signature ? { label: t('common.view'), onPress: () => WebBrowser.openBrowserAsync(AppConfig.explorer(res.signature!, wallet.chain)) } : undefined
      if (res.status === 'Success') notify({ type: 'swap', title: { k: 'swap.swapped' }, body: { raw: `${amt} ${from.symbol} → ${fmtAmt(outN)} ${to.symbol}` }, sig: res.signature, chain: wallet.chain, toast: 'success', icon: 'swap', action: view })
      else notify({ type: 'fail', title: { k: 'swap.failed' }, body: { raw: res.error ?? res.status }, sig: res.signature, chain: wallet.chain, toast: 'error', action: view })
      qc.invalidateQueries({ queryKey: ['holdings'] })
      qc.invalidateQueries({ queryKey: ['me'] })
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('errors.wallet')
      if (/declin|reject|cancel/i.test(msg)) toast.info(t('swap.cancelled'), t('swap.declined'))
      else toast.error(t('swap.failed'), msg)
    }
  }
  async function reviewBridge() {
    if (!wallet.account || !bq?.transaction) return
    const check = await verifyTransaction(wallet.client.rpc, bq.transaction, wallet.account.address as Address)
    if (!check.ok) return void dialog.alert(t('swap.bridgeBlocked'), check.reason, 'shield')
    const ok = await dialog.confirm({
      title: t('swap.bridgeTo', { chain: dest?.name ?? '' }),
      icon: 'swap',
      rows: [
        { label: t('swap.youSend'), value: `${amt} ${from.symbol} (Solana)` },
        { label: t('swap.getEst'), value: `${fmtAmt(out)} ${outSym}` },
        { label: t('swap.recipient'), value: `${toAddr.slice(0, 6)}…${toAddr.slice(-4)}` },
        { label: t('swap.fees'), value: usd(fees) },
        { label: t('swap.via'), value: bq.tool },
      ],
      warning: t('swap.bridgeWarning'),
      confirmLabel: t('swap.bridge'),
    })
    if (!ok || !(await dialog.authorize(t('swap.bridgeAuth', { amt, sym: from.symbol })))) return
    const sig = await wallet.signAndSend(check.wire)
    const view = { label: t('common.view'), onPress: () => WebBrowser.openBrowserAsync(AppConfig.explorer(sig, wallet.chain)) }
    setStatus(t('swap.sentWaiting'))
    const st = await confirm(wallet.client.rpc, sig)
    qc.invalidateQueries({ queryKey: ['holdings'] })
    const mins = Math.max(1, Math.round((bq.durationSec ?? 60) / 60))
    if (st === 'failed') {
      setStatus(null)
      notify({ type: 'fail', title: { k: 'swap.bridgeFailed' }, body: { k: 'swap.bridgeFailedBody' }, sig, chain: wallet.chain, toast: 'error', action: view })
    } else {
      setStatus(t('swap.bridgingVia', { tool: bq.tool, n: mins }))
      notify({ type: 'bridge', title: { k: 'swap.bridgingTo', p: { chain: dest?.name ?? t('swap.otherChain') } }, body: { k: 'swap.bridgingBody', p: { amt, sym: from.symbol, n: mins } }, sig, chain: wallet.chain, toast: 'success', icon: 'swap', action: view })
    }
  }
  async function review() {
    if (devnet) return
    setBusy(true)
    try {
      await (cross ? reviewBridge() : reviewSwap())
    } catch (e) {
      const msg = e instanceof ApiError || e instanceof Error ? e.message : t('errors.generic')
      if (/declin|reject|cancel/i.test(msg)) toast.info(t('swap.cancelled'), t('swap.declined'))
      else toast.error(cross ? t('swap.bridgeFailed') : t('swap.failed'), msg)
    } finally {
      setBusy(false)
    }
  }

  const label = devnet
    ? t('swap.needsMainnet')
    : tooMuch
      ? t('swap.notEnough')
      : cross && !addrOk
        ? t('swap.enterRecipient')
        : bq && !bq.transaction
          ? t('swap.notEnough')
          : cross
            ? t('swap.reviewBridge', { chain: dest?.name ?? '' })
            : t('swap.review')
  const canGo = !devnet && !tooMuch && (cross ? !!bq?.transaction : !!sq && impact <= 10)

  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header
        title={t('swap.title')}
        onBack={goBack}
        right={<Pressable onPress={() => prefs.set({ slippageBps: steps[(steps.indexOf(slippageBps) + 1) % steps.length] })}><Chip tone="violet" icon="filter">{t('swap.slippageChip', { pct: (slippageBps / 100).toFixed(1) })}</Chip></Pressable>}
      />
      {devnet && (
        <Pressable onPress={() => setNetSheet(true)} accessibilityRole="button" accessibilityLabel={t('swap.switchNetwork')}>
          <Row gap={8} style={{ padding: 10, borderRadius: 14, backgroundColor: 'rgba(88,68,200,0.1)', marginBottom: 8 }}>
            <Icon name="info" size={16} color={C.violet3} />
            <Txt v="small" color={C.violet3} style={{ flex: 1 }}>{t('swap.devnetBanner')}</Txt>
            <Txt v="small" color={C.violet2}>{t('swap.switch')}</Txt>
          </Row>
        </Pressable>
      )}
      <ScrollView contentContainerStyle={{ gap: 6, paddingBottom: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* YOU PAY */}
        <Panel>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={6}>
              <Txt v="small" color={C.muted}>{t('swap.payOn')}</Txt>
              <ChainPill logo={solLogo} name="Solana" />
            </Row>
            <Txt v="small" color={tooMuch ? C.coral3 : C.muted}>{t('swap.balance', { v: fmtAmt(bal) })}</Txt>
          </Row>
          <Row style={{ justifyContent: 'space-between', marginVertical: 4 }}>
            <TextInput value={amt} onChangeText={setAmt} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={C.muted} style={{ fontFamily: F.display, fontSize: 34, color: C.ink, flex: 1, paddingVertical: 2, minWidth: 0 }} />
            <TokenButton logo={from.icon} symbol={from.symbol} chainLogo={solLogo} onPress={() => setPicker('from')} />
          </Row>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={6}>
              {([['25%', 0.25], ['50%', 0.5], [t('common.max'), 1]] as const).map(([l, f]) => <Btn key={f} size="xs" tone="glass" label={l} onPress={() => setPct(f)} />)}
            </Row>
            <Txt v="small" color={C.muted}>{valueIn ? `≈ ${usd(valueIn)}` : ''}</Txt>
          </Row>
        </Panel>

        <View style={{ alignItems: 'center', marginVertical: -18, zIndex: 3 }}>
          <Btn icon="swap" onPress={flip} disabled={cross} />
        </View>

        {/* YOU GET */}
        <Panel style={{ gap: 8 }}>
          <Txt v="small" color={C.muted}>{t('swap.getOn')}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {chains.map((c) => {
              const on = c.key === toChain
              return (
                <Pressable key={c.key} onPress={() => pickChain(c.key)}>
                  <Row gap={5} style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 99, backgroundColor: on ? C.violet2 : C.surface, borderWidth: 1, borderColor: on ? C.violet2 : C.line }}>
                    {c.logo ? <Image source={{ uri: c.logo }} style={{ width: 16, height: 16, borderRadius: 8 }} /> : null}
                    <Txt v="small" color={on ? '#fff' : C.ink}>{c.name}</Txt>
                  </Row>
                </Pressable>
              )
            })}
          </ScrollView>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt style={{ fontFamily: F.display, fontSize: 34, color: hasQuote ? C.ink : C.muted, flex: 1 }} numberOfLines={1}>{active.isFetching && !hasQuote ? '…' : hasQuote ? fmtAmt(out) : '0'}</Txt>
            {cross
              ? <TokenButton logo={toX?.logo} symbol={toX?.symbol ?? '…'} chainLogo={dest?.logo} onPress={() => setPicker('to')} />
              : <TokenButton logo={to.icon} symbol={to.symbol} chainLogo={solLogo} onPress={() => setPicker('to')} />}
          </Row>
          <Txt v="small" color={C.muted}>{hasQuote && outPrice ? `≈ ${usd(out * outPrice)}` : ' '}</Txt>
          {cross && (
            <>
              <Row style={{ backgroundColor: C.surface, borderRadius: 14, paddingHorizontal: 12, borderWidth: 1, borderColor: toAddr && !addrOk ? C.coral2 : C.line }}>
                <TextInput value={toAddr} onChangeText={(v) => { setToAddr(v); setPasteErr(null) }} placeholder={t('swap.recipientPh', { chain: dest?.name ?? t('swap.destination') })} placeholderTextColor={C.muted} autoCapitalize="none" autoCorrect={false} style={{ flex: 1, fontFamily: F.body, fontSize: 14, color: C.ink, paddingVertical: 11, minWidth: 0 }} />
                <Btn size="xs" tone="glass" label={t('common.paste')} onPress={paste} />
              </Row>
              {pasteErr ? <Txt v="small" color={C.gold3}>{pasteErr}</Txt> : toAddr && !addrOk ? <Txt v="small" color={C.coral3}>{t('swap.badEvm')}</Txt> : null}
            </>
          )}
        </Panel>

        {active.error ? <Txt v="small" color={C.coral3} style={{ marginTop: 6, marginLeft: 4 }}>{active.error instanceof Error ? active.error.message : t('swap.noRoute')}</Txt> : null}
        {cross && bridgeQ.isFetching && !bq ? <Txt v="small" color={C.muted} style={{ marginLeft: 4 }}>{t('swap.finding')}</Txt> : null}

        {sq && (
          <Panel style={{ marginTop: 8, gap: 8 }}>
            <Line l={t('swap.rate')} r={`1 ${from.symbol} = ${fmtAmt(out / Math.max(1e-12, Number(amt)))} ${to.symbol}`} />
            <Line l={t('swap.impact')} r={`${impact < 0.01 ? '<0.01' : impact.toFixed(2)}%`} color={impact > 10 ? C.coral3 : impact > 1 ? C.gold3 : C.mint3} />
            <Line l={t('swap.minReceived', { pct: (slippageBps / 100).toFixed(1) })} r={`${fmtAmt(minOut)} ${to.symbol}`} />
            <Line l={t('swap.route')} r={sq.route.map((x) => x.label).filter(Boolean).join(' → ') || 'Jupiter'} />
            <Line l={t('swap.kiboFee')} r={sq.kiboFeeBps ? t('swap.kiboFeeValue', { fee: (sq.kiboFeeBps / 100).toFixed(1), back: rebate }) : t('swap.freeBeta')} />
            <Line l={t('swap.networkFee')} r="~0.000005 SOL" />
          </Panel>
        )}

        {bq && (
          <Panel style={{ marginTop: 8, gap: 8 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="small" color={C.muted}>{t('swap.bridge')}</Txt>
              <Row gap={6}>
                {bq.toolLogo ? <Image source={{ uri: bq.toolLogo }} style={{ width: 18, height: 18, borderRadius: 9 }} /> : null}
                <Txt v="small">{bq.tool}</Txt>
              </Row>
            </Row>
            <Line l={t('swap.route')} r={`Solana → ${dest?.name ?? toChain}`} />
            <Line l={t('swap.minReceived', { pct: (slippageBps / 100).toFixed(1) })} r={`${fmtAmt(minOut)} ${outSym}`} />
            <Line l={t('swap.estTime')} r={bq.durationSec ? (bq.durationSec < 90 ? t('swap.seconds', { n: bq.durationSec }) : t('swap.minutes', { n: Math.round(bq.durationSec / 60) })) : '—'} />
            <Line l={t('swap.fees')} r={usd(fees)} />
            {!bq.transaction ? <Txt v="small" color={C.gold3}>{t('swap.estimateOnly')}</Txt> : null}
          </Panel>
        )}

        {hasQuote && (
          <Panel tint={dark ? ['rgba(249,215,124,0.16)', 'rgba(141,122,232,0.14)'] : ['rgba(255,246,214,0.9)', 'rgba(236,226,255,0.6)']} style={{ marginTop: 6 }}>
            <Txt v="tiny" color={C.gold3} center style={{ letterSpacing: 1.4 }}>{cross ? t('swap.bridgeEarns') : t('swap.earns')}</Txt>
            <Row style={{ marginTop: 8 }} gap={8}>
              {[['+20', t('swap.xp')], [usd(back), t('swap.feeBack')], ['+5', t('swap.bites')]].map(([v, l]) => (
                <View key={l} style={{ flex: 1, alignItems: 'center', backgroundColor: C.chip, borderRadius: 14, paddingVertical: 7 }}>
                  <Txt style={{ fontFamily: F.display, fontSize: 16 }}>{v}</Txt>
                  <Txt v="tiny" color={C.muted}>{l}</Txt>
                </View>
              ))}
            </Row>
          </Panel>
        )}
        {status ? <Panel><Txt v="small" color={C.violet3}>{status}</Txt></Panel> : null}
      </ScrollView>
      <Btn size="lg" full label={label} disabled={!canGo} loading={busy} onPress={review} />
      <Txt v="tiny" color={C.muted} center style={{ marginTop: 6 }}>{cross ? t('swap.routesFooter') : t('swap.quotesFooter')}</Txt>

      <TokenPicker
        visible={picker === 'from' || (picker === 'to' && !cross)}
        onClose={() => setPicker(null)}
        balances={balances}
        exclude={picker === 'from' ? (cross ? undefined : to.mint) : from.mint}
        onPick={(t) => (picker === 'from' ? setFrom(t) : setTo(t))}
      />
      <ChainTokenPicker visible={picker === 'to' && cross} onClose={() => setPicker(null)} tokens={tokensQ.data ?? []} loading={tokensQ.isLoading} chainName={dest?.name ?? ''} onPick={setToX} />
      <NetworkSheet visible={netSheet} onClose={() => setNetSheet(false)} />
    </Screen>
  )
}

/* ------------------------------ bits ------------------------------ */
function ChainPill({ logo, name }: { logo?: string; name: string }) {
  return (
    <Row gap={4} style={{ paddingVertical: 2, paddingHorizontal: 7, borderRadius: 99, backgroundColor: C.surface }}>
      {logo ? <Image source={{ uri: logo }} style={{ width: 13, height: 13, borderRadius: 7 }} /> : null}
      <Txt v="tiny" color={C.ink}>{name}</Txt>
    </Row>
  )
}
function TokenButton({ logo, symbol, chainLogo, onPress }: { logo?: string | null; symbol: string; chainLogo?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress}>
      <Row gap={6} style={{ backgroundColor: C.surface, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 99, boxShadow: '0 3px 8px -4px rgba(58,43,148,0.3)' }}>
        <View>
          <TokenLogo uri={logo} symbol={symbol} size={24} />
          {chainLogo ? <Image source={{ uri: chainLogo }} style={{ position: 'absolute', right: -3, bottom: -3, width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: C.surface }} /> : null}
        </View>
        <Txt>{symbol}</Txt>
        <Icon name="chevd" size={15} color={C.muted} />
      </Row>
    </Pressable>
  )
}
function Line({ l, r, color }: { l: string; r: string; color?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }} gap={12}>
      <Txt v="small" color={C.muted} style={{ flexShrink: 1 }}>{l}</Txt>
      <Txt v="small" color={color ?? C.ink} style={{ flexShrink: 1, textAlign: 'right' }} numberOfLines={1}>{r}</Txt>
    </Row>
  )
}
