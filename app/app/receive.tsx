import * as Clipboard from 'expo-clipboard'
import { useMemo, useState } from 'react'
import { Pressable, ScrollView, Share, TextInput, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { useTranslation } from 'react-i18next'
import { useSeekerWallet } from '@/components/seeker-wallet-provider'
import { Icon } from '@/components/ui/icon'
import { Btn, Header, Panel, Row, Screen, TokenLogo, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { toRawUnits, usd } from '@/lib/format'
import { usePortfolio } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { buildPayUrl } from '@/lib/solana/pay'
import { NfcSheet } from '@/components/nfc-sheet'

type Mode = 'address' | 'request'

/**
 * Receive: show your address QR, or a Solana Pay request QR with an amount (any Solana wallet can scan it;
 * Kibo users get the one-tap pay sheet).
 */
export default function Receive() {
  const { t } = useTranslation()
  const { account, cluster } = useSeekerWallet()
  const p = usePortfolio()
  const [mode, setMode] = useState<Mode>('address')
  const [mint, setMint] = useState('SOL')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [copied, setCopied] = useState(false)
  const [nfc, setNfc] = useState(false)
  const addr = account?.address ?? ''
  const tokens = p.all.filter((h) => h.mint === 'SOL' || h.verified)
  const token = tokens.find((h) => h.mint === mint) ?? tokens[0]
  const raw = token ? toRawUnits(amount, token.decimals) : null
  const amountOk = !!raw && raw > 0n
  const value = useMemo(() => {
    if (mode === 'address' || !addr) return addr
    return buildPayUrl({
      recipient: addr,
      amount: amountOk ? amount.trim() : undefined,
      splToken: token && token.mint !== 'SOL' ? token.mint : undefined,
      label: 'Kibo',
      message: note.trim() || undefined,
    })
  }, [mode, addr, amount, amountOk, token, note])

  async function copy() {
    await Clipboard.setStringAsync(value).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <Screen backdrop="sky" edges={['top', 'bottom']}>
      <Header title={t('receive.title')} onBack={goBack} />
      <Row style={{ backgroundColor: C.chip, borderRadius: 18, padding: 5, marginBottom: 10 }} gap={4}>
        {([['address', t('receive.myAddress')], ['request', t('receive.request')]] as const).map(([k, l]) => (
          <Pressable key={k} onPress={() => { setMode(k); setCopied(false) }} style={{ flex: 1, paddingVertical: 10, borderRadius: 14, backgroundColor: mode === k ? C.surface : 'transparent', alignItems: 'center', boxShadow: mode === k ? '0 3px 10px -4px rgba(58,43,148,0.35)' : undefined }}>
            <Txt color={mode === k ? C.ink : C.muted}>{l}</Txt>
          </Pressable>
        ))}
      </Row>
      <ScrollView contentContainerStyle={{ alignItems: 'center', gap: 14, paddingBottom: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Panel style={{ padding: 20, alignItems: 'center', borderRadius: 30, gap: 10 }}>
          {/* solid white with a quiet zone so any camera can read it */}
          <View style={{ backgroundColor: '#fff', padding: 14, borderRadius: 22, zIndex: 2 }}>
            {value ? <QRCode value={value} size={200} color="#1b1530" backgroundColor="#fff" ecl="M" /> : null}
          </View>
          {mode === 'request' ? (
            <Txt style={{ fontFamily: F.display, fontSize: 20 }} center>{amountOk && token ? `${amount.trim()} ${token.symbol}` : token ? t('receive.anyAmountOf', { symbol: token.symbol }) : t('receive.anyAmount')}</Txt>
          ) : null}
        </Panel>

        {mode === 'address' ? (
          <>
            <Txt style={{ fontFamily: F.bodyHeavy, fontSize: 14, textAlign: 'center', paddingHorizontal: 20 }} selectable>{addr}</Txt>
            <Row gap={8} style={{ padding: 10, borderRadius: 14, backgroundColor: 'rgba(233,164,50,0.16)', marginHorizontal: 12 }}>
              <Icon name="info" size={16} color={C.gold3} />
              <Txt v="small" color={C.gold3} style={{ flex: 1 }}>{t('receive.only')}</Txt>
            </Row>
          </>
        ) : (
          <Panel style={{ alignSelf: 'stretch', gap: 10 }}>
            <Txt v="small" color={C.muted}>{t('common.token')}</Txt>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {tokens.map((h) => (
                <Pressable key={h.mint} onPress={() => setMint(h.mint)}>
                  <Row gap={6} style={{ paddingVertical: 7, paddingHorizontal: 11, borderRadius: 99, backgroundColor: h.mint === token?.mint ? C.violet2 : C.surface }}>
                    <TokenLogo uri={h.logo} symbol={h.symbol} size={18} />
                    <Txt v="small" color={h.mint === token?.mint ? '#fff' : C.ink}>{h.symbol}</Txt>
                  </Row>
                </Pressable>
              ))}
            </ScrollView>
            <Row style={{ backgroundColor: C.surface, borderRadius: 16, paddingHorizontal: 12 }}>
              <TextInput value={amount} onChangeText={setAmount} placeholder={t('receive.amountOptional')} keyboardType="decimal-pad" placeholderTextColor={C.muted} style={{ flex: 1, fontFamily: F.display, fontSize: 22, color: C.ink, paddingVertical: 10 }} />
              <Txt color={C.muted}>{token?.symbol ?? ''}</Txt>
            </Row>
            {amount && !amountOk ? <Txt v="small" color={C.coral3}>{t('receive.invalidAmount')}</Txt> : amountOk && token?.price ? <Txt v="small" color={C.muted}>{`≈ ${usd((Number(raw) / 10 ** token.decimals) * token.price)}`}</Txt> : null}
            <TextInput value={note} onChangeText={setNote} maxLength={60} placeholder={t('receive.note')} placeholderTextColor={C.muted} style={{ backgroundColor: C.surface, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 11, fontFamily: F.body, fontSize: 14, color: C.ink }} />
            <Txt v="tiny" color={C.muted}>{t('receive.scanInfo')}</Txt>
          </Panel>
        )}
        <Txt v="small" color={C.muted}>{t('receive.network', { net: cluster.label })}</Txt>
      </ScrollView>
      <Btn full size="md" tone="glass" img="phone-wallet" label={t('receive.tapNfc')} onPress={() => setNfc(true)} style={{ marginBottom: 10 }} />
      <Row gap={10}>
        <Btn style={{ flex: 1 }} full size="lg" icon="copy" label={copied ? t('common.copied') : mode === 'request' ? t('receive.copyLink') : t('common.copy')} onPress={copy} />
        <Btn style={{ flex: 1 }} full size="lg" tone="glass" icon="share" label={t('common.share')} onPress={() => Share.share({ message: value }).catch(() => {})} />
      </Row>
      <NfcSheet
        visible={nfc}
        mode="receive"
        url={mode === 'request' ? value : buildPayUrl({ recipient: addr, label: 'Kibo' })}
        summary={mode === 'request' && amountOk && token ? t('receive.requesting', { amount: amount.trim(), symbol: token.symbol }) : t('receive.anyAmountShort', { addr: `${addr.slice(0, 4)}…${addr.slice(-4)}` })}
        onClose={() => setNfc(false)}
      />
    </Screen>
  )
}
