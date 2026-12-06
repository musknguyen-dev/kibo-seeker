import { useQueryClient } from '@tanstack/react-query'
import { Address } from '@solana/kit'
import * as WebBrowser from 'expo-web-browser'
import { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Icon } from '@/components/ui/icon'
import { Btn, Chip, Row, TokenLogo, Txt } from '@/components/ui/kit'
import { AppConfig } from '@/constants/app-config'
import { C, F } from '@/constants/theme'
import { amount as fmtAmt, fromRawUnits, short, toRawUnits, usd } from '@/lib/format'
import { usePortfolio } from '@/lib/hooks'
import { usePrefs } from '@/lib/prefs'
import { dialog } from '@/lib/dialog'
import { checkRecipient } from '@/lib/solana/address'
import type { PayRequest } from '@/lib/solana/pay'
import { isRejection, prepareTransfer, PreparedTransfer, submitTransfer, TransferResult } from '@/lib/transfer'
import { toast } from '@/lib/toast'
import { notify } from '@/lib/notifications'
import { useDark } from '@/lib/theme-mode'

/**
 * One-tap pay: opened from a scanned Solana Pay QR (or a quick-send contact). Everything is filled in and
 * test-run automatically, so the user only taps "Pay" and approves in their wallet.
 * Safety stays on: address checks, a passing test run, and an extra tick for risky recipients.
 */
export function PaySheet({ request, onClose }: { request: PayRequest | null; onClose: () => void }) {
  useDark() // repaint the scrim on theme change
  return (
    <Modal visible={!!request} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: C.scrim }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        {request ? <PayBody key={JSON.stringify(request)} request={request} onClose={onClose} /> : null}
      </View>
    </Modal>
  )
}

function PayBody({ request, onClose }: { request: PayRequest; onClose: () => void }) {
  const { t } = useTranslation()
  const wallet = useSeekerWallet()
  const qc = useQueryClient()
  const p = usePortfolio()
  const prefs = usePrefs()
  const self = wallet.account?.address ?? ''
  const token = request.splToken ? p.all.find((h) => h.mint === request.splToken) : p.all.find((h) => h.mint === 'SOL')
  const [amountText, setAmountText] = useState(request.amount ?? '')
  const fixed = !!request.amount
  const [prep, setPrep] = useState<PreparedTransfer | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [prepErr, setPrepErr] = useState<string | null>(null)
  const [ack, setAck] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<(TransferResult & { paid: PreparedTransfer }) | null>(null)
  const [error, setError] = useState<string | null>(null)

  const contact = prefs.book.find((b) => b.address === request.recipient)
  const check = useMemo(() => checkRecipient(request.recipient, { self, book: prefs.book, history: prefs.sentTo }), [request.recipient, self, prefs.book, prefs.sentTo])
  const raw = token ? toRawUnits(amountText, token.decimals) : null
  const over = !!token && raw !== null && raw > token.amount
  const risky = check.ok ? check.warnings.filter((w) => w.kind !== 'first_time') : []
  const firstTime = check.ok && check.warnings.some((w) => w.kind === 'first_time')

  // Auto test-run as soon as everything is known.
  useEffect(() => {
    if (result) return // keep the receipt after paying, even though balances refresh
    setPrep(null)
    setPrepErr(null)
    if (!token || !check.ok || raw === null || raw === 0n || over || !self) return
    let live = true
    setPreparing(true)
    const timer = setTimeout(() => {
      prepareTransfer(wallet.client.rpc, { owner: self as Address, to: check.address, token, raw, priority: prefs.priority })
        .then((r) => live && setPrep(r))
        .catch((e) => live && setPrepErr(e instanceof Error ? e.message : String(e)))
        .finally(() => live && setPreparing(false))
    }, 350)
    return () => {
      live = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token?.mint, token?.amount, raw?.toString(), check.ok, self])

  async function pay() {
    if (!prep) return
    if (!(await dialog.authorize(t('paySheet.payAmount', { amount: amountText, symbol: prep.token.symbol })))) return
    setBusy(true)
    setError(null)
    try {
      const r = await submitTransfer(wallet.client.rpc, wallet.signAndSend, prep)
      prefs.rememberRecipient(prep.to)
      const view = { label: t('common.view'), onPress: () => WebBrowser.openBrowserAsync(AppConfig.explorer(r.sig, wallet.chain)) }
      const what = `${fmtAmt(Number(prep.raw) / 10 ** prep.token.decimals, prep.token.symbol)}`
      const who = contact?.label ?? request.label ?? short(request.recipient)
      if (r.status === 'confirmed' || r.status === 'finalized') {
        notify({ type: 'pay', title: { k: 'paySheet.toastPaid', p: { what } }, body: r.xp ? { k: 'send.toastToXp', p: { who, n: r.xp } } : { k: 'send.toastTo', p: { who } }, sig: r.sig, chain: wallet.chain, toast: 'success', icon: 'send', action: view })
        onClose()
      } else if (r.status === 'timeout') {
        notify({ type: 'pending', title: { k: 'send.stillConfirming' }, body: { k: 'paySheet.stillBody', p: { what, who } }, sig: r.sig, chain: wallet.chain, toast: 'info', icon: 'send', action: view })
        onClose()
      } else {
        notify({ type: 'fail', title: { k: 'paySheet.failTitle' }, body: { k: 'paySheet.failBody' }, sig: r.sig, chain: wallet.chain, toast: 'error', action: view })
        setResult({ ...r, paid: prep })
      }
      qc.invalidateQueries({ queryKey: ['holdings'] })
      qc.invalidateQueries({ queryKey: ['activity'] })
      qc.invalidateQueries({ queryKey: ['me'] })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      if (isRejection(msg)) toast.info(t('send.cancelled'), t('send.rejected'))
      else setError(msg)
    } finally {
      setBusy(false)
    }
  }

  const sheet = { margin: 8, borderRadius: 30, padding: 18, gap: 12, backgroundColor: C.sheet } as const

  if (result) {
    const ok = result.status === 'confirmed' || result.status === 'finalized'
    return (
      <View style={[sheet, { alignItems: 'center' }]}>
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: ok ? C.mint2 : result.status === 'timeout' ? C.violet2 : C.coral2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={ok ? 'check' : result.status === 'timeout' ? 'history' : 'close'} size={36} color="#fff" stroke={3} />
        </View>
        <Txt v="title">{ok ? t('paySheet.paid') : result.status === 'timeout' ? t('send.pending') : t('paySheet.failed')}</Txt>
        <Txt color={C.muted} center>{t('paySheet.summary', { what: fmtAmt(Number(result.paid.raw) / 10 ** result.paid.token.decimals, result.paid.token.symbol), who: contact?.label ?? request.label ?? short(request.recipient) })}</Txt>
        {result.xp ? <Chip tone="gold">{t('send.xp', { n: result.xp })}</Chip> : null}
        <Row gap={8}>
          <Btn tone="glass" icon="external" label={t('paySheet.viewExplorer')} onPress={() => WebBrowser.openBrowserAsync(AppConfig.explorer(result.sig, wallet.chain))} />
          <Btn label={t('common.done')} onPress={onClose} />
        </Row>
      </View>
    )
  }

  const label = !token
    ? t('paySheet.noToken')
    : !check.ok
      ? check.reason === 'self' ? t('paySheet.selfAddr') : t('paySheet.invalid')
      : raw === null || raw === 0n
        ? t('paySheet.enterAmount')
        : over
          ? t('paySheet.notEnough')
          : preparing
            ? t('paySheet.checking')
            : prep && !prep.sim.ok
              ? t('paySheet.simFailed')
              : t('paySheet.payAmount', { amount: amountText, symbol: token.symbol })
  const ready = !!prep && prep.sim.ok && (!risky.length || ack)

  return (
    <View style={sheet}>
      <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="h2">{request.label ? t('paySheet.payTo', { label: request.label }) : t('paySheet.pay')}</Txt>
        <Chip tone="violet">{wallet.cluster.label}</Chip>
      </Row>

      {/* amount */}
      <View style={{ alignItems: 'center', paddingVertical: 6 }}>
        <Row gap={8}>
          {token ? <TokenLogo uri={token.logo} symbol={token.symbol} size={30} chain /> : null}
          {fixed ? (
            <Txt style={{ fontFamily: F.displayBold, fontSize: 40, color: C.ink }}>{amountText}</Txt>
          ) : (
            <TextInput autoFocus value={amountText} onChangeText={setAmountText} placeholder="0" keyboardType="decimal-pad" placeholderTextColor={C.muted} style={{ fontFamily: F.displayBold, fontSize: 40, color: C.ink, minWidth: 80, textAlign: 'center' }} />
          )}
          <Txt style={{ fontFamily: F.display, fontSize: 22, color: C.muted }}>{token?.symbol ?? ''}</Txt>
        </Row>
        <Txt v="small" color={over ? C.coral3 : C.muted}>
          {over ? t('paySheet.youHave', { v: fmtAmt(token!.ui, token!.symbol) }) : raw && token?.price ? `≈ ${usd((Number(raw) / 10 ** token.decimals) * token.price)}` : token ? t('send.balance', { v: fmtAmt(token.ui, token.symbol) }) : ' '}
        </Txt>
      </View>

      {/* recipient */}
      <View style={{ padding: 12, borderRadius: 16, backgroundColor: C.surface, gap: 2 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="tiny" color={C.muted}>{t('paySheet.to')}</Txt>
          {contact ? <Txt v="tiny" color={C.violet3}>{contact.label}</Txt> : null}
        </Row>
        <Txt style={{ fontFamily: F.bodyHeavy, fontSize: 13, letterSpacing: 0.3 }} selectable>{request.recipient}</Txt>
        {request.message ? <Txt v="small" color={C.muted}>{`“${request.message}”`}</Txt> : null}
      </View>

      {firstTime && !risky.length ? <Note tone="gold" text={t('paySheet.firstTime')} /> : null}
      {risky.map((w, i) => (
        <Note key={i} tone="coral" text={w.kind === 'look_alike' ? t('send.lookAlike', { label: w.label }) : t('send.offCurve')} />
      ))}
      {!token && request.splToken ? <Note tone="coral" text={t('paySheet.missingToken', { mint: short(request.splToken) })} /> : null}

      {/* fees + test run */}
      {prep ? (
        <View style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}><Txt v="small" color={C.muted}>{t('send.networkFee')}</Txt><Txt v="small">{`${fromRawUnits(prep.fee, 9)} SOL`}</Txt></Row>
          {prep.rent > 0n ? <Row style={{ justifyContent: 'space-between' }}><Txt v="small" color={C.muted}>{t('send.accountRent')}</Txt><Txt v="small">{`${fromRawUnits(prep.rent, 9)} SOL`}</Txt></Row> : null}
          <Row gap={6}>
            <Icon name={prep.sim.ok ? 'check' : 'close'} size={15} color={prep.sim.ok ? C.mint3 : C.coral3} />
            <Txt v="small" color={prep.sim.ok ? C.mint3 : C.coral3} style={{ flex: 1 }}>{prep.sim.ok ? t('send.simOk') : prep.sim.error ?? t('paySheet.simFailed')}</Txt>
          </Row>
        </View>
      ) : prepErr ? <Txt v="small" color={C.coral3}>{prepErr}</Txt> : null}

      {risky.length ? (
        <Pressable onPress={() => setAck((v) => !v)}>
          <Row gap={8}>
            <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: C.violet2, backgroundColor: ack ? C.violet2 : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{ack ? <Icon name="check" size={14} color="#fff" stroke={3} /> : null}</View>
            <Txt v="small">{t('send.understand')}</Txt>
          </Row>
        </Pressable>
      ) : null}
      {error ? <Txt v="small" color={C.coral3}>{error}</Txt> : null}

      <Btn size="lg" full icon="send" label={label} disabled={!ready} loading={busy || preparing} onPress={pay} />
      <Txt v="tiny" color={C.muted} center>{t('paySheet.approve')}</Txt>
    </View>
  )
}

function Note({ tone, text }: { tone: 'gold' | 'coral'; text: string }) {
  useDark()
  const c = tone === 'coral' ? C.coral3 : C.gold3
  return (
    <Row gap={8} style={{ padding: 10, borderRadius: 12, backgroundColor: tone === 'coral' ? 'rgba(217,95,80,0.13)' : 'rgba(233,164,50,0.16)' }}>
      <Icon name="shield" size={16} color={c} />
      <Txt v="small" color={c} style={{ flex: 1 }}>{text}</Txt>
    </Row>
  )
}
