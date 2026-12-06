import { useQueryClient } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Btn, Header, Screen } from '@/components/ui/kit'
import { C, F } from '@/constants/theme'
import { api, ApiError } from '@/lib/api'
import { useMe } from '@/lib/hooks'
import { goBack } from '@/lib/nav'
import { dialog } from '@/lib/dialog'

export default function Rename() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const me = useMe()
  const [name, setName] = useState(me.data?.pet?.name?.replace(/^Kibo · /, '') ?? '')
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try {
      await api('/kibo/rename', { body: { name: name.trim().slice(0, 20) } })
      await qc.invalidateQueries({ queryKey: ['me'] })
      goBack()
    } catch (e) {
      dialog.alert(t('profile.rename'), e instanceof ApiError ? e.message : t('errors.generic'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Screen backdrop="candy" edges={['top', 'bottom']}>
      <Header title={t('profile.rename')} onBack={goBack} />
      <View style={{ gap: 12, marginTop: 20 }}>
        <TextInput value={name} onChangeText={setName} maxLength={20} autoFocus placeholder={t('hatch.placeholder')} placeholderTextColor={C.muted} style={{ fontFamily: F.display, fontSize: 24, textAlign: 'center', backgroundColor: C.surface, borderRadius: 18, paddingVertical: 14, color: C.ink }} />
        <Btn size="lg" full label={t('common.save')} disabled={!name.trim()} loading={busy} onPress={save} />
      </View>
    </Screen>
  )
}
