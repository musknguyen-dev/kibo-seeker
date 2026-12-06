import { isAddress } from '@solana/kit'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/ui/icon'
import { Btn, Empty, Header, Panel, Row, Screen, Txt } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { short } from '@/lib/format'
import { usePrefs } from '@/lib/prefs'
import { looksAlike } from '@/lib/solana/address'
import { goBack } from '@/lib/nav'
import { dialog } from '@/lib/dialog'

export default function AddressBook() {
  const { t } = useTranslation()
  const { book, addContact, removeContact } = usePrefs()
  const [label, setLabel] = useState('')
  const params = useLocalSearchParams<{ add?: string }>()
  const [addr, setAddr] = useState(params.add ?? '')
  const valid = isAddress(addr.trim()) && label.trim().length > 0
  const clash = book.find((b) => looksAlike(b.address, addr.trim()))

  function add() {
    if (!valid) return
    if (clash) return dialog.alert(t('profile.addressBook'), t('send.lookAlike', { label: clash.label }))
    addContact({ address: addr.trim(), label: label.trim().slice(0, 24) })
    setLabel('')
    setAddr('')
  }

  return (
    <Screen backdrop="candy" edges={['top', 'bottom']}>
      <Header title={t('profile.addressBook')} onBack={goBack} />
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
        <Panel style={{ gap: 6 }}>
          <TextInput value={label} onChangeText={setLabel} placeholder={t('book.name')} placeholderTextColor={C.muted} style={{ fontFamily: F.body, fontSize: 15, color: C.ink, paddingVertical: 8 }} />
          <View style={{ height: 1, backgroundColor: C.line }} />
          <TextInput value={addr} onChangeText={setAddr} placeholder={t('send.toPlaceholder')} autoCapitalize="none" autoCorrect={false} placeholderTextColor={C.muted} style={{ fontFamily: F.body, fontSize: 14, color: C.ink, paddingVertical: 8 }} />
          {addr && !isAddress(addr.trim()) ? <Txt v="small" color={C.coral3}>{t('send.invalid')}</Txt> : null}
          <Btn size="md" full icon="plus" label={t('common.save')} disabled={!valid} onPress={add} />
        </Panel>
        {!book.length && <Empty icon="book" title={t('profile.contacts', { n: 0 })} />}
        <Panel style={{ paddingVertical: 2 }}>
          {book.map((b, i) => (
            <Row key={b.address} style={{ paddingVertical: 11, borderBottomWidth: i === book.length - 1 ? 0 : 1, borderBottomColor: C.line }}>
              <View style={{ flex: 1 }}><Txt>{b.label}</Txt><Txt v="tiny" color={C.muted}>{short(b.address, 6)}</Txt></View>
              <Pressable onPress={() => router.push({ pathname: '/send', params: { to: b.address } })} hitSlop={8} accessibilityLabel={t('book.send')}><Icon name="send" size={18} color={C.violet2} /></Pressable>
              <Pressable onPress={() => removeContact(b.address)} hitSlop={8} accessibilityLabel={t('book.remove')}><Icon name="close" size={18} color={C.coral3} /></Pressable>
            </Row>
          ))}
        </Panel>
      </ScrollView>
    </Screen>
  )
}
