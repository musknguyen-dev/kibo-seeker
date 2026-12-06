import { useQueryClient } from '@tanstack/react-query'
import { Address } from '@solana/kit'
import { router, useLocalSearchParams } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Icon } from '@/components/ui/icon'
import { Btn, Chip, Header, Panel, Row, Screen, TokenLogo, Txt } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { api } from '@/lib/api'
import { amount as fmtAmt, fromRawUnits, short, toRawUnits, usd } from '@/lib/format'
import { PricedHolding, usePortfolio } from '@/lib/hooks'
import { usePrefs } from '@/lib/prefs'
import { checkRecipient } from '@/lib/solana/address'
import { parseQr, PayRequest } from '@/lib/solana/pay'
import { Simulation } from '@/lib/solana/tx'
import { isRejection, prepareTransfer, submitTransfer } from '@/lib/transfer'
import { PaySheet } from '@/components/pay-sheet'
import { QrScanner } from '@/components/qr-scanner'
import { goBack } from '@/lib/nav'
import { dialog } from '@/lib/dialog'
import { pasteBlocked, readClipboard } from '@/lib/clipboard'
import { toast } from '@/lib/toast'
import { notify } from '@/lib/notifications'
import { NfcSheet } from '@/components/nfc-sheet'

type Review = { wireB64: string; wire: Uint8Array; fee: bigint; rent: bigint; sim: Simulation; to: Address; raw: bigint; token: PricedHolding }
const AVATARS = ['#7a5ae0', '#e0862f', '#239c76', '#cf5d8d', '#3a8ad6', '#b9862a']
const avatarColor = (a: string) => AVATARS[[...a].reduce((s, ch) => s + ch.charCodeAt(0), 0) % AVATARS.length]

export default function Send() {
  const { t } = useTranslation()
  const params = useLocalSearchParams<{ mint?: string; to?: string; amount?: string }>()
  const wallet = useSeekerWallet()
  const qc = useQueryClient()
  const p = usePortfolio()
  const prefs = usePrefs()
  const tokens = p.all.filter((h) => h.amount > 0n || h.mint === 'SOL')
  const [pasteErr, setPasteErr] = useState<string | null>(null)
  const [mint, setMint] = useState(params.mint ?? 'SOL')
  const token = tokens.find((h) => h.mint === mint) ?? tokens[0]
  const [amountText, setAmountText] = useState(params.amount ?? '')
  const [to, setTo] = useState(params.to ?? '')
  const [scanning, setScanning] = useState(false)
  const [pay, setPay] = useState<PayRequest | null>(null)
  const [nfc, setNfc] = useState(false)
  const [busy, setBusy] = useState<'review' | 'sign' | null>(null)
  const [review, setReview] = useState<Review | null>(null)
  const [ack, setAck] = useState(false)
  const [result, setResult] = useState<{ sig: string; status: string; xp?: number } | null>(null)

  const self = wallet.account?.address ?? ''
  const check = useMemo(() => checkRecipient(to, { self, book: prefs.book, history: prefs.sentTo }), [to, self, prefs.book, prefs.sentTo])
  const raw = token ? toRawUnits(amountText, token.decimals) : null
  // Max keeps SOL for the network fee and a possible token-account rent.
  const maxRaw = token ? (token.mint === 'SOL' ? (token.amount > 3_000_000n ? token.amount - 3_000_000n : 0n) : token.amount) : 0n
  const amountErr = !amountText ? null : raw === null || raw === 0n ? t('send.badAmount') : raw > (token?.amount ?? 0n) ? t('send.tooMuch') : null
  const toErr = !to ? null : !check.ok ? (check.reason === 'self' ? t('send.self') : t('send.invalid')) : null
  const canReview = !!token && raw !== null && raw > 0n && !amountErr && check.ok

  async function doReview() {
    if (!canReview || !check.ok || !token || raw === null) return
    setBusy('review')
    try {
      const r = await prepareTransfer(wallet.client.rpc, { owner: self as Address, to: check.address, token, raw, priority: prefs.priority })
      setAck(false)
      setReview(r)
    } catch (e) {
      dialog.alert(t('errors.generic'), e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(null)
    }
  }

  async function doSign() {
    if (!review) return
    if (!(await dialog.authorize(t('send.authorize', { what: fmtAmt(Number(review.raw) / 10 ** review.token.decimals, review.token.symbol) })))) return
    setBusy('sign')
    try {
      setResult({ sig: '', status: 'pending' })
      const r = await submitTransfer(wallet.client.rpc, wallet.signAndSend, review)
      prefs.rememberRecipient(review.to)
      if (r.status === 'confirmed' || r.status === 'finalized') {
        qc.invalidateQueries({ queryKey: ['holdings'] })
        qc.invalidateQueries({ queryKey: ['activity'] })
        qc.invalidateQueries({ queryKey: ['me'] })
      }
      const what = fmtAmt(Number(review.raw) / 10 ** review.token.decimals, review.token.symbol)
      const view = { label: t('common.view'), onPress: () => WebBrowser.openBrowserAsync(AppConfig.explorer(r.sig, wallet.chain)) }
      if (r.status === 'confirmed' || r.status === 'finalized') {
        notify({ type: 'send', title: { k: 'send.toastSent', p: { what } }, body: r.xp ? { k: 'send.toastToXp', p: { who: short(review.to), n: r.xp } } : { k: 'send.toastTo', p: { who: short(review.to) } }, sig: r.sig, chain: wallet.chain, toast: 'success', icon: 'send', action: view })
        setReview(null)
        goBack()
      } else if (r.status === 'timeout') {
        notify({ type: 'pending', title: { k: 'send.stillConfirming' }, body: { k: 'send.stillBody', p: { what } }, sig: r.sig, chain: wallet.chain, toast: 'info', icon: 'send', action: view })
        setReview(null)
        goBack()
      } else {
        notify({ type: 'fail', title: { k: 'send.failTitle' }, body: { k: 'send.failBody' }, sig: r.sig, chain: wallet.chain, toast: 'error', action: view })
        setResult(null)
      }
    } catch (e) {
      setResult(null)
      const msg = e instanceof Error ? e.message : String(e)
      if (isRejection(msg)) toast.info(t('send.cancelled'), t('send.rejected'))
      else toast.error(t('errors.wallet'), msg)
    } finally {
      setBusy(null)
    }
  }

  function openScanner() {
    setScanning(true)
  }
  /** A scanned QR fills the form; a payment request with an amount opens the one-tap pay sheet. */
  function onScanned(data: string): string | void {
    const err = applyRequest(data)
    if (!err) setScanning(false)
    return err
  }
  /** NFC tap (phone or sticker): same checks as a QR code. */
  function onTapped(data: string): string | void {
    const err = applyRequest(data)
    if (!err) setTimeout(() => setNfc(false), 600) // let "Got it!" show for a beat
    return err
  }
  function applyRequest(data: string): string | void {
    const q = parseQr(data)
    if (q.kind === 'unsupported') return q.reason
    if (q.kind === 'address') return void setTo(q.address)
    const r = q.request
    setTo(r.recipient)
    if (r.splToken) {
      if (tokens.some((h) => h.mint === r.splToken)) setMint(r.splToken)
    } else setMint('SOL')
    if (r.amount) {
      setAmountText(r.amount)
      setPay(r)
    }
  }
  /** One tap on a contact: pay them with the token (and amount, if typed) chosen above. */
  function quickPay(address: string) {
    setPay({ recipient: address, splToken: token && token.mint !== 'SOL' ? token.mint : undefined, amount: raw && raw > 0n && !amountErr ? amountText.trim() : undefined })
  }
  const quick = [...prefs.book.map((b) => ({ address: b.address, label: b.label })), ...prefs.sentTo.filter((a) => !prefs.book.some((b) => b.address === a)).map((a) => ({ address: a, label: short(a) }))].slice(0, 10)

  if (result) {
    const ok = result.status === 'confirmed' || result.status === 'finalized'
    return (
      <Screen backdrop={ok ? 'dusk' : 'danger'} edges={['top', 'bottom']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: ok ? C.mint2 : result.status === 'pending' ? C.violet2 : C.coral2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={ok ? 'check' : result.status === 'pending' ? 'history' : 'close'} size={40} color="#fff" stroke={3} />
          </View>
          <Txt v="title">{ok ? t('send.sent') : result.status === 'pending' || result.status === 'timeout' ? t('send.pending') : t('send.failedTx')}</Txt>
          {result.xp ? <Chip tone="gold">{t('send.xp', { n: result.xp })}</Chip> : null}
          {result.sig ? <Btn tone="glass" icon="external" label={t('common.viewExplorer')} onPress={() => WebBrowser.openBrowserAsync(AppConfig.explorer(result.sig, wallet.chain))} /> : null}
        </View>
        <Btn size="lg" full label={t('common.done')} onPress={() => goBack()} />
      </Screen>
    )
  }

  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header title={t('send.title')} onBack={goBack} />
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
        {quick.length ? (
          <>
            <Txt v="small" color={C.muted} style={{ marginLeft: 4 }}>{t('send.quick')}</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 2 }}>
              {quick.map((q) => (
                <Pressable key={q.address} onPress={() => quickPay(q.address)} style={{ alignItems: 'center', width: 62, gap: 4 }}>
                  <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: avatarColor(q.address), alignItems: 'center', justifyContent: 'center' }}>
                    <Txt style={{ fontFamily: F.displayBold, fontSize: 18, color: '#fff' }}>{q.label.slice(0, 1).toUpperCase()}</Txt>
                  </View>
                  <Txt v="tiny" numberOfLines={1}>{q.label}</Txt>
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}
        <Txt v="small" color={C.muted} style={{ marginLeft: 4 }}>{t('send.token')}</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {tokens.map((h) => (
            <Pressable key={h.mint} onPress={() => { setMint(h.mint); setAmountText('') }}>
              <Row gap={6} style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 99, backgroundColor: h.mint === token?.mint ? C.violet2 : C.chip }}>
                <TokenLogo uri={h.logo} symbol={h.symbol} size={20} />
                <Txt v="small" color={h.mint === token?.mint ? '#fff' : C.ink}>{h.symbol}</Txt>
              </Row>
            </Pressable>
          ))}
        </ScrollView>

        <Panel>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="small" color={C.muted}>{t('send.amount')}</Txt>
            <Txt v="small" color={C.muted}>{token ? t('send.balance', { v: fmtAmt(token.ui, token.symbol) }) : ''}</Txt>
          </Row>
          <Row>
            <TextInput value={amountText} onChangeText={setAmountText} placeholder="0" keyboardType="decimal-pad" placeholderTextColor={C.muted} style={{ flex: 1, fontFamily: F.display, fontSize: 36, color: C.ink, paddingVertical: 4 }} />
            <Btn size="sm" tone="glass" label={t('send.max')} onPress={() => token && setAmountText(fromRawUnits(maxRaw, token.decimals))} />
          </Row>
          <Txt v="small" color={amountErr ? C.coral3 : C.muted}>{amountErr ?? (raw && token?.price ? `≈ ${usd((Number(raw) / 10 ** token.decimals) * token.price)}` : ' ')}</Txt>
        </Panel>

        <Panel>
          <Txt v="small" color={C.muted}>{t('send.to')}</Txt>
          <TextInput value={to} onChangeText={setTo} placeholder={t('send.toPlaceholder')} autoCapitalize="none" autoCorrect={false} placeholderTextColor={C.muted} style={{ fontFamily: F.body, fontSize: 14.5, color: C.ink, paddingVertical: 8 }} multiline />
          <Row gap={8}>
            <Btn size="xs" tone="glass" label={t('send.paste')} onPress={async () => { const v = await readClipboard(); setPasteErr(v ? null : pasteBlocked()); if (v) setTo(v) }} />
            <Btn size="xs" tone="glass" label={t('send.scanQr')} onPress={openScanner} />
            <Btn size="xs" tone="glass" img="phone-wallet" label={t('send.tapToPay')} onPress={() => setNfc(true)} />
            {prefs.book.slice(0, 3).map((b) => <Btn key={b.address} size="xs" tone="glass" label={b.label} onPress={() => setTo(b.address)} />)}
          </Row>
          {toErr || pasteErr ? <Txt v="small" color={C.coral3} style={{ marginTop: 6 }}>{toErr ?? pasteErr}</Txt> : null}
          {check.ok && check.warnings.map((w, i) => (
            <Row key={i} gap={8} style={{ marginTop: 8, padding: 10, borderRadius: 12, backgroundColor: w.kind === 'look_alike' ? 'rgba(217,95,80,0.13)' : 'rgba(233,164,50,0.16)' }}>
              <Icon name="shield" size={16} color={w.kind === 'look_alike' ? C.coral3 : C.gold3} />
              <Txt v="small" color={w.kind === 'look_alike' ? C.coral3 : C.gold3} style={{ flex: 1 }}>
                {w.kind === 'first_time' ? t('send.firstTime') : w.kind === 'off_curve' ? t('send.offCurve') : t('send.lookAlike', { label: w.label })}
              </Txt>
            </Row>
          ))}
        </Panel>
      </ScrollView>
      <Btn size="lg" full label={t('send.review')} disabled={!canReview} loading={busy === 'review'} onPress={doReview} />

      {/* review sheet */}
      <Modal visible={!!review} transparent animationType="slide" onRequestClose={() => setReview(null)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: C.scrim }}>
          {review && (
            <View style={{ margin: 8, borderRadius: 30, padding: 18, gap: 12, backgroundColor: C.sheet }}>
              <Txt v="h2">{t('send.confirmTitle')}</Txt>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt color={C.muted}>{t('send.recipientGets')}</Txt>
                <Txt v="num">{fmtAmt(Number(review.raw) / 10 ** review.token.decimals, review.token.symbol)}</Txt>
              </Row>
              <View style={{ padding: 12, borderRadius: 14, backgroundColor: C.surface }}>
                <Txt v="tiny" color={C.muted}>{t('send.to')}</Txt>
                <Txt style={{ fontFamily: F.bodyHeavy, fontSize: 13.5, letterSpacing: 0.3 }} selectable>{review.to}</Txt>
              </View>
              <Row style={{ justifyContent: 'space-between' }}><Txt color={C.muted}>{t('send.networkFee')}</Txt><Txt v="small">{`${fromRawUnits(review.fee, 9)} SOL`}</Txt></Row>
              {review.rent > 0n && <Row style={{ justifyContent: 'space-between' }}><Txt color={C.muted}>{t('send.accountRent')}</Txt><Txt v="small">{`${fromRawUnits(review.rent, 9)} SOL`}</Txt></Row>}
              <Row gap={8} style={{ padding: 10, borderRadius: 12, backgroundColor: review.sim.ok ? 'rgba(35,156,118,0.12)' : 'rgba(217,95,80,0.13)' }}>
                <Icon name={review.sim.ok ? 'check' : 'close'} size={16} color={review.sim.ok ? C.mint3 : C.coral3} />
                <Txt v="small" color={review.sim.ok ? C.mint3 : C.coral3} style={{ flex: 1 }}>{review.sim.ok ? t('send.simOk') : review.sim.error}</Txt>
              </Row>
              {check.ok && check.warnings.length > 0 && (
                <Pressable onPress={() => setAck((v) => !v)}>
                  <Row gap={8}>
                    <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: C.violet2, backgroundColor: ack ? C.violet2 : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{ack && <Icon name="check" size={14} color="#fff" stroke={3} />}</View>
                    <Txt v="small">{t('send.understand')}</Txt>
                  </Row>
                </Pressable>
              )}
              <Btn size="lg" full icon="send" label={t('send.sign')} disabled={!review.sim.ok || (check.ok && check.warnings.length > 0 && !ack)} loading={busy === 'sign'} onPress={doSign} />
              <Btn size="md" full tone="glass" label={t('common.cancel')} onPress={() => setReview(null)} />
            </View>
          )}
        </View>
      </Modal>

      <QrScanner visible={scanning} onClose={() => setScanning(false)} onScan={onScanned} title={t('send.scanTitle')} hint={t('send.scanHint')} />
      <PaySheet request={pay} onClose={() => setPay(null)} />
      <NfcSheet visible={nfc} mode="pay" onTag={onTapped} onClose={() => setNfc(false)} />
      <Txt v="tiny" color={C.muted} center style={{ marginTop: 6 }}>{short(self)} · {wallet.cluster.label}</Txt>
    </Screen>
  )
}
