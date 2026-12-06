import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/icon'
import { Row, TokenLogo, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { amount as fmtAmt } from '@/lib/format'
import { ChainToken, POPULAR, searchTokens, TradeToken } from '@/lib/trade'

/** Picker for tokens on another chain (bridge destination). */
export function ChainTokenPicker({ visible, onClose, onPick, tokens, chainName, loading }: {
  visible: boolean
  onClose: () => void
  onPick: (t: ChainToken) => void
  tokens: ChainToken[]
  chainName: string
  loading?: boolean
}) {
  const { t: tr } = useTranslation()
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <SafeAreaView edges={['bottom']} style={{ maxHeight: '70%', backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 16, gap: 10 }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
          <Txt v="h2">{tr('picker.receiveOn', { chain: chainName })}</Txt>
          <ScrollView>
            {tokens.map((t) => (
              <Pressable key={t.address} onPress={() => { onPick(t); onClose() }}>
                <Row style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }} gap={12}>
                  <TokenLogo uri={t.logo} symbol={t.symbol} size={38} />
                  <View style={{ flex: 1 }}>
                    <Txt>{t.symbol}</Txt>
                    <Txt v="small" color={C.muted} numberOfLines={1}>{t.name}</Txt>
                  </View>
                  {t.priceUSD ? <Txt v="small" color={C.muted}>{`$${Number(t.priceUSD).toLocaleString('en-US', { maximumFractionDigits: 2 })}`}</Txt> : null}
                </Row>
              </Pressable>
            ))}
            {loading ? <Txt v="small" color={C.muted} style={{ padding: 12 }}>{tr('picker.loading')}</Txt> : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  )
}

/** Bottom-sheet token picker: your tokens + popular tokens, with search over the Jupiter token list. */
export function TokenPicker({ visible, onClose, onPick, balances, exclude }: {
  visible: boolean
  onClose: () => void
  onPick: (t: TradeToken) => void
  balances: Record<string, number>
  exclude?: string
}) {
  const { t: tr } = useTranslation()
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 350)
    return () => clearTimeout(t)
  }, [q])
  const search = useQuery({ enabled: debounced.length >= 2, queryKey: ['token-search', debounced], queryFn: () => searchTokens(debounced), staleTime: 300_000 })
  const list = (debounced.length >= 2 ? search.data ?? [] : POPULAR).filter((t) => t.mint !== exclude)
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.scrim, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <SafeAreaView edges={['bottom']} style={{ maxHeight: '80%', backgroundColor: C.sheet, borderTopLeftRadius: 30, borderTopRightRadius: 30, padding: 16, gap: 10 }}>
          <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.tintStrong, alignSelf: 'center' }} />
          <Txt v="h2">{tr('picker.select')}</Txt>
          <Row style={{ backgroundColor: C.surface, borderRadius: 16, paddingHorizontal: 12 }}>
            <Icon name="search" size={18} color={C.muted} />
            <TextInput value={q} onChangeText={setQ} placeholder={tr('picker.searchPh')} placeholderTextColor={C.muted} autoCapitalize="none" autoCorrect={false} style={{ flex: 1, fontFamily: F.body, fontSize: 14.5, color: C.ink, paddingVertical: 12 }} />
          </Row>
          <Txt v="tiny" color={C.muted} style={{ marginLeft: 4 }}>{debounced.length >= 2 ? (search.isLoading ? tr('picker.searching') : tr('picker.results')) : tr('picker.popular')}</Txt>
          <ScrollView keyboardShouldPersistTaps="handled">
            {list.map((t) => (
              <Pressable key={t.mint} onPress={() => { onPick(t); setQ(''); onClose() }}>
                <Row style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }} gap={12}>
                  <TokenLogo uri={t.icon} symbol={t.symbol} size={38} chain />
                  <View style={{ flex: 1 }}>
                    <Row gap={6}>
                      <Txt>{t.symbol}</Txt>
                      {t.verified ? <Icon name="check" size={13} color={C.mint2} stroke={3} /> : <Txt v="tiny" color={C.gold3}>{tr('picker.unverified')}</Txt>}
                    </Row>
                    <Txt v="small" color={C.muted} numberOfLines={1}>{t.name}</Txt>
                  </View>
                  {balances[t.mint] ? <Txt v="small" color={C.muted}>{fmtAmt(balances[t.mint])}</Txt> : null}
                </Row>
              </Pressable>
            ))}
            {debounced.length >= 2 && !search.isLoading && !list.length ? <Txt v="small" color={C.muted} style={{ padding: 12 }}>{tr('picker.none')}</Txt> : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  )
}
