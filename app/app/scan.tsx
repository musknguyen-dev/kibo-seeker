import { useScreenFocused } from '@/lib/use-screen-focused'
import { useQueryClient } from '@tanstack/react-query'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { KiboView } from '@/components/kibo/kibo-view'
import { PaySheet } from '@/components/pay-sheet'
import { ScannerBody } from '@/components/qr-scanner'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Icon } from '@/components/ui/icon'
import { Attribution, Btn, Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { api } from '@/lib/api'
import { notify } from '@/lib/notifications'
import { pasteBlocked, readClipboard } from '@/lib/clipboard'
import { short } from '@/lib/format'
import { goBack } from '@/lib/nav'
import { usePrefs } from '@/lib/prefs'
import { parseQr, PayRequest } from '@/lib/solana/pay'

type Risk = { level: 'safe' | 'caution' | 'high'; token?: { name?: string; symbol?: string; image?: string | null } | null; flags: { key: string; ok: boolean; title: string; detail?: string }[] }
type Found = { kind: 'token'; address: string } | { kind: 'wallet'; address: string } | null

/**
 * Universal scanner. One camera for everything:
 *  - Solana Pay QR (with or without amount) → one-tap pay sheet
 *  - wallet address → pay / save contact
 *  - token mint → CoinGecko safety check
 * Photos from the library work the same way.
 */
export default function Scan() {
  const screenFocused = useScreenFocused() // pause the 3D Kibo while another screen is on top
  const { t } = useTranslation()
  const qc = useQueryClient()
  const wallet = useSeekerWallet()
  const prefs = usePrefs()
  const params = useLocalSearchParams<{ mint?: string }>()
  const [input, setInput] = useState(params.mint ?? '')
  const [found, setFound] = useState<Found>(null)
  const [risk, setRisk] = useState<Risk | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [skipped, setSkipped] = useState<number | null>(null)
  const [pay, setPay] = useState<PayRequest | null>(null)
  const [camera, setCamera] = useState(!params.mint)

  async function checkToken(a: string) {
    setFound({ kind: 'token', address: a })
    setRisk(null)
    setSkipped(null)
    const r = await api<Risk>(`/risk/${a}`)
    setRisk(r)
    api('/xp/scan', { body: { mint: a } }).then(() => qc.invalidateQueries({ queryKey: ['me'] })).catch(() => {})
  }

  /** Routes any scanned or pasted text. Returns an error string to keep the camera open. */
  async function route(text: string): Promise<string | void> {
    const q = parseQr(text)
    if (q.kind === 'unsupported') return q.reason
    if (q.kind === 'pay') {
      setPay(q.request)
      return
    }
    const a = q.address
    setBusy(true)
    setErr(null)
    try {
      if (a === wallet.account?.address) return t('scan.ownAddress')
      const k = await api<{ kind: string }>(`/risk/kind/${a}`).catch(() => ({ kind: 'wallet' }))
      setCamera(false)
      setInput(a)
      if (k.kind === 'token') await checkToken(a)
      else {
        setRisk(null)
        setFound({ kind: 'wallet', address: a })
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('errors.generic'))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (params.mint) route(params.mint)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.mint])

  async function skip() {
    if (found?.kind !== 'token') return
    try {
      const r = await api<{ credited?: boolean; xp?: number }>('/xp/skip', { body: { mint: found.address } })
      setSkipped(r.xp ?? 25)
      if (r.credited !== false) notify({ type: 'xp', title: { k: 'notifs.xp', p: { n: r.xp ?? 25 } }, body: { k: 'notifs.skipBody' } })
      qc.invalidateQueries({ queryKey: ['me'] })
    } catch {
      setSkipped(0)
    }
  }

  const bad = risk?.flags.filter((f) => !f.ok).length ?? 0
  const tone = risk?.level === 'high' ? C.coral2 : risk?.level === 'caution' ? C.gold2 : C.mint2
  const contact = found?.kind === 'wallet' ? prefs.book.find((b) => b.address === found.address) : undefined
  const sentBefore = found?.kind === 'wallet' && prefs.sentTo.includes(found.address)
  // Server flags are English; translate by stable key + ok/bad, falling back to the server text (e.g. ones with numbers).
  const flagTitle = (f: Risk['flags'][number]) => t(`scan.flags.${f.key}.${f.ok ? 'ok' : 'bad'}`, { defaultValue: f.title })
  const flagDetail = (f: Risk['flags'][number]) => (f.detail ? t(`scan.flags.${f.key}.${f.ok ? 'okDetail' : 'badDetail'}`, { defaultValue: f.detail }) : '')

  return (
    <Screen backdrop={risk?.level === 'high' ? 'danger' : 'sky'} edges={['top', 'bottom']}>
      <Header title={risk ? t('scan.result') : t('scan.header')} onBack={goBack} />
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {camera ? (
          <ScannerBody inline onScan={route} hint={t('scan.hint')} />
        ) : (
          <Btn tone="glass" icon="scan" label={t('scan.another')} onPress={() => { setFound(null); setRisk(null); setErr(null); setCamera(true) }} />
        )}

        {/* manual entry */}
        <Panel>
          <Txt v="small" color={C.muted}>{t('scan.orPaste')}</Txt>
          <TextInput value={input} onChangeText={(v) => { setInput(v); setErr(null) }} placeholder={t('scan.placeholder')} autoCapitalize="none" autoCorrect={false} placeholderTextColor={C.muted} style={{ fontFamily: F.body, fontSize: 14, color: C.ink, paddingVertical: 8 }} />
          <Row gap={8}>
            <Btn size="xs" tone="glass" label={t('send.paste')} onPress={async () => { const v = await readClipboard(); if (v) { setInput(v); setErr(null) } else setErr(pasteBlocked()) }} />
            <View style={{ flex: 1 }} />
            <Btn size="sm" label={t('scan.checkBtn')} loading={busy} disabled={!input.trim()} onPress={async () => { const m = await route(input); if (m) setErr(m) }} />
          </Row>
          {err ? <Txt v="small" color={C.coral3} style={{ marginTop: 6 }}>{err}</Txt> : null}
        </Panel>

        {/* wallet result */}
        {found?.kind === 'wallet' && (
          <Panel style={{ gap: 10 }}>
            <Row gap={10}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.violet2, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="wallet" size={22} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Txt>{contact?.label ?? t('scan.wallet')}</Txt>
                <Txt v="tiny" color={C.muted}>{sentBefore ? t('scan.paidBefore') : t('scan.newAddress')}</Txt>
              </View>
            </Row>
            <Txt style={{ fontFamily: F.bodyHeavy, fontSize: 13, letterSpacing: 0.3 }} selectable>{found.address}</Txt>
            <Row gap={8}>
              <Btn style={{ flex: 1 }} full icon="send" label={t('scan.pay')} onPress={() => setPay({ recipient: found.address })} />
              <Btn style={{ flex: 1 }} full tone="glass" label={t('scan.more')} onPress={() => router.push({ pathname: '/send', params: { to: found.address } })} />
            </Row>
            {!contact ? <Btn size="sm" tone="glass" icon="book" label={t('scan.saveContact')} onPress={() => router.push({ pathname: '/address-book', params: { add: found.address } })} /> : null}
          </Panel>
        )}

        {/* token result */}
        {found?.kind === 'token' && busy && !risk ? <Txt v="small" color={C.muted} center>{t('scan.checking')}</Txt> : null}
        {found?.kind === 'token' && risk && (
          <>
            <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6, borderColor: tone, borderWidth: 2 }}>
              <KiboView mini mood={risk.level === 'safe' ? 'happy' : 'alert'} style={{ width: 116, height: 136 }} paused={!screenFocused} />
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ alignSelf: 'flex-start', backgroundColor: tone, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 }}>
                  <Txt v="tiny" color="#fff">{risk.level === 'high' ? t('scan.high') : risk.level === 'caution' ? t('scan.caution') : t('scan.safe')}</Txt>
                </View>
                <Txt style={{ fontFamily: F.display, fontSize: 22 }}>{risk.token?.symbol ?? risk.token?.name ?? short(found.address)}</Txt>
                <Txt v="tiny" color={C.muted}>{short(found.address, 6)}</Txt>
              </View>
            </Panel>
            <Panel><Txt v="small" color={tone}>{risk.level === 'high' ? t('scan.say.high', { n: bad }) : risk.level === 'caution' ? t('scan.say.caution') : t('scan.say.safe')}</Txt></Panel>
            {risk.flags.map((f) => (
              <Panel key={f.key} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10 }}>
                <View style={{ width: 14, height: 14, borderRadius: 7, marginTop: 3, backgroundColor: f.ok ? C.mint2 : C.coral2 }} />
                <View style={{ flex: 1 }}>
                  <Txt>{flagTitle(f)}</Txt>
                  {f.detail ? <Txt v="tiny" color={C.muted}>{flagDetail(f)}</Txt> : null}
                </View>
              </Panel>
            ))}
            <Attribution source="onchain" />
          </>
        )}
      </ScrollView>
      {found?.kind === 'token' && risk && risk.level !== 'safe' && (
        skipped === null ? <Btn size="lg" full tone="mint" label={t('scan.skip', { n: 25 })} onPress={skip} /> : <Row gap={8} style={{ justifyContent: 'center' }}><Icon name="check" color={C.mint3} /><Txt color={C.mint3}>{t('scan.skipped', { n: skipped })}</Txt></Row>
      )}
      <PaySheet request={pay} onClose={() => setPay(null)} />
    </Screen>
  )
}
